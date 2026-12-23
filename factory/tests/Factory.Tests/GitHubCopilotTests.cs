using System.Net;
using System.Text;
using System.Text.Json;
using Factory.Core;
using Factory.Web;
using Factory.Worker;
using Microsoft.AspNetCore.Http;
using Microsoft.Copilot;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;

namespace Factory.Tests;

public class GitHubCopilotTests
{
    private static readonly FactoryOptions Options = new() { GitHubOAuthClientId = "Iv23client" };

    [Fact]
    public async Task Expiring_token_is_refreshed_once_and_the_rotated_refresh_token_is_stored()
    {
        var time = new FakeTimeProvider(DateTimeOffset.Parse("2026-12-18T12:00:00Z"));
        var secrets = await SecretsWithAsync(new GitHubUserConnection
        {
            Login = "octo", AccessToken = "ghu_old", ExpiresAt = time.GetUtcNow().AddMinutes(30),
            RefreshToken = "ghr_old", RefreshTokenExpiresAt = time.GetUtcNow().AddDays(100),
        });
        var github = new FakeGitHub("""{"access_token":"ghu_new","expires_in":28800,"refresh_token":"ghr_new","refresh_token_expires_in":15897600}""");
        var tokens = new GitHubUserTokens(secrets, Options, new HttpClient(github), time);

        var token = await tokens.GetAccessTokenAsync("user-1");
        var again = await tokens.GetAccessTokenAsync("user-1");

        Assert.Equal("ghu_new", token?.Value);
        Assert.Equal("ghu_new", again?.Value);
        Assert.Single(github.Requests);
        Assert.Contains("grant_type=refresh_token", github.Requests[0]);
        Assert.Contains("refresh_token=ghr_old", github.Requests[0]);
        var stored = await tokens.GetConnectionAsync("user-1");
        Assert.Equal("ghr_new", stored?.RefreshToken);
        Assert.Equal("octo", stored?.Login);
    }

    [Fact]
    public async Task Expired_refresh_token_or_rejected_refresh_means_reconnect()
    {
        var time = new FakeTimeProvider(DateTimeOffset.Parse("2026-12-18T12:00:00Z"));
        var secrets = await SecretsWithAsync(new GitHubUserConnection
        {
            AccessToken = "ghu_old", ExpiresAt = time.GetUtcNow().AddMinutes(30), RefreshToken = "ghr_old",
        });
        var tokens = new GitHubUserTokens(secrets, Options, new HttpClient(new FakeGitHub("""{"error":"bad_refresh_token"}""")), time);

        Assert.Null(await tokens.GetAccessTokenAsync("user-1"));
        Assert.Null(await tokens.GetAccessTokenAsync("someone-else"));
    }

    [Fact]
    public async Task Connect_exchanges_the_code_with_the_pkce_verifier_and_records_the_github_login()
    {
        var secrets = new InMemorySecretStore();
        await secrets.SetAsync(SecretNames.GitHubOAuthClientSecret, "app-secret");
        var github = new FakeGitHub("""{"access_token":"ghu_1","expires_in":28800,"refresh_token":"ghr_1"}""", """{"login":"octo","id":42}""");
        var tokens = new GitHubUserTokens(secrets, Options, new HttpClient(github));

        await tokens.ConnectAsync("user-1", "the-code", "https://web/auth/github/callback", "the-verifier");

        Assert.Contains("code_verifier=the-verifier", github.Requests[0]);
        Assert.Contains("client_secret=app-secret", github.Requests[0]);
        Assert.Equal("Bearer ghu_1", github.Authorization[1]);
        var c = await tokens.GetConnectionAsync("user-1");
        Assert.Equal(("octo", 42L, "ghu_1"), (c!.Login, c.GitHubUserId, c.AccessToken));
    }

    [Theory]
    [InlineData("#/agents", "#/agents")]
    [InlineData("#/replay/abc-1", "#/replay/abc-1")]
    [InlineData("https://evil.example", "#/agents")]
    [InlineData("//evil.example", "#/agents")]
    [InlineData("#/x?y=https://evil", "#/agents")]
    [InlineData(null, "#/agents")]
    public void Return_paths_stay_inside_the_app(string? input, string expected) =>
        Assert.Equal(expected, GitHubAuthEndpoints.SafeReturn(input));

    [Fact]
    public async Task Spoofed_principal_headers_do_not_select_a_github_connection_when_sign_in_is_off()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["AUTH_REQUIRED"] = "false" }).Build();
        string? owner = null;
        var middleware = new FactoryAuthMiddleware(ctx => { owner = ApiEndpoints.OwnerId(ctx); return Task.CompletedTask; }, config);
        var context = new DefaultHttpContext();
        context.Request.Method = "GET";
        context.Request.Path = "/api/github/connection";
        context.Request.Headers["X-MS-CLIENT-PRINCIPAL-ID"] = "someone-else";

        await middleware.InvokeAsync(context);

        Assert.Equal("local", owner);
    }

    [Fact]
    public void Copilot_agents_accept_copilot_model_ids_but_need_github_sign_in_configured()
    {
        var a = new AgentDefinition { Id = "triage", Name = "Triage", Prompt = "p", Provider = "Copilot", Model = "claude-sonnet-4.5" };
        Assert.Null(ApiEndpoints.Validate(a, new FactoryOptions { Models = ["gpt-x"], GitHubOAuthClientId = "id" }));
        Assert.Equal(ModelProviders.Copilot, a.Provider);
        Assert.NotNull(ApiEndpoints.Validate(a, new FactoryOptions { Models = ["gpt-x"] }));
        Assert.NotNull(ApiEndpoints.Validate(new AgentDefinition { Id = "x", Name = "x", Prompt = "p", Provider = "other" }, Options));

        a.ReasoningEffort = " High ";
        Assert.Null(ApiEndpoints.Validate(a, new FactoryOptions { GitHubOAuthClientId = "id" }));
        Assert.Equal("high", a.ReasoningEffort);
        a.ReasoningEffort = "extreme";
        Assert.NotNull(ApiEndpoints.Validate(a, new FactoryOptions { GitHubOAuthClientId = "id" }));
    }

    [Fact]
    public void Transcript_replays_earlier_turns_and_ignores_foundry_checkpoints()
    {
        var t = new CopilotAgentRunner.Transcript();
        Assert.Equal("next", t.BuildPrompt("next"));
        t.Add("write the brief", "Saved brief.md");

        var restored = CopilotAgentRunner.Transcript.From(t.ToJson());
        var prompt = restored.BuildPrompt("Maintainer answer: yes");

        Assert.Contains("write the brief", prompt);
        Assert.Contains("Saved brief.md", prompt);
        Assert.EndsWith("Maintainer answer: yes", prompt);
        Assert.Empty(CopilotAgentRunner.Transcript.From(JsonDocument.Parse("""{"storeState":{}}""").RootElement).Turns);
    }

    [Fact]
    public async Task Session_without_a_recorded_starter_cannot_use_a_copilot_agent()
    {
        var runner = new CopilotAgentRunner(new CopilotClient(new CopilotClientOptions
            {
                Mode = CopilotClientMode.Empty, Runtime = RuntimeConnection.ForInProcess(Path.Combine(Path.GetTempPath(), "df-copilot-test")),
            }),
            new GitHubUserTokens(new InMemorySecretStore(), Options, new HttpClient()), new InMemoryFactoryStore(), Options,
            NullLogger<CopilotAgentRunner>.Instance);

        var e = await Assert.ThrowsAsync<InvalidOperationException>(() => runner.RunAsync(Turn(ownerId: null), McpToolSet.Empty(NullLogger.Instance), default));
        Assert.Contains("no recorded starter", e.Message);
    }

    /// <summary>Live run against GitHub Copilot. Set DF_COPILOT_TEST_TOKEN to a GitHub user token with Copilot access, e.g. from `gh auth token`.</summary>
    [CopilotFact]
    public async Task Copilot_agent_uses_factory_tools_and_resumes_from_the_checkpoint()
    {
        var secrets = await SecretsWithAsync(new GitHubUserConnection { Login = "live", AccessToken = Environment.GetEnvironmentVariable("DF_COPILOT_TEST_TOKEN")! });
        var store = new InMemoryFactoryStore();
        await using var client = new CopilotClient(new CopilotClientOptions
        {
            Mode = CopilotClientMode.Empty,
            GitHub = new ClientGitHubOptions { UseLoggedInUser = false },
            Runtime = RuntimeConnection.ForInProcess(Path.Combine(Path.GetTempPath(), "df-copilot-test")),
        });
        var runner = new CopilotAgentRunner(client, new GitHubUserTokens(secrets, Options, new HttpClient()), store, Options,
            NullLogger<CopilotAgentRunner>.Instance);
        await using var mcp = McpToolSet.Empty(NullLogger.Instance);

        var first = await runner.RunAsync(Turn("user-1",
            "Call save_artifact once with path use-case/demo/hello.md and content 'blue'. Then reply with one short sentence."), mcp, default);
        var second = await runner.RunAsync(Turn("user-1",
            "Without calling any tools: which content did you save earlier? Answer with that single word."), mcp, default);

        Assert.Equal("blue", first.Artifacts.GetValueOrDefault("use-case/demo/hello.md")?.Trim());
        Assert.Contains("blue", second.Text, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(2, CopilotAgentRunner.Transcript.From((await store.GetCheckpointAsync("s1", "triage"))!.State).Turns.Count);
    }

    private static AgentTurn Turn(string? ownerId, string input = "hi") => new()
    {
        Agent = new AgentDefinition
        {
            Id = "triage", Name = "Triage", Prompt = "You are a test agent.", Provider = ModelProviders.Copilot,
            Tools = ["factory:save_artifact"],
        },
        Session = new FactorySession { Id = "s1", Slug = "demo", OwnerId = ownerId, CreatedBy = "tester" },
        Repository = new RepositoryConfig { Id = "o--r", Owner = "o", Name = "r" },
        Instructions = "Follow the factory's instructions exactly.",
        Input = input,
        RoutableAgents = ["triage"],
    };

    private static async Task<InMemorySecretStore> SecretsWithAsync(GitHubUserConnection c)
    {
        var secrets = new InMemorySecretStore();
        await secrets.SetAsync(SecretNames.GitHubOAuthClientSecret, "app-secret");
        await secrets.SetAsync(SecretNames.GitHubUser("user-1"), JsonSerializer.Serialize(c, FactoryJson.Options));
        return secrets;
    }

    private sealed class FakeGitHub(params string[] responses) : HttpMessageHandler
    {
        private int _next;
        public List<string> Requests { get; } = [];
        public List<string?> Authorization { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests.Add(request.Content == null ? "" : await request.Content.ReadAsStringAsync(ct));
            Authorization.Add(request.Headers.Authorization?.ToString());
            var body = responses[Math.Min(_next++, responses.Length - 1)];
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }
}

public sealed class CopilotFactAttribute : FactAttribute
{
    public CopilotFactAttribute()
    {
        if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DF_COPILOT_TEST_TOKEN")))
            Skip = "Set DF_COPILOT_TEST_TOKEN to run the live GitHub Copilot test.";
    }
}

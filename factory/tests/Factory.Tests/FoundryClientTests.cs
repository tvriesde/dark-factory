using System.ClientModel;
using System.ClientModel.Primitives;
using System.Net;
using Azure.Core;
using Factory.Worker;
using Microsoft.Agents.AI;

namespace Factory.Tests;

public class FoundryClientTests
{
    // Builds the agent exactly like AgentFrameworkRunner, so SDK version mismatches (MissingMethodException) fail here, not in Azure.
    [Fact]
    public async Task Agent_calls_foundry_responses_endpoint_with_entra_token()
    {
        var handler = new CaptureHandler();
        var client = AgentFrameworkRunner.CreateClient("https://df-foundry.openai.azure.com/", new FakeCredential(),
            new HttpClientPipelineTransport(new HttpClient(handler)));
        AIAgent agent = AgentFrameworkRunner.CreateAgent(client, "gpt-6.2-sol", new ChatClientAgentOptions { Name = "triage" });

        await Assert.ThrowsAsync<ClientResultException>(() => agent.RunAsync("hi"));

        Assert.Equal("https://df-foundry.openai.azure.com/openai/v1/responses", handler.Request?.RequestUri?.ToString());
        Assert.Equal("Bearer test-token", handler.Request?.Headers.Authorization?.ToString());
        Assert.Contains("\"gpt-6.2-sol\"", handler.Body);
    }

    private sealed class CaptureHandler : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }
        public string Body { get; private set; } = "";

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Request = request;
            Body = request.Content == null ? "" : await request.Content.ReadAsStringAsync(ct);
            return new HttpResponseMessage(HttpStatusCode.BadRequest) { Content = new StringContent("{\"error\":{\"message\":\"stop\"}}") };
        }
    }

    private sealed class FakeCredential : TokenCredential
    {
        public override AccessToken GetToken(TokenRequestContext requestContext, CancellationToken ct) => new("test-token", DateTimeOffset.UtcNow.AddHours(1));
        public override ValueTask<AccessToken> GetTokenAsync(TokenRequestContext requestContext, CancellationToken ct) => new(GetToken(requestContext, ct));
    }
}

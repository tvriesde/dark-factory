using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Factory.Core;

namespace Factory.Worker;

/// <summary>Writes factory artifacts to the session work branch.</summary>
public interface IRepoWriter
{
    Task EnsureBranchAsync(RepositoryConfig repo, string branch, CancellationToken ct);
    Task CommitFileAsync(RepositoryConfig repo, string branch, string path, string content, string message, CancellationToken ct);
}

/// <summary>Minimal GitHub REST client for deterministic branch and file writes made by the orchestrator.</summary>
public sealed class GitHubRepoWriter(IHttpClientFactory httpFactory, ISecretStore secrets) : IRepoWriter
{
    private async Task<HttpClient> ClientAsync(RepositoryConfig repo, CancellationToken ct)
    {
        var pat = await secrets.GetAsync(repo.PatSecretName, ct)
                  ?? throw new InvalidOperationException($"No GitHub token configured for {repo.FullName}.");
        var http = httpFactory.CreateClient("github");
        http.BaseAddress = new Uri("https://api.github.com/");
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", pat);
        http.DefaultRequestHeaders.UserAgent.ParseAdd("dark-factory/1.0");
        http.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        http.DefaultRequestHeaders.Add("X-GitHub-Api-Version", "2022-11-28");
        return http;
    }

    public async Task EnsureBranchAsync(RepositoryConfig repo, string branch, CancellationToken ct)
    {
        using var http = await ClientAsync(repo, ct);
        var existing = await http.GetAsync($"repos/{repo.FullName}/git/ref/heads/{branch}", ct);
        if (existing.IsSuccessStatusCode) return;
        var baseRef = await http.GetFromJsonAsync<JsonElement>($"repos/{repo.FullName}/git/ref/heads/{repo.DefaultBranch}", ct);
        var sha = baseRef.GetProperty("object").GetProperty("sha").GetString();
        var res = await http.PostAsJsonAsync($"repos/{repo.FullName}/git/refs", new { @ref = $"refs/heads/{branch}", sha }, ct);
        if (!res.IsSuccessStatusCode && res.StatusCode != HttpStatusCode.UnprocessableEntity)
            throw new InvalidOperationException($"Creating branch {branch} failed: {(int)res.StatusCode} {await res.Content.ReadAsStringAsync(ct)}");
    }

    public async Task CommitFileAsync(RepositoryConfig repo, string branch, string path, string content, string message, CancellationToken ct)
    {
        using var http = await ClientAsync(repo, ct);
        var url = $"repos/{repo.FullName}/contents/{Uri.EscapeDataString(path).Replace("%2F", "/")}";
        string? sha = null;
        var current = await http.GetAsync($"{url}?ref={Uri.EscapeDataString(branch)}", ct);
        if (current.IsSuccessStatusCode)
            sha = (await current.Content.ReadFromJsonAsync<JsonElement>(ct)).GetProperty("sha").GetString();
        var body = new Dictionary<string, object?>
        {
            ["message"] = message,
            ["content"] = Convert.ToBase64String(Encoding.UTF8.GetBytes(content)),
            ["branch"] = branch,
        };
        if (sha != null) body["sha"] = sha;
        var res = await http.PutAsJsonAsync(url, body, ct);
        if (!res.IsSuccessStatusCode)
            throw new InvalidOperationException($"Committing {path} failed: {(int)res.StatusCode} {await res.Content.ReadAsStringAsync(ct)}");
    }
}

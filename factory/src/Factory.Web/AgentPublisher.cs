using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Factory.Core;

namespace Factory.Web;

/// <summary>Reads and publishes exported agent profiles in a repository.</summary>
public interface IAgentPublisher
{
    /// <summary>Current content of each path on the default branch, or null when the file doesn't exist.</summary>
    Task<IReadOnlyDictionary<string, string?>> ReadAsync(RepositoryConfig repo, IEnumerable<string> paths, CancellationToken ct);

    /// <summary>Commits the files to a new branch and opens a pull request into the default branch; returns the PR URL.</summary>
    Task<string> OpenPullRequestAsync(RepositoryConfig repo, string branch, IReadOnlyList<AgentExportFile> files, string title, string body, CancellationToken ct);
}

public sealed class GitHubAgentPublisher(IHttpClientFactory httpFactory, ISecretStore secrets) : IAgentPublisher
{
    private async Task<HttpClient> ClientAsync(RepositoryConfig repo, CancellationToken ct)
    {
        var pat = await secrets.GetAsync(repo.PatSecretName, ct)
                  ?? throw new InvalidOperationException($"No GitHub token configured for {repo.FullName}.");
        var http = httpFactory.CreateClient("github");
        http.BaseAddress = new Uri("https://api.github.com/");
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", pat);
        http.DefaultRequestHeaders.UserAgent.ParseAdd("dark-factory/1.0");
        http.DefaultRequestHeaders.Add("X-GitHub-Api-Version", "2022-11-28");
        return http;
    }

    private static string ContentsUrl(RepositoryConfig repo, string path) =>
        $"repos/{repo.FullName}/contents/{Uri.EscapeDataString(path).Replace("%2F", "/")}";

    public async Task<IReadOnlyDictionary<string, string?>> ReadAsync(RepositoryConfig repo, IEnumerable<string> paths, CancellationToken ct)
    {
        using var http = await ClientAsync(repo, ct);
        var result = new Dictionary<string, string?>();
        foreach (var path in paths)
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, $"{ContentsUrl(repo, path)}?ref={Uri.EscapeDataString(repo.DefaultBranch)}");
            req.Headers.Accept.ParseAdd("application/vnd.github.raw+json");
            using var res = await http.SendAsync(req, ct);
            if (res.StatusCode == HttpStatusCode.NotFound) { result[path] = null; continue; }
            await EnsureAsync(res, $"Reading {path}", ct);
            result[path] = await res.Content.ReadAsStringAsync(ct);
        }
        return result;
    }

    public async Task<string> OpenPullRequestAsync(RepositoryConfig repo, string branch, IReadOnlyList<AgentExportFile> files, string title, string body, CancellationToken ct)
    {
        using var http = await ClientAsync(repo, ct);
        http.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");

        using var baseRes = await http.GetAsync($"repos/{repo.FullName}/git/ref/heads/{repo.DefaultBranch}", ct);
        await EnsureAsync(baseRes, $"Reading branch {repo.DefaultBranch}", ct);
        var sha = (await baseRes.Content.ReadFromJsonAsync<JsonElement>(ct)).GetProperty("object").GetProperty("sha").GetString();
        using (var created = await http.PostAsJsonAsync($"repos/{repo.FullName}/git/refs", new { @ref = $"refs/heads/{branch}", sha }, ct))
            await EnsureAsync(created, $"Creating branch {branch}", ct);

        foreach (var f in files)
        {
            string? fileSha = null;
            using (var current = await http.GetAsync($"{ContentsUrl(repo, f.Path)}?ref={Uri.EscapeDataString(branch)}", ct))
                if (current.IsSuccessStatusCode)
                    fileSha = (await current.Content.ReadFromJsonAsync<JsonElement>(ct)).GetProperty("sha").GetString();
            var put = new Dictionary<string, object?>
            {
                ["message"] = $"{(f.Status == AgentExport.Create ? "Add" : "Update")} {f.AgentName} agent from Dark Factory",
                ["content"] = Convert.ToBase64String(Encoding.UTF8.GetBytes(f.Content ?? "")),
                ["branch"] = branch,
            };
            if (fileSha != null) put["sha"] = fileSha;
            using var res = await http.PutAsJsonAsync(ContentsUrl(repo, f.Path), put, ct);
            await EnsureAsync(res, $"Committing {f.Path}", ct);
        }

        using var pr = await http.PostAsJsonAsync($"repos/{repo.FullName}/pulls", new { title, head = branch, @base = repo.DefaultBranch, body }, ct);
        await EnsureAsync(pr, "Opening the pull request", ct);
        return (await pr.Content.ReadFromJsonAsync<JsonElement>(ct)).GetProperty("html_url").GetString() ?? "";
    }

    private static async Task EnsureAsync(HttpResponseMessage res, string what, CancellationToken ct)
    {
        if (res.IsSuccessStatusCode) return;
        var detail = await res.Content.ReadAsStringAsync(ct);
        try { detail = JsonDocument.Parse(detail).RootElement.GetProperty("message").GetString() ?? detail; } catch (JsonException) { } catch (KeyNotFoundException) { }
        throw new AgentPublishException($"{what} failed: GitHub returned {(int)res.StatusCode} {detail}");
    }
}

public sealed class AgentPublishException(string message) : Exception(message);

/// <summary>Local in-memory stand-in: the repository starts empty and "pull requests" only update this store.</summary>
public sealed class InMemoryAgentPublisher : IAgentPublisher
{
    private readonly ConcurrentDictionary<string, string> _files = new();
    private int _prs;

    public Task<IReadOnlyDictionary<string, string?>> ReadAsync(RepositoryConfig repo, IEnumerable<string> paths, CancellationToken ct) =>
        Task.FromResult<IReadOnlyDictionary<string, string?>>(paths.ToDictionary(p => p, p => _files.GetValueOrDefault($"{repo.Id}/{p}")));

    public Task<string> OpenPullRequestAsync(RepositoryConfig repo, string branch, IReadOnlyList<AgentExportFile> files, string title, string body, CancellationToken ct)
    {
        foreach (var f in files) _files[$"{repo.Id}/{f.Path}"] = f.Content ?? "";
        return Task.FromResult($"https://github.com/{repo.FullName}/pull/{Interlocked.Increment(ref _prs)}");
    }
}

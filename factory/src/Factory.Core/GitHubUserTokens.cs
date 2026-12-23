using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Factory.Core;

/// <summary>A user's GitHub authorization, stored as one Key Vault secret per factory user.</summary>
public sealed class GitHubUserConnection
{
    public string Login { get; set; } = "";
    public long GitHubUserId { get; set; }
    public string AccessToken { get; set; } = "";
    /// <summary>Null for tokens that do not expire (OAuth Apps, or GitHub Apps with expiring tokens turned off).</summary>
    public DateTimeOffset? ExpiresAt { get; set; }
    public string? RefreshToken { get; set; }
    public DateTimeOffset? RefreshTokenExpiresAt { get; set; }
    public DateTimeOffset ConnectedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record GitHubAccessToken(string Value, DateTimeOffset? ExpiresAt);

public sealed class GitHubAuthException(string message) : Exception(message);

/// <summary>
/// GitHub user authorization for Copilot: exchanges the OAuth code, stores tokens in Key Vault and refreshes
/// expiring GitHub App user tokens. Tokens never leave the server.
/// </summary>
public sealed class GitHubUserTokens(ISecretStore secrets, FactoryOptions options, HttpClient http, TimeProvider? time = null)
{
    public const string AuthorizeUrl = "https://github.com/login/oauth/authorize";
    private const string TokenUrl = "https://github.com/login/oauth/access_token";
    /// <summary>The Copilot runtime requires more than an hour of token lifetime; refresh well before that.</summary>
    public static readonly TimeSpan MinimumLifetime = TimeSpan.FromHours(2);

    private static readonly ConcurrentDictionary<string, SemaphoreSlim> Locks = new();
    private readonly TimeProvider _time = time ?? TimeProvider.System;

    public Task<GitHubUserConnection?> GetConnectionAsync(string ownerId, CancellationToken ct = default) => ReadAsync(ownerId, ct);

    public string BuildAuthorizeUrl(string redirectUri, string state, string codeChallenge) =>
        $"{AuthorizeUrl}?client_id={Uri.EscapeDataString(options.GitHubOAuthClientId)}" +
        $"&redirect_uri={Uri.EscapeDataString(redirectUri)}&state={Uri.EscapeDataString(state)}" +
        $"&code_challenge={Uri.EscapeDataString(codeChallenge)}&code_challenge_method=S256&allow_signup=false";

    /// <summary>Completes the OAuth flow and stores the connection for the factory user.</summary>
    public async Task<GitHubUserConnection> ConnectAsync(string ownerId, string code, string redirectUri, string codeVerifier, CancellationToken ct = default)
    {
        var token = await RequestTokenAsync(new Dictionary<string, string>
        {
            ["code"] = code, ["redirect_uri"] = redirectUri, ["code_verifier"] = codeVerifier,
        }, ct);
        using var req = new HttpRequestMessage(HttpMethod.Get, "https://api.github.com/user");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token.AccessToken);
        req.Headers.UserAgent.ParseAdd("dark-factory/1.0");
        req.Headers.Accept.ParseAdd("application/vnd.github+json");
        using var res = await http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode) throw new GitHubAuthException($"GitHub did not return the signed-in user ({(int)res.StatusCode}).");
        var user = await res.Content.ReadFromJsonAsync<GitHubUser>(ct) ?? throw new GitHubAuthException("GitHub returned no user.");

        var connection = ToConnection(token, user.Login ?? "", user.Id);
        await WriteAsync(ownerId, connection, ct);
        return connection;
    }

    /// <summary>Returns a token with at least <see cref="MinimumLifetime"/> left, refreshing it if needed; null when the user must reconnect.</summary>
    public async Task<GitHubAccessToken?> GetAccessTokenAsync(string ownerId, CancellationToken ct = default)
    {
        var current = await ReadAsync(ownerId, ct);
        if (current == null) return null;
        if (IsFresh(current)) return new(current.AccessToken, current.ExpiresAt);

        var gate = Locks.GetOrAdd(ownerId, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            // Another turn may have refreshed while this one waited; refresh tokens are single use.
            current = await ReadAsync(ownerId, ct);
            if (current == null) return null;
            if (IsFresh(current)) return new(current.AccessToken, current.ExpiresAt);
            if (string.IsNullOrEmpty(current.RefreshToken) || current.RefreshTokenExpiresAt <= _time.GetUtcNow()) return null;

            TokenResponse token;
            try
            {
                token = await RequestTokenAsync(new Dictionary<string, string>
                {
                    ["grant_type"] = "refresh_token", ["refresh_token"] = current.RefreshToken,
                }, ct);
            }
            catch (GitHubAuthException)
            {
                // Another worker replica may have used the refresh token first.
                var latest = await ReadAsync(ownerId, ct);
                return latest != null && IsFresh(latest) ? new(latest.AccessToken, latest.ExpiresAt) : null;
            }
            var refreshed = ToConnection(token, current.Login, current.GitHubUserId);
            refreshed.ConnectedAt = current.ConnectedAt;
            await WriteAsync(ownerId, refreshed, ct);
            return new(refreshed.AccessToken, refreshed.ExpiresAt);
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>Forgets the connection and asks GitHub to revoke the app authorization (best effort).</summary>
    public async Task DisconnectAsync(string ownerId, CancellationToken ct = default)
    {
        var current = await ReadAsync(ownerId, ct);
        await secrets.DeleteAsync(SecretNames.GitHubUser(ownerId), ct);
        if (current == null || await secrets.GetAsync(SecretNames.GitHubOAuthClientSecret, ct) is not { } clientSecret) return;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Delete, $"https://api.github.com/applications/{Uri.EscapeDataString(options.GitHubOAuthClientId)}/grant")
            {
                Content = JsonContent.Create(new { access_token = current.AccessToken }),
            };
            req.Headers.Authorization = new AuthenticationHeaderValue("Basic",
                Convert.ToBase64String(Encoding.UTF8.GetBytes($"{options.GitHubOAuthClientId}:{clientSecret}")));
            req.Headers.UserAgent.ParseAdd("dark-factory/1.0");
            req.Headers.Accept.ParseAdd("application/vnd.github+json");
            using var _ = await http.SendAsync(req, ct);
        }
        catch (HttpRequestException) { }
    }

    private bool IsFresh(GitHubUserConnection c) => c.ExpiresAt is not { } exp || exp - _time.GetUtcNow() > MinimumLifetime;

    private async Task<TokenResponse> RequestTokenAsync(Dictionary<string, string> form, CancellationToken ct)
    {
        if (!options.CopilotEnabled) throw new GitHubAuthException("GitHub sign-in is not configured for this factory.");
        var clientSecret = await secrets.GetAsync(SecretNames.GitHubOAuthClientSecret, ct)
            ?? throw new GitHubAuthException($"Key Vault secret '{SecretNames.GitHubOAuthClientSecret}' is missing.");
        form["client_id"] = options.GitHubOAuthClientId;
        form["client_secret"] = clientSecret;
        using var req = new HttpRequestMessage(HttpMethod.Post, TokenUrl) { Content = new FormUrlEncodedContent(form) };
        req.Headers.Accept.ParseAdd("application/json");
        using var res = await http.SendAsync(req, ct);
        var token = res.IsSuccessStatusCode ? await res.Content.ReadFromJsonAsync<TokenResponse>(ct) : null;
        // GitHub reports OAuth errors with HTTP 200 and an "error" field.
        if (token is not { AccessToken.Length: > 0 })
            throw new GitHubAuthException($"GitHub rejected the authorization: {token?.ErrorDescription ?? token?.Error ?? res.StatusCode.ToString()}");
        return token;
    }

    private GitHubUserConnection ToConnection(TokenResponse t, string login, long userId)
    {
        var now = _time.GetUtcNow();
        return new GitHubUserConnection
        {
            Login = login, GitHubUserId = userId, AccessToken = t.AccessToken!,
            ExpiresAt = t.ExpiresIn > 0 ? now.AddSeconds(t.ExpiresIn.Value) : null,
            RefreshToken = string.IsNullOrEmpty(t.RefreshToken) ? null : t.RefreshToken,
            RefreshTokenExpiresAt = t.RefreshTokenExpiresIn > 0 ? now.AddSeconds(t.RefreshTokenExpiresIn.Value) : null,
            ConnectedAt = now,
        };
    }

    private async Task<GitHubUserConnection?> ReadAsync(string ownerId, CancellationToken ct)
    {
        var json = await secrets.GetAsync(SecretNames.GitHubUser(ownerId), ct);
        return string.IsNullOrEmpty(json) ? null : JsonSerializer.Deserialize<GitHubUserConnection>(json, FactoryJson.Options);
    }

    private Task WriteAsync(string ownerId, GitHubUserConnection c, CancellationToken ct) =>
        secrets.SetAsync(SecretNames.GitHubUser(ownerId), JsonSerializer.Serialize(c, FactoryJson.Options), ct);

    private sealed class TokenResponse
    {
        [JsonPropertyName("access_token")] public string? AccessToken { get; set; }
        [JsonPropertyName("expires_in")] public long? ExpiresIn { get; set; }
        [JsonPropertyName("refresh_token")] public string? RefreshToken { get; set; }
        [JsonPropertyName("refresh_token_expires_in")] public long? RefreshTokenExpiresIn { get; set; }
        [JsonPropertyName("error")] public string? Error { get; set; }
        [JsonPropertyName("error_description")] public string? ErrorDescription { get; set; }
    }

    private sealed class GitHubUser
    {
        [JsonPropertyName("login")] public string? Login { get; set; }
        [JsonPropertyName("id")] public long Id { get; set; }
    }
}

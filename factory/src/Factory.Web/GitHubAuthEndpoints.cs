using System.Security.Cryptography;
using System.Text;
using Factory.Core;

namespace Factory.Web;

/// <summary>
/// "Connect GitHub" for Copilot agents. Runs behind Entra sign-in, so the GitHub authorization is stored for the
/// signed-in factory user. State and PKCE verifier live in a short-lived HttpOnly cookie on this browser only.
/// </summary>
public static class GitHubAuthEndpoints
{
    private const string Cookie = "df_github_oauth";
    private const string CookiePath = "/auth/github";

    public static void MapGitHubAuth(this WebApplication app)
    {
        app.MapGet("/auth/github/login", (string? returnTo, HttpContext ctx, FactoryOptions o, GitHubUserTokens tokens) =>
        {
            if (!o.CopilotEnabled) return Results.NotFound("GitHub sign-in is not configured for this factory.");
            // Without Entra sign-in every visitor would share one GitHub account.
            if (ApiEndpoints.OwnerId(ctx) == "local" && !o.DevInMemory) return Results.BadRequest("Connecting GitHub requires factory sign-in.");
            var state = RandomToken();
            var verifier = RandomToken();
            ctx.Response.Cookies.Append(Cookie, $"{state}.{verifier}.{SafeReturn(returnTo)}", CookieOptions(o));
            return Results.Redirect(tokens.BuildAuthorizeUrl(RedirectUri(o), state, Challenge(verifier)));
        });

        app.MapGet("/auth/github/callback", async (string? code, string? state, string? error, HttpContext ctx, FactoryOptions o,
            GitHubUserTokens tokens, ILogger<Program> log, CancellationToken ct) =>
        {
            var cookie = ctx.Request.Cookies[Cookie];
            ctx.Response.Cookies.Delete(Cookie, CookieOptions(o));
            if (cookie?.Split('.', 3) is not [var expectedState, var verifier, var returnTo] ||
                string.IsNullOrEmpty(state) || !CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(state), Encoding.ASCII.GetBytes(expectedState)))
                return Results.BadRequest("The GitHub sign-in expired or was started in another browser. Try again.");
            if (!string.IsNullOrEmpty(error) || string.IsNullOrEmpty(code))
                return Results.Redirect(WithStatus(returnTo, "denied"));
            try
            {
                var connection = await tokens.ConnectAsync(ApiEndpoints.OwnerId(ctx), code, RedirectUri(o), verifier, ct);
                log.LogInformation("GitHub account {Login} connected for {User}", connection.Login, ApiEndpoints.User(ctx));
                return Results.Redirect(WithStatus(returnTo, "connected"));
            }
            catch (Exception e) when (e is GitHubAuthException or Azure.RequestFailedException or HttpRequestException)
            {
                log.LogWarning(e, "GitHub connection failed");
                return Results.Redirect(WithStatus(returnTo, "failed"));
            }
        });
    }

    public static string RedirectUri(FactoryOptions o) => $"{o.WebBaseUrl}/auth/github/callback";

    /// <summary>Only in-app routes, so the callback can't be used as an open redirect.</summary>
    public static string SafeReturn(string? returnTo) =>
        returnTo is { Length: > 0 and <= 200 } r && r.StartsWith("#/", StringComparison.Ordinal) && r.All(c => char.IsAsciiLetterOrDigit(c) || c is '#' or '/' or '-' or '_')
            ? r : "#/agents";

    private static string WithStatus(string returnTo, string status) => $"/?github={status}{SafeReturn(returnTo)}";

    private static CookieOptions CookieOptions(FactoryOptions o) => new()
    {
        HttpOnly = true, Secure = o.WebBaseUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase),
        SameSite = SameSiteMode.Lax, Path = CookiePath, MaxAge = TimeSpan.FromMinutes(10), IsEssential = true,
    };

    private static string RandomToken() => Base64Url(RandomNumberGenerator.GetBytes(32));
    public static string Challenge(string verifier) => Base64Url(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
    private static string Base64Url(byte[] b) => Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}

using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Factory.Core;
using Microsoft.AspNetCore.StaticFiles;

namespace Factory.Web;

public static class PublicEndpoints
{
    private static readonly FileExtensionContentTypeProvider ContentTypes = new();

    public static void MapPublicEndpoints(this WebApplication app)
    {
        app.MapGet("/healthz", () => Results.Ok("ok"));

        app.MapPost("/api/webhooks/github", async (HttpRequest req, IFactoryStore store, ISecretStore secrets,
            ILogger<Program> log, CancellationToken ct) =>
        {
            using var ms = new MemoryStream();
            await req.Body.CopyToAsync(ms, ct);
            var body = ms.ToArray();
            if (body.Length > 1_000_000) return Results.StatusCode(413);

            JsonElement payload;
            try { payload = JsonDocument.Parse(body).RootElement; }
            catch (JsonException) { return Results.BadRequest(); }

            var fullName = payload.TryGetProperty("repository", out var r) && r.TryGetProperty("full_name", out var fn) ? fn.GetString() : null;
            if (fullName == null || fullName.Split('/') is not [var owner, var name]) return Results.BadRequest();
            var repo = await store.GetRepositoryAsync(RepositoryConfig.MakeId(owner, name), ct);
            if (repo == null) return Results.NotFound();
            var secret = await secrets.GetAsync(repo.WebhookSecretName, ct);
            if (secret == null || !GitHubWebhook.IsValidSignature(body, req.Headers["X-Hub-Signature-256"], secret))
                return Results.Unauthorized();

            var evt = req.Headers["X-GitHub-Event"].ToString();
            if (evt == "ping") return Results.Ok(new { pong = true });
            if (evt != "issues" || payload.GetProperty("action").GetString() != "opened" || !repo.StartFromIssues || !repo.HasPat)
                return Results.Accepted();
            var hasSender = payload.TryGetProperty("sender", out var sender) && sender.ValueKind == JsonValueKind.Object;
            if (hasSender && sender.TryGetProperty("type", out var t) && t.GetString() == "Bot")
                return Results.Accepted();

            var issue = payload.GetProperty("issue");
            var title = issue.GetProperty("title").GetString() ?? "Untitled issue";
            var bodyText = issue.TryGetProperty("body", out var b) && b.ValueKind == JsonValueKind.String ? b.GetString() : "";
            var number = issue.GetProperty("number").GetInt32();
            var user = hasSender && sender.TryGetProperty("login", out var login) ? login.GetString() ?? "github" : "github";
            var session = await Sessions.CreateAsync(store, repo, title, $"{title}\n\n{bodyText}", number, $"github:{user}", ct);
            log.LogInformation("Session {Session} created from {Repo}#{Issue}; waiting for Play", session.Id, repo.FullName, number);
            return Results.Accepted($"/api/sessions/{session.Id}");
        });

        // Generated prototypes for the Tester's browser. Token-protected; served sandboxed to signed-in humans.
        app.MapGet("/preview/{sessionId}/{token}/{**path}", async (string sessionId, string token, string? path, HttpContext ctx,
            IFactoryStore store, CancellationToken ct) =>
        {
            var session = await store.GetSessionAsync(sessionId, ct);
            if (session == null || !CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(token), Encoding.UTF8.GetBytes(session.PreviewToken)))
                return Results.NotFound();
            var p = (path ?? "").TrimStart('/');
            if (p.Length == 0 || p.EndsWith('/')) p += "index.html";
            var artifact = await store.GetArtifactAsync(sessionId, p, ct);
            if (artifact == null) return Results.NotFound();
            if (!ContentTypes.TryGetContentType(p, out var type)) type = "application/octet-stream";
            var h = ctx.Response.Headers;
            h["X-Robots-Tag"] = "noindex";
            h["Access-Control-Allow-Origin"] = "*";
            h["Cache-Control"] = "no-store";
            if (ctx.Request.Cookies.ContainsKey("AppServiceAuthSession"))
                h["Content-Security-Policy"] = "sandbox allow-scripts allow-forms allow-modals allow-popups";
            return Results.Text(artifact.Content, type.StartsWith("text/") || type.Contains("javascript") || type.Contains("json")
                ? $"{type}; charset=utf-8" : type);
        });
    }
}

/// <summary>Enforces Container Apps Easy Auth identity on everything except public endpoints, plus a CSRF header for API writes.</summary>
public sealed class FactoryAuthMiddleware(RequestDelegate next, IConfiguration config)
{
    private readonly bool _required = !string.Equals(config["AUTH_REQUIRED"], "false", StringComparison.OrdinalIgnoreCase);
    private readonly HashSet<string> _allowed = (config["AUTH_ALLOWED_OBJECT_IDS"] ?? "")
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToHashSet(StringComparer.OrdinalIgnoreCase);

    public async Task InvokeAsync(HttpContext ctx)
    {
        // Without Easy Auth in front, principal headers come from the client and must not identify anyone.
        if (!_required)
            foreach (var h in ctx.Request.Headers.Keys.Where(k => k.StartsWith("X-MS-CLIENT-PRINCIPAL", StringComparison.OrdinalIgnoreCase)).ToList())
                ctx.Request.Headers.Remove(h);

        var path = ctx.Request.Path;
        if (path.StartsWithSegments("/preview") || path.StartsWithSegments("/api/webhooks") ||
            path.StartsWithSegments("/healthz") || path.StartsWithSegments("/.auth"))
        {
            await next(ctx);
            return;
        }

        var isApi = path.StartsWithSegments("/api") || path.StartsWithSegments("/hubs");
        if (path.StartsWithSegments("/api") && !HttpMethods.IsGet(ctx.Request.Method) && !HttpMethods.IsOptions(ctx.Request.Method) &&
            ctx.Request.Headers["X-Factory-Client"] != "1")
        {
            ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
            return;
        }

        if (_required)
        {
            var id = ctx.Request.Headers["X-MS-CLIENT-PRINCIPAL-ID"].ToString();
            if (string.IsNullOrEmpty(id))
            {
                if (isApi) ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                else ctx.Response.Redirect($"/.auth/login/aad?post_login_redirect_uri={Uri.EscapeDataString(path + ctx.Request.QueryString)}");
                return;
            }
            if (_allowed.Count > 0 && !_allowed.Contains(id))
            {
                ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                await ctx.Response.WriteAsync("Your account is not allowed to use this factory.");
                return;
            }
        }
        await next(ctx);
    }
}

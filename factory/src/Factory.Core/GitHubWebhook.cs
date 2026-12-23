using System.Security.Cryptography;
using System.Text;

namespace Factory.Core;

public static class GitHubWebhook
{
    /// <summary>Validates the <c>X-Hub-Signature-256</c> header using a constant-time comparison.</summary>
    public static bool IsValidSignature(byte[] body, string? signatureHeader, string secret)
    {
        if (string.IsNullOrEmpty(signatureHeader) || string.IsNullOrEmpty(secret) ||
            !signatureHeader.StartsWith("sha256=", StringComparison.Ordinal))
            return false;
        var expected = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), body);
        byte[] actual;
        try { actual = Convert.FromHexString(signatureHeader["sha256=".Length..]); }
        catch (FormatException) { return false; }
        return CryptographicOperations.FixedTimeEquals(expected, actual);
    }

    public static string NewSecret() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
}

public static class SecretNames
{
    public static string Pat(string repoId) => $"gh-pat-{Sanitize(repoId)}";
    public static string Webhook(string repoId) => $"gh-webhook-{Sanitize(repoId)}";
    public const string GitHubOAuthClientSecret = "github-oauth-client-secret";

    /// <summary>Per-user GitHub connection; hashed so the Entra object id is not exposed in the vault.</summary>
    public static string GitHubUser(string ownerId) =>
        "gh-user-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(ownerId)))[..40].ToLowerInvariant();

    // Key Vault secret names allow only alphanumerics and dashes.
    private static string Sanitize(string v)
    {
        var s = new string(v.Select(c => char.IsAsciiLetterOrDigit(c) ? c : '-').ToArray());
        return s.Length > 100 ? s[..100] : s;
    }
}

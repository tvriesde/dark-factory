using System.Text.Json.Serialization;
using Azure.Monitor.OpenTelemetry.AspNetCore;
using Factory.Core;
using Factory.Web;
using OpenTelemetry.Trace;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddFactoryCore(builder.Configuration);
builder.Services.AddScoped<IUsageHistory, UsageHistory>();
builder.Services.AddHttpClient();
builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});
builder.Services.AddSignalR().AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
if (FactoryOptions.FromConfiguration(builder.Configuration).DevInMemory)
{
    builder.Services.AddHostedService<InMemoryBroadcaster>();
    builder.Services.AddSingleton<IAgentPublisher, InMemoryAgentPublisher>();
}
else
{
    builder.Services.AddHostedService<ChangeFeedBroadcaster>();
    builder.Services.AddSingleton<IAgentPublisher, GitHubAgentPublisher>();
}

var otel = builder.Services.AddOpenTelemetry().WithTracing(t => t.AddSource(FactoryTelemetry.SourceName));
if (!string.IsNullOrEmpty(builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
    otel.UseAzureMonitor();

var app = builder.Build();

try
{
    var options = app.Services.GetRequiredService<FactoryOptions>();
    var added = await Seeder.SeedAsync(app.Services.GetRequiredService<IFactoryStore>(),
        Path.Combine(AppContext.BaseDirectory, "seed", "agents"), options.DefaultModel);
    app.Logger.LogInformation("Seeded {Count} agents", added);
    if (options.DevInMemory)
    {
        await DevData.SeedAsync(app.Services.GetRequiredService<IFactoryStore>(), app.Services.GetRequiredService<ISecretStore>());
        // Local GitHub sign-in testing: the in-memory secret store stands in for Key Vault.
        if (app.Configuration["GITHUB_OAUTH_CLIENT_SECRET"] is { Length: > 0 } ghSecret)
            await app.Services.GetRequiredService<ISecretStore>().SetAsync(SecretNames.GitHubOAuthClientSecret, ghSecret);
    }
}
catch (Exception e)
{
    app.Logger.LogWarning(e, "Agent seeding skipped");
}

app.UseMiddleware<FactoryAuthMiddleware>();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapPublicEndpoints();
app.MapGitHubAuth();
app.MapFactoryApi();
app.MapHub<FactoryHub>("/hubs/factory");
app.MapFallbackToFile("index.html");
app.Run();

public partial class Program;

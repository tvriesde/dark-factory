using Azure.Monitor.OpenTelemetry.Exporter;
using Factory.Core;
using Factory.Worker;
using Microsoft.Copilot;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddFactoryCore(builder.Configuration);
builder.Services.AddHttpClient();
builder.Services.AddSingleton<IRepoWriter, GitHubRepoWriter>();
builder.Services.AddSingleton<AgentFrameworkRunner>();
// One in-process Copilot runtime with no ambient credentials or OS tools; each session brings its user's token.
builder.Services.AddSingleton(_ => new CopilotClient(new CopilotClientOptions
{
    Mode = CopilotClientMode.Empty,
    GitHub = new ClientGitHubOptions { UseLoggedInUser = false },
    Runtime = RuntimeConnection.ForInProcess(Path.Combine(Path.GetTempPath(), "dark-factory-copilot")),
}));
builder.Services.AddSingleton<CopilotAgentRunner>();
builder.Services.AddSingleton<IAgentRunner, AgentRunnerRouter>();
builder.Services.AddSingleton<Func<RepositoryConfig, McpToolSet>>(sp => repo => new McpToolSet(
    sp.GetRequiredService<FactoryOptions>(), sp.GetRequiredService<ISecretStore>(), repo,
    sp.GetRequiredService<ILoggerFactory>().CreateLogger<McpToolSet>()));
builder.Services.AddScoped<Orchestrator>();
builder.Services.AddHostedService<QueueProcessor>();

var otel = builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService("factory-worker"))
    .WithTracing(t => t.AddSource(FactoryTelemetry.AllSources));
if (!string.IsNullOrEmpty(builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
    otel.UseAzureMonitorExporter();

var host = builder.Build();
var options = host.Services.GetRequiredService<FactoryOptions>();
try
{
    await Seeder.SeedAsync(host.Services.GetRequiredService<IFactoryStore>(),
        Path.Combine(AppContext.BaseDirectory, "seed", "agents"), options.DefaultModel);
}
catch (Exception e)
{
    host.Services.GetRequiredService<ILogger<Program>>().LogWarning(e, "Agent seeding skipped");
}
host.Run();

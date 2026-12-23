using System.Text.RegularExpressions;

namespace Factory.Core;

/// <summary>Parses GitHub Copilot custom agent profiles (<c>*.agent.md</c>) and maps their tools to factory tools.</summary>
public static partial class AgentMarkdown
{
    public const string FileSuffix = ".agent.md";

    public static readonly string[] DefaultOrder =
        ["triage", "business-analyst", "ux", "product-manager", "architecture", "developer", "tester", "deployment"];

    public static readonly IReadOnlyDictionary<string, GateKind> DefaultGates = new Dictionary<string, GateKind>
    {
        ["product-manager"] = GateKind.ApproveAfter,
        ["architecture"] = GateKind.ApproveAfter,
        ["deployment"] = GateKind.ApproveBefore,
    };

    // Copilot tool aliases -> factory tool ids ("server:tool"; "*" allows every tool on that server).
    private static readonly Dictionary<string, string[]> ToolMap = new(StringComparer.OrdinalIgnoreCase)
    {
        ["read"] = ["github:get_file_contents", "github:list_branches", "github:list_commits", "github:get_commit"],
        ["search"] = ["github:search_code", "github:search_repositories"],
        ["edit"] = ["factory:save_artifact"],
        ["agent"] = ["factory:route_to"],
        ["execute"] = [],
        ["github/issue_read"] = ["github:issue_read", "github:get_issue"],
        ["github/search_pull_requests"] = ["github:search_pull_requests", "github:list_pull_requests"],
    };

    private static readonly Dictionary<string, string[]> ExtraTools = new()
    {
        ["developer"] = ["playwright:*"],
        ["tester"] = ["playwright:*", "factory:report_verification"],
        ["product-manager"] = ["factory:report_delivery_decision"],
    };

    // Granted only when a seed agent is first imported, so the role stays switchable in the agent editor.
    private static readonly Dictionary<string, string[]> SeedTools = new()
    {
        ["deployment"] = ["github:create_pull_request", "github:pull_request_read"],
    };

    public static AgentDefinition Parse(string fileName, string markdown, string defaultModel)
    {
        var id = Path.GetFileName(fileName);
        if (id.EndsWith(FileSuffix, StringComparison.OrdinalIgnoreCase)) id = id[..^FileSuffix.Length];
        id = id.ToLowerInvariant();

        var text = markdown.Replace("\r\n", "\n");
        var front = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var body = text;
        var m = FrontMatter().Match(text);
        if (m.Success)
        {
            foreach (var line in m.Groups[1].Value.Split('\n'))
            {
                var idx = line.IndexOf(':');
                if (idx > 0) front[line[..idx].Trim()] = Unquote(line[(idx + 1)..].Trim());
            }
            body = text[m.Length..];
        }
        // Files published by the factory start with a marker comment; it isn't part of the instructions.
        body = string.Join('\n', body.Split('\n').Where(l => !l.TrimStart().StartsWith(AgentExport.MarkerPrefix, StringComparison.Ordinal)));

        var copilotTools = front.TryGetValue("tools", out var t)
            ? t.Trim('[', ']').Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => x.Trim('\'', '"')).ToArray()
            : [];

        return new AgentDefinition
        {
            Id = id,
            Name = front.GetValueOrDefault("name", id),
            Description = front.GetValueOrDefault("description", ""),
            Prompt = body.Trim() + "\n",
            Model = defaultModel,
            Tools = MapTools(id, copilotTools),
            Enabled = true,
            Source = "seed",
        };
    }

    public static List<string> MapTools(string agentId, IEnumerable<string> copilotTools)
    {
        var result = new List<string> { "factory:ask_user", "factory:report_blocked" };
        foreach (var tool in copilotTools)
            if (ToolMap.TryGetValue(tool, out var mapped)) result.AddRange(mapped);
        if (ExtraTools.TryGetValue(agentId, out var extra)) result.AddRange(extra);
        if (SeedTools.TryGetValue(agentId, out var seed)) result.AddRange(seed);
        return result.Distinct().ToList();
    }

    public static List<string> EffectiveTools(string agentId, IEnumerable<string> configuredTools)
    {
        var tools = configuredTools.Concat(ExtraTools.GetValueOrDefault(agentId, [])).ToList();
        // Deployment must append its summary and handoff to the session log before the PR, so it always gets save_artifact.
        if (tools.Contains(AgentRoles.PullRequestTool, StringComparer.OrdinalIgnoreCase)) tools.Add("factory:save_artifact");
        return tools.Distinct().ToList();
    }

    public static bool IsToolAllowed(IEnumerable<string> allowed, string server, string tool) =>
        allowed.Any(a => a.Equals($"{server}:{tool}", StringComparison.OrdinalIgnoreCase) ||
                         a.Equals($"{server}:*", StringComparison.OrdinalIgnoreCase));

    public static PipelineDefinition DefaultPipeline(IEnumerable<string> agentIds)
    {
        var ids = agentIds.ToHashSet();
        var ordered = DefaultOrder.Where(ids.Contains).Concat(ids.Except(DefaultOrder).Order());
        return new PipelineDefinition
        {
            Name = Workflows.FallbackName,
            Description = "Brief, scope, design, build, test and publish a use case with approval gates.",
            IsDefault = true,
            Steps = ordered.Select(a => new PipelineStep { AgentId = a, Gate = DefaultGates.GetValueOrDefault(a) }).ToList(),
        };
    }

    private static string Unquote(string v) =>
        v.Length >= 2 && v[0] == '"' && v[^1] == '"' ? v[1..^1].Replace("\\\"", "\"").Replace("\\\\", "\\")
        : v.Length >= 2 && v[0] == '\'' && v[^1] == '\'' ? v[1..^1].Replace("''", "'")
        : v;

    [GeneratedRegex(@"^---\n(.*?)\n---\n?", RegexOptions.Singleline)]
    private static partial Regex FrontMatter();
}

public static class Seeder
{
    /// <summary>Inserts agents and the default pipeline only when they do not exist yet; Cosmos stays the source of truth.</summary>
    public static async Task<int> SeedAsync(IFactoryStore store, string agentsDirectory, string defaultModel, CancellationToken ct = default)
    {
        if (!Directory.Exists(agentsDirectory)) return 0;
        var existing = (await store.ListAgentsAsync(ct)).Select(a => a.Id).ToHashSet();
        var added = 0;
        var seeded = new List<string>();
        foreach (var file in Directory.EnumerateFiles(agentsDirectory, "*" + AgentMarkdown.FileSuffix).Order())
        {
            var agent = AgentMarkdown.Parse(file, await File.ReadAllTextAsync(file, ct), defaultModel);
            seeded.Add(agent.Id);
            if (existing.Contains(agent.Id)) continue;
            await store.UpsertAgentAsync(agent, ct);
            added++;
        }
        if ((await store.ListPipelinesAsync(ct)).Count == 0 && seeded.Count > 0)
            await store.UpsertPipelineAsync(AgentMarkdown.DefaultPipeline(existing.Union(seeded)), ct);
        return added;
    }
}

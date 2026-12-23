# Dark Factory

The [Copilot cloud agent profiles](.github/agents) take an issue from intake
to a published HTML prototype. The issue only starts the work; the brief,
requirements, design, scope, architecture, and test evidence live beside
the prototype in `use-case/<slug>/`. The team delivers them in one
issue-linked pull request. See the [artifact owners and handoff contract](use-case/README.md#repository-artifacts).

| Agent | Handoff |
| --- | --- |
| Triage | Classifies the issue as new, update, or blocked; selects the path and coordinates delivery. |
| Business Analyst | Turns the issue into business rules, user flows, and numbered acceptance criteria. |
| UX Designer | Designs responsive flows and states; returns verified Figma frames or a clearly labeled wireframe fallback. |
| Product Manager | Sets the smallest useful scope, then decides whether the tested result is ready. |
| Architect | Specifies the files, interactions, technical constraints, and verification approach. |
| Developer | Creates or updates the prototype from the approved artifacts. |
| Tester | Checks the actual prototype in the browser and reports evidence against the criteria. |
| Deployment | Verifies the generated Pages catalog and opens the PR into `main` for maintainer review. |

## Visualize the agent team

Open [`agent-workflow.html`](agent-workflow.html) for an interactive map of the
eight agent profiles, their handoffs, and the scope/test/delivery gates. After a
merge to `main`, the Pages catalog also links to the visualization at
`agent-workflow.html`.

## Run the agents as a factory on Azure

The [`factory/`](factory/README.md) folder runs the same profiles outside
GitHub, on Azure Container Apps with Microsoft Agent Framework and Foundry
models. A live board shows every session, an inbox handles approvals and
questions, and the agent prompts are editable in Cosmos DB. Deploy it with
`factory/deploy.ps1`.

## Start from an issue on GitHub

Land the profiles on the default branch. Create an issue using the **HTML use
case** form, or describe the same information in a regular issue. For an
update, specify the existing slug. To run without automation, assign the issue
to Copilot on GitHub.com and select **Triage** in the agent picker.

For automatic intake, create **one shared Copilot Automation** from the
repository's **Agents > Automations** page. Automation settings are stored on
GitHub, not loaded from the repository. Use these settings:

| Setting | Value |
| --- | --- |
| Trigger | **When an issue is created**; no title filter, so plain issues also reach Triage. |
| Actors | Require repository write access. Do not enable Copilot-originated triggers. |
| Write scope | **Only this issue** (including resources created during the run). |
| GitHub tools | Read issue, get file, search PRs, commit and push changes, create PR. No issue comments, merge, issue close, or reviewer assignment tools. |
| Custom agent allowlist | `business-analyst`, `ux`, `product-manager`, `architecture`, `developer`, `tester`, `deployment` (profile stems); configure through the automation tooling that exposes `allowed_custom_agents`. |

Use this automation prompt:

> For the issue that triggered this run, read
> `.github/agents/triage.agent.md` and `use-case/README.md`. Follow Triage's
> instructions as the coordinator. Invoke the named specialist profiles using
> the custom-agent tool and use the files in `use-case/<slug>/` as the handoff.
> Checkpoint paused work on a feature branch. Put any question for the
> maintainer in the session summary for a reply in Copilot chat, not in an
> issue comment. Publish only after the required checks.
> If you cannot invoke a required specialist, test the actual changes, or
> publish to this repository with the granted tools, report the blocker.

Before enabling it for routine use, confirm in a smoke run that the cloud
session can invoke the named profiles, share artifacts and implementation,
push and resume a checkpoint, and let Deployment open one issue-linked PR
with the selected tools. If the
automation cannot run the profiles, use the manual Triage entry point rather
than allowing it to skip the specialists.

Selecting **Pause for maintainer approval** stops after scope and draft design,
before implementation or any Figma write. Triage asks for scope approval and
any other workflow decisions in Copilot chat, never in issue or PR comments.
If the run has no interactive chat, it saves a checkpoint and leaves the
question in its final summary. A maintainer can resume in Copilot chat with the
use-case path, checkpoint branch or PR, and their decision. This does not
replace GitHub PR review: once Deployment opens the PR, only a maintainer
reviews, approves, and merges it.

## Publish to GitHub Pages

In **Settings > Pages > Build and deployment**, set **Source** to
**GitHub Actions**. If Pages is unavailable, check that the repository owner's
plan supports Pages for private repositories and that GitHub Actions is
enabled. Check site visibility before publishing: a private repository does
not automatically make its Pages site private.

Every push to `main`, including a merged pull request, triggers GitHub Actions
to publish the generated catalog. Approval alone, closing a PR without merging,
and feature-branch pushes do not publish. No Copilot Automation, MCP server,
or personal access token is needed for Pages. If you configured
`pages-actions` and `COPILOT_MCP_PAGES_ACTIONS_AUTH`
solely for this site, you can remove both and revoke the unused token.

To publish on demand, use **Actions > Deploy use cases to Pages > Run workflow**
on `main`. The site URL appears on the workflow run and in **Settings > Pages**.
The site opens at a generated `index.html` listing each use case.

Each agent run also records the team's conversation in
`use-case/<slug>/sessions/issue-<n>.jsonl`. For cases with a session log, the
catalog links a **Session insights** page that shows the agent network, a
handoff timeline, a short summary from each agent, and a conversation log
you can replay step by step. Only agent communication is logged, never
command output. See the [session log contract](use-case/README.md#session-log).

## Connect Figma

[Figma's official MCP server](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/)
supports editable designs via [`use_figma`](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/#use_figma).

1. For an **interactive GitHub.com session**, open
   [Copilot customization](https://github.com/copilot/customize), find
   **Figma** among the connectors, and connect your Figma account. Start a
   supported cloud sandbox session and verify it exposes `use_figma` with
   write access to a designated test Design file. If the connector appears
   under a different name than `figma`, use the UX profile's instructions
   manually in that connected session. The Triage and UX profiles both grant
   `figma/*`: a custom agent only receives tools in its `tools:` list, and UX
   can only use Figma tools that Triage, which invokes it, also has.
2. For **automatic issue runs**, open the repository's **Settings > Copilot >
   MCP servers** (under **Code, planning, and automation**). This is where
   a repository administrator can add a cloud-compatible MCP integration.
   After configuring it, edit the automation under **Agents > Automations**
   and grant the UX tools from that server explicitly.

GitHub's [repository MCP configuration](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/configure-mcp-servers)
does not support remote OAuth sign-in, and [managed connectors](https://docs.github.com/en/copilot/concepts/customizations/copilot-connectors)
are not available in Actions-backed sessions. Do not add the official server
URL to repository MCP settings and expect issue-driven runs to sign in. For
unattended Figma creation, an administrator needs an approved, noninteractive
MCP integration that actually exposes Figma write tools. Configure it as
`figma` in GitHub's MCP settings, grant only the Figma tools listed by UX,
and supply a designated Design file, or a team or project where UX may create a new one, through maintainer-controlled
configuration. Before writing, UX still needs a maintainer's chat approval of
the destination recorded in `brief.md`. Do not put credentials in the repo or
use issue links as authorization to write to a file.

Until then, an automatic run produces annotated desktop and mobile wireframes
in `design.md`. If the issue opts into **Require a verified Figma design**,
the run checkpoints and stops instead. A maintainer can use UX in a connected
client and supply the verified node link and design evidence when resuming
from that checkpoint.

GitHub references: [custom agent syntax](https://docs.github.com/en/copilot/reference/custom-agents-configuration),
[creating custom agents](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/create-custom-agents),
and [creating automations](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/create-automations).

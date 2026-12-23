# Dark Factory on Azure

This folder runs the same [agent profiles](../.github/agents) that Copilot uses on GitHub as an
automated software factory in your own Azure subscription. The agents run on
[Microsoft Agent Framework](https://learn.microsoft.com/agent-framework/) with Foundry models. The UI shows
every session moving through the pipeline. When an agent needs you, it waits in the inbox.

```text
            ┌──────────── Container Apps environment (Consumption, scale to zero) ────────────┐
 browser ──►│ web (ASP.NET + React)  ──queue──►  worker (Agent Framework orchestrator)          │
  Entra     │   REST + SignalR          runs        │  ├─► Foundry models (per agent)         │
  sign-in   │   GitHub webhook                      │  ├─► GitHub MCP (per-repo PAT)           │
            │                                       │  └─► playwright MCP (internal app)      │
            └───────────┬─────────────────────────────────┬─────────────────────────────────────┘
                        ▼                                 ▼
              Cosmos DB (agents, pipeline,       Key Vault (PATs, webhook secrets)
              sessions, events, artifacts)       App Insights (agent tracing)
```

| Piece | What it does |
| --- | --- |
| `src/Factory.Web` | Hosts the UI, the REST API, SignalR live updates (via the Cosmos change feed), the GitHub webhook and the sandboxed prototype preview. |
| `src/Factory.Worker` | Takes run messages from the queue and runs agents in pipeline order with human gates. It checkpoints each agent's conversation to Cosmos so it can stop at any gate and resume later. |
| `src/Factory.Core` | Shared models, the Cosmos store, the `*.agent.md` parser/seeder and the Key Vault and queue clients. |
| `infra/main.bicep` | All Azure resources. Every resource is tagged `SecurityControl: Ignore`. |
| `deploy.ps1` | One-command deployment with the Azure CLI. |

## How a session runs

1. **Start.** Create a session with **New request** in the UI, or let one be created when an issue is opened in a connected repository (via the webhook). A new session waits on the board as **Not started** until someone presses **▶ Play**.
   - Every session gets a **workflow**: a named sequence of agents with its own gates. New requests and GitHub issues start with the **default workflow**; New request lets you pick another.
   - Until Play, choose the workflow name (▾) on the board row to switch. Once started, the session keeps a snapshot of its workflow, so later edits to the workflow don't affect it.
2. **Workflow.** The worker creates the branch `factory/<session>` and runs the session's workflow. The seeded **Full delivery** workflow runs Triage → Business Analyst → UX → Product Manager ◆ → Architect ◆ → Developer → Tester → Deployment ◆.
3. **Artifacts.** Every agent saves its files under `use-case/<slug>/` with `save_artifact`. The orchestrator commits them to the work branch.
   - The session's **Activity** tab shows event dates and times in your local time zone and opens at the latest matching event.
   - Agents write each timeline message as a one-line headline plus at most three short bullets, and keep details in artifacts.
   - The **Artifacts** tab and the approval page render Markdown artifacts and pretty-print JSON and session logs; use **Raw** to see the source.
4. **Gates.** Gates (◆) pause the session (amber) until you act in the inbox:
   - Choose **Review approval** on the waiting board cell or in the inbox to open the decision directly. The review page opens a Markdown artifact when available, preferring files from the agent being reviewed for an after-run gate. Use the artifact picker to read other saved files without leaving the review. **Back to board** returns to the session's workflow grid.
   - **Approve after** reviews an agent's output. **Approve before** releases a step; Deployment is the final approval before the PR.
   - The action bar stays visible while you read. Approve with an optional note, or select **Request changes** and explain what should change.
5. **Questions.** Any agent can call `ask_user`. Choose **Answer question** on the waiting board cell to open the inbox at that question, with the reply box focused. Your answer resumes that agent.
6. **Blockers.** If an agent reports a blocker, the coordinator is consulted. The coordinator is the workflow's one agent with the `factory:route_to` tool (Triage by default, via the Copilot `agent` tool); a workflow can have at most one. It routes the work back with `route_to(agent, instructions)` or asks you.
7. **Verification loop.** The Tester records its verdict with `report_verification(verdict, summary, findings)`. Each finding has the criterion, severity, reproduction steps, and expected and actual results.
   - On `fail` or `blocked`, the worker sends the findings back to the Developer as a fix checklist. The Tester then receives a retest checklist and must rerun every finding in a real browser before rechecking the other criteria.
   - This repeats for up to `MAX_VERIFICATION_ROUNDS` fix rounds (default 3).
   - **When the loop is stuck**, the coordinator steps in: when the same finding fails two rounds in a row, or the Developer reports it cannot fix the findings. It can route the work to the Developer with guidance, or to an earlier agent (UX, Business Analyst, Architect) for a design, requirement or plan change; the Developer then gets the open findings again and the Tester retests. It can also ask you, or let the normal loop continue. It is consulted once per finding per fix cycle, and it can never accept findings or record a pass.
   - If findings remain after the rounds, or the Developer cannot fix them and the coordinator does not route the work, the Tester's cell waits for you. The review shows the open findings: choose **Accept as known issues & retest**, or **Request more fixes** to send your feedback to the Developer for a new set of rounds.
   - Accepting is a waiver, not a pass. The Tester retests the current implementation in a real browser and must still report `pass` for every criterion you did not accept; the accepted findings are listed as known issues in `verification.md`.
   - A Tester that ends its turn without a verdict is reminded once, then the coordinator is consulted.
8. **Deployment gate.** Deployment does not start, and does not ask for approval, until it has a Tester `pass` *and* a Product Manager `ship` for the same implementation snapshot. The snapshot is a SHA-256 of every file under `use-case/<slug>/` except Markdown, `sessions/` and `insights/`.
   - If the files changed after the pass, the session goes back to the Tester.
   - If there is no `ship` for the current snapshot, the worker runs a delivery review with the Product Manager (an agent with `report_delivery_decision(decision, reason)`) without rerunning the steps after it. On `hold`, the coordinator is consulted or you are asked; your answer goes back to the Product Manager.
   - A workflow with Deployment but no Tester before it fails rather than deploying unverified work. Accepted findings are listed as known issues in the PR.
9. **Pull request.** Deployment opens one PR from the work branch into the default branch. You review and merge it on GitHub as usual.
   - Factory agents have no shell, so Deployment does not run `scripts/build_pages.py` itself. The `Check Pages build` workflow (`.github/workflows/pages-check.yml`) builds the Pages artifact, validates the session logs, and runs `scripts/check_pages_artifact.py` to confirm the catalog links every use case and every local link resolves; merge only when it passes.

The board opens on **Sessions**: one tile per workflow with counts for needs you, running, not started, done and failed. Select a tile to open **Sessions › Workflow name**, a grid with one row per session and one column per agent in that workflow. **All sessions** shows every session regardless of workflow. The cell colors mean: gray idle, blue running, amber waiting for you, green done, red failed. A waiting cell is the action: **Review approval** or **Answer question**.

### Usage and credits

Each session row shows a usage line under its title, such as `Usage: 24.8k tokens · 3.2 Copilot credits`. Select it to open **Session usage**. That page shows:

- Total tokens and Copilot credits.
- Breakdowns **by agent, model and provider**, with input and output tokens shown separately.
- Every agent run as an expandable row: first runs, retries, answers, revisions and rework. Expand a run to see each model it used, with calls, cached input, reasoning tokens and effort.

The counts are exactly what the provider reported, never estimated:

- Foundry reports one usage total per run.
- The Copilot SDK reports usage per model call, and the charge in nano-AIU (1 credit = 1,000,000,000 nano-AIU).
- When the SDK reports no charge, the page shows **Credits unavailable**, not zero.
- If only some calls reported a charge, the credits are shown as a lower bound (`≥`).
- Sessions with only Foundry agents show no credits.

Usage is stored on the session document. Runs cancelled midway are not recorded.

Open the top-level **Usage** tab for daily usage across sessions. Pick a 7-, 30-, or 90-day UTC window and group
the tokens or Copilot credits chart by workflow, session, model, or agent. The table shows each model attempt and
links back to its session usage. Copilot USD cost uses $0.01 per reported credit and is not shown for unreported
charges or Foundry usage.

## Agent definitions live in Cosmos DB

The **Agents** page keeps unsaved workflow and agent edits while you switch between entries on that page.
Select **Save** (or **Create**) to persist them before leaving the Agents page or reloading the browser.

- **Seeding.** On first start, `.github/agents/*.agent.md` are imported into the `agents` container, along with the default **Full delivery** workflow (`pipelines` container). The import happens once. After that, Cosmos is the source of truth, and redeploying never overwrites your edits.
- **Publishing to a repository.** On the Repositories page, **Publish agents** opens a pull request that writes the agents of one chosen workflow to `.github/agents/<id>.agent.md` in that repository, so people can use them in VS Code and GitHub Copilot.
  - Only your instructions are exported. Factory-only tools (`factory:*`, such as reporting a verdict) and the factory's runtime instructions are left out; other tools are mapped back to IDE names (`read`, `search`, `edit`, `agent`, `github/...`, and `execute` plus `playwright/*` for browser checks).
  - Each generated file carries a `<!-- dark-factory: ... -->` marker. A later publish only updates files with that marker; hand-written files with the same name are skipped, and disabled agents aren't exported.
  - The export is one-way: edits made in the repository are overwritten on the next publish. The dialog shows per file whether it is new, changed, up to date or skipped before you open the PR.
- **The Agents page.** Use it to:
  - Edit the prompt (markdown), the model, temperature, max output tokens and allowed tools.
  - Enable or disable an agent.
  - Add new agents.
  - Create, duplicate and delete workflows; reorder their steps and set the gate per step.
  - Set the default workflow. You can't delete the default; choose another default first.
- **Per-agent model.** Choose a provider and model per agent:
  - **Microsoft Foundry** (default): pick from the Foundry deployments (`FOUNDRY_DEPLOYMENTS`; the first one is the default). To add a model, add it to `-Models` and run `deploy.ps1` again.
  - **GitHub Copilot**: the agent runs on the GitHub Copilot SDK with the GitHub account of the person who started the session. See [GitHub Copilot agents](#github-copilot-agents).
- **Tools.** The Copilot tool aliases are mapped to factory tools:
  - `read` maps to GitHub file/branch/commit reads.
  - `search` maps to GitHub code search.
  - `edit` maps to `save_artifact`.
  - `agent` maps to `route_to`.
  - `github/issue_read` maps to the GitHub issue tools.
  - Developer and Tester always get `playwright:*`. The seeded Deployment agent starts with `create_pull_request` enabled, but you can switch it off like any other tool.
  - Every agent can use `ask_user` and `report_blocked`.
- **Roles come from tools.** There is no separate role field, and a workflow doesn't need its own agents. The factory recognizes:

  | Role | Recognized by | What the factory does |
  |------|---------------|-----------------------|
  | Verifier | `factory:report_verification` | Its pass is required before Deployment; failures go back to the Developer. |
  | Delivery reviewer | `factory:report_delivery_decision` | Decides ship or hold at the Deployment gate. Taken from the workflow, otherwise the first enabled agent in the factory. |
  | Deployment | `github:create_pull_request` | Opens the PR only after the deployment gate is met. The factory always grants it `save_artifact`, limited to the case's `sessions/issue-<n>.jsonl`, so it can append its log entry without changing verified files. The agent id and name play no part. |
  | Coordinator | `factory:route_to` | Consulted when an agent is blocked or the fix loop is stuck. One per workflow; saves that would create a second are rejected. |

  The agent editor shows these as badges, each with the reason it was recognized. It also has:
  - **Factory capabilities**: plain-language switches for these tools above the expandable **Advanced tools** list. Tools the factory always grants by agent id (see above) are shown as locked. A verifier without browser tools gets a warning.
  - **Instructions added by the factory**: a read-only preview of the runtime section appended to your prompt, so you only write the role-specific part yourself.
  - **Used in workflows**: which workflows use the agent and what an unsaved change would break or fix, for example "turning off verification leaves Full delivery without a verifier before Deployment".
- **Workflow checks.** The workflow editor shows the roles each workflow resolves to (coordinator, verifier, delivery reviewer and where it comes from, and Deployment) and flags problems before a run spends tokens. Errors: a missing verifier before Deployment, no enabled delivery reviewer anywhere in the factory, unknown agents. Warnings: disabled steps, a verifier without browser tools, a verifier as the first step (no earlier agent to fix its findings). Errors block saving the workflow, creating a request for it, switching a session to it and pressing ▶ Play (the API returns `400` with code `workflow-invalid`). Saving an agent that would introduce errors in a workflow asks for confirmation instead, so you can rewire several agents in turn.
- **Agents in use are locked.** Runs read agent definitions live at each step, so while a run is queued, running or waiting for you, the agents in its workflow can't be saved or deleted (`409`, code `agent-in-use`; the editor shows why). The same applies to changes that would swap the factory-picked delivery reviewer for such a run. Failed, cancelled and finished runs don't lock anything, so you can fix an agent and then retry.

## GitHub Copilot agents

An agent can run on **GitHub Copilot** instead of Foundry. Its model calls then use the Copilot plan of the
factory user who pressed **Play** on the session, not the factory's Azure subscription. Foundry stays the
default, and one pipeline can mix both providers.

**How a user authenticates**

1. The user signs in to the factory with Entra ID as usual.
2. They click **Connect GitHub** in the top bar. The factory redirects them to GitHub to authorize the
   factory's GitHub App. The request carries a one-time `state` and a PKCE challenge, kept in a 10-minute,
   HttpOnly cookie on that browser.
3. GitHub redirects back to `/auth/github/callback`. The web app checks `state`, exchanges the code with the
   PKCE verifier and the app's client secret, and stores the GitHub user token and refresh token in Key Vault
   (`gh-user-<hash of the Entra object id>`). Tokens never reach the browser or Cosmos DB.
4. The top bar then shows `@login`. Clicking it disconnects: the factory deletes the secret and asks GitHub to
   revoke the authorization.

**How a run uses it**

- Pressing **Play** records who started the session and their Entra object id. This works the same for
  sessions from **New request** and from GitHub issues. If the workflow contains a Copilot agent, Play is
  refused until that user has connected GitHub.
- For each Copilot agent turn, the worker reads that user's token and refreshes it when less than two hours
  remain. GitHub App user tokens last eight hours and are rotated with the refresh token. The worker passes it
  to a Copilot SDK session scoped to that turn.
- The Copilot runtime runs in the worker process in `empty` mode: no shell, file, or URL tools, and no ambient
  credentials. Only the agent's factory and MCP tools are available; anything else needing permission is denied.
- Each turn uses a fresh Copilot session. The agent's earlier turns are stored in the Cosmos checkpoint and
  replayed, so a session can resume on any worker replica after a gate or a scale-to-zero.
- If the connection is missing or the refresh token has expired (after about six months), the step fails with
  a message to reconnect, then **Retry** continues it.
- If a worker stops mid-step (deploy or scale-in), its queue message reappears after about five minutes and the
  current step reruns. If a run still sits in **Running** with no activity for 10 minutes and no worker holds its
  lease, the session panel shows **Resume stalled run**, which reruns the current step.

**Limits**

- The account of whoever pressed Play is used for the whole session, also when someone else answers a gate.
- Temperature and max output tokens apply to Foundry only. The model defaults to `fusion` (Copilot Fusion,
  formerly `hydrafusion`, which the SDK no longer accepts). Any model id the user's Copilot plan and
  organization policy allow can be entered, such as `auto`, `claude-opus-5.5` or `gpt-6.2-sol`.
- **Reasoning effort** can be set per Copilot agent: none, low, medium, high, extra high (`xhigh`) or max. Leave
  it on **Model default** to let the model decide. Models support different levels. Higher effort uses more
  tokens and credits.
- The worker image is about 200 MB larger because it bundles the native Copilot runtime.

**Set it up**

1. Create a GitHub App under **Settings → Developer settings → GitHub Apps → New GitHub App** (or in your
   organization's settings):
   - Callback URL: `https://<web>/auth/github/callback` (printed by `deploy.ps1`).
   - Keep **Expire user authorization tokens** on. Turn **Webhook** off. No permissions are needed.
2. Generate a client secret. Put both values in `factory/.env` (copy [.env.example](.env.example); `.env` is
   excluded from git and from the image build context) and deploy:

   ```powershell
   ./deploy.ps1 -RestrictToMe
   ```

   Or pass them directly: `-GitHubAppClientId Iv23... -GitHubAppClientSecret (Read-Host -AsSecureString)`.
   The secret goes to Key Vault as `github-oauth-client-secret`. Later redeploys keep the client id.
3. On the **Agents** page, set **Model provider** to **GitHub Copilot** for the agents that should use it.

## GitHub access through MCP

The worker connects agents to the official **GitHub MCP server**. By default it uses the remote endpoint
`https://api.githubcopilot.com/mcp/`, with the repository's PAT as a bearer token. Only the tools allowed for
each agent are exposed to it. The checkout is virtual: agents read files from any branch with
`get_file_contents` and search code with `search_code`. Writes go through the orchestrator, which commits
artifacts to the work branch over the GitHub REST API. That way agents cannot push anywhere else.

To connect a repository:

1. Create a **fine-grained PAT** at <https://github.com/settings/personal-access-tokens>. Restrict it to that repository only and grant:
   - Contents: Read and write
   - Pull requests: Read and write
   - Issues: Read
   - Metadata: Read (granted automatically)
2. In the factory UI, open **Repositories → Add repository**, enter `owner/name`, and paste the token. The token goes straight to Key Vault and is never shown again. Use **Test** to confirm access.
3. Optional, to start sessions from issues: click **Webhook secret**, then in GitHub go to **Settings → Webhooks → Add webhook**.
   - Payload URL: `https://<web>/api/webhooks/github`
   - Content type: `application/json`
   - Secret: the value shown once in the UI
   - Events: **Issues**

   Then enable **Start from issues** on the repository. Issues opened by bots are ignored.

**Self-hosted alternative.** If your organization blocks the remote MCP endpoint for PATs, run
`ghcr.io/github/github-mcp-server` as another internal container app:
- Command: `github-mcp-server http`, port 8082.
- Run `deploy.ps1`, then set `githubMcpUrl` to `https://<app>.internal.<domain>/mcp` (Bicep parameter `githubMcpUrl`).

The worker sends the same bearer token, so nothing else changes.

**Playwright MCP.** The Developer and Tester drive a real browser through `mcr.microsoft.com/playwright/mcp`. It runs as an
internal-only container app that scales to zero. It opens the prototype at the factory's preview URL:
`/preview/<session>/<token>/use-case/<slug>/`. The preview serves the branch's artifacts with a token.
Artifacts are available in the preview as soon as `save_artifact` is called; the repository commit still happens
after the agent turn. The factory worker has no local shell, so agents must not try to start a local server.
Browsers that are signed in to the factory get a sandboxing CSP, so prototype scripts cannot call the factory API.

## Deploy

Prerequisites:
- PowerShell 7.
- Azure CLI logged in (`az login`) with Owner, or Contributor plus User Access Administrator, on the subscription.
- Permission to create an Entra app registration.
- Docker isn't needed: images are built in ACR.

```powershell
cd factory
./deploy.ps1 -RestrictToMe          # only you can sign in
# options: -ResourceGroup rg-darkfactory -Location switzerlandnorth -FoundryLocation switzerlandnorth
#          -Models gpt-6.2-sol,gpt-6.1-terra -ModelCapacity 50 -AllowedObjectIds <oid,oid> -SkipBuild -NoAuth
#          -AppOnly -Prefix df2       # update existing web and worker apps without deploying infrastructure
#          -GitHubAppClientId Iv23... -GitHubAppClientSecret <securestring>   (GitHub Copilot agents)
```

The script does the following:

1. Registers the resource providers and creates the resource group with the tag `SecurityControl: Ignore`.
2. Creates or reuses the Entra app `dark-factory-<rg>`. On redeploy, it verifies the web app's current sign-in secret with Entra and reuses it if valid. If there is no configured secret or Entra reports it as expired or invalid, the script adds a new credential without revoking existing ones. Other verification failures stop the deployment rather than trigger rotation.
3. Picks the latest version of each model in the Foundry region.
4. Uses the Cosmos DB free tier if the subscription has none yet, otherwise serverless.
5. Deploys the infrastructure, sets the sign-in redirect URI, builds both images with `az acr build` and deploys the three container apps.

It prints the UI and webhook URLs at the end. Rerun it at any time to roll out new code; it is idempotent.

For code-only releases to an existing environment, use `./deploy.ps1 -AppOnly -Prefix df2 -ResourceGroup rg-darkfactory`.
This skips infrastructure, Entra, and model setup; it queues both ACR image
builds concurrently, updates only the web and worker Container Apps, and waits for both revisions to be healthy.
Use `-SkipBuild` with `-AppOnly` to update the apps to the existing `latest` images instead.

For a fresh deployment in a replacement subscription, confirm the active subscription with
`az account show`, then run from this directory:

```powershell
$compiled = az bicep build-params --file .\infra\redeploy.bicepparam --stdout | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Could not compile the redeployment parameters.' }
$params = $compiled.parametersJson | ConvertFrom-Json
.\deploy.ps1 -Prefix $params.parameters.prefix.value -CosmosLocation $params.parameters.cosmosLocation.value -RestrictToMe
```

The new prefix and the target resource group's ID give the globally named resources new names.
This parameter file places Cosmos DB in Germany West Central; the other services stay in Switzerland North.
This provisions empty data stores; it does not migrate sessions, agent edits, or repository secrets.

Sign-in uses Container Apps Easy Auth with Entra ID. `AUTH_ALLOWED_OBJECT_IDS` (from `-RestrictToMe` or
`-AllowedObjectIds`) limits access to specific users. Mutating API calls also require an `X-Factory-Client`
header, as CSRF protection.

## Tracing

Both apps export OpenTelemetry to Application Insights. The worker uses the Azure Monitor exporter; the web uses
`UseAzureMonitor`. Agent Framework emits `invoke_agent`, `chat` and `execute_tool` spans following the GenAI
semantic conventions. They are nested under a `factory.session` span per run.

- Open **Application Insights → Agents** (preview) to see agent runs, tokens, tool calls and failures.
- To jump to the traces for a session, use **Traces** in the session panel.
- The Foundry project has an App Insights connection, so the traces also appear in the Foundry portal under **Tracing**.
- Prompts and completions are recorded by default. Set the Bicep parameter `traceSensitiveData=false` to turn that off.

## Cost

Everything idles at, or close to, zero:

| Resource | Cost profile |
| --- | --- |
| Container Apps | Consumption plan, every app has `minReplicas: 0`. The worker scales on the queue (KEDA), the web app on HTTP. The monthly free grant usually covers light use. |
| Cosmos DB | Free tier (1000 RU/s and 25 GB free), or serverless when the free tier is taken. |
| Foundry | Pay per token (GlobalStandard). There is no charge without traffic. |
| Container Registry | Basic, about 5 USD/month. This is the only fixed cost. |
| Log Analytics / App Insights | 30-day retention and a 1 GB/day cap. |
| Key Vault, Storage queue | Cents per month. |

A cold start of the web app takes a few seconds after idling.

## Local development

No Azure is needed. The dev profile uses an in-memory store with demo sessions.

```powershell
cd factory/src/Factory.Web
dotnet run                          # http://localhost:5080 (profile dev-inmemory)
cd ClientApp; npm install; npm run dev   # optional: Vite dev server with hot reload on :5173
```

The worker needs real Azure resources. Set the same environment variables the container apps use (see
`infra/main.bicep`) and run `dotnet run` in `src/Factory.Worker`.

To try **Connect GitHub** locally, register a GitHub App with the callback
`http://localhost:5080/auth/github/callback`, then set `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET`
before `dotnet run`. The in-memory store keeps the secret in place of Key Vault.

Tests: `dotnet test` in `factory/`. The live Copilot test runs only when `DF_COPILOT_TEST_TOKEN` holds a GitHub
user token with Copilot access, for example `$env:DF_COPILOT_TEST_TOKEN = gh auth token`.

## Troubleshooting

- **Model not available.** Choose another region with `-FoundryLocation`, or other models with `-Models`. `az cognitiveservices model list -l <region>` lists what the region offers.
- **A redeploy fails after you deleted the resource group.** Key Vault and the AI Services account are soft-deleted. Purge them first, or use a different `-Prefix`:
  - `az keyvault purge -n <name>`
  - `az cognitiveservices account purge -g <rg> -n <name> -l <region>`
- **GitHub tools fail with 401.** Check the PAT with **Test** on the Repositories page. Check that the org allows fine-grained PATs, and approve the token if the org requires approval.

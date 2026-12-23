# Dark Factory Azure update

Status: Validated

## Target and scope

- Update the existing `df2` deployment in `rg-darkfactory` in the confirmed Azure subscription.
- Retain Switzerland North for Container Apps and Foundry, Germany West Central for Cosmos DB, existing model deployments, existing Entra allowlist, and GitHub sign-in configuration.
- Rebuild and deploy the current Factory web and worker images, including workflows, session usage, reasoning effort, and Developer browser preview support. Do not retry existing sessions or separately publish GitHub Pages design examples.

## Deployment and verification

Use the Azure CLI recipe via `factory/deploy.ps1`. Retain the existing image tags as rollback references. Verify that both apps use the new tag, their revisions are healthy, the web health endpoint responds, and Entra sign-in is still enforced.

## All validation checks pass

- [x] Core validation: CLI, authentication, Bicep build, Azure validate, and what-if.
- [x] Container builds and build context.
- [x] Azure Policy validation for this update.

## 7. Validation Proof

- 2026-12-21, 14:25–14:32 CET: `validate-deployment.ps1 -Scope group -ResourceGroup rg-darkfactory` passed all five checks using the current deployment parameters (without the credential). Structured `az deployment group what-if` reported zero resource creates or deletes, 26 modifications, eight unchanged resources and two ignored resources.
- Azure Policy reported no group resources noncompliant with the deny or deploy policies. Existing Security Center findings are audit-only and this update does not remediate them.
- `az acr build` succeeded for the candidate web (`dh7`) and worker (`dh8`) containers. The web Dockerfile builds the UI with Node.js 22 LTS and serves the compiled assets using ASP.NET Core 10; the worker uses .NET 10. The isolated staging context excludes local settings such as `.env`.
- Static review verified the shared app identity's ACR, Cosmos DB, Storage Queue, Key Vault and Foundry role scopes. The existing Container Apps environment is healthy, and the registry has `AcrPull`.
- The existing HTTPS health endpoint returned 200 before the update. The previous application image tag is `20261221132248`.

## Deployment result

- 2026-12-21: `factory/deploy.ps1` completed successfully. Web `df2-web--0000002` and worker `df2-worker--0000003` are running image tag `20261221143256`; Playwright is also running.
- HTTPS `/healthz` returned 200. The signed-out root redirected (302), and the existing Entra allowlist and GitHub sign-in configuration were preserved.
- Live Azure CLI role checks confirmed ACR AcrPull, Storage Queue Data Contributor, Key Vault Secrets Officer, Cognitive Services OpenAI User, and Cosmos DB Built-in Data Contributor for the shared app identity.

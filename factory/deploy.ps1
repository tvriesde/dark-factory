<#
.SYNOPSIS
  Deploys Dark Factory end to end with the Azure CLI and your current `az login` credentials.

.DESCRIPTION
  1. Registers resource providers and creates the resource group (tag SecurityControl: Ignore).
  2. Creates or reuses the Entra app registration and checks the existing Easy Auth credential.
  3. Discovers the latest model versions in the Foundry region and checks Cosmos DB free tier availability.
  4. Deploys the infrastructure (Bicep), builds the web and worker images in ACR, then deploys the container apps.
  Use -AppOnly to rebuild the web and worker images and update only the existing container apps.

.EXAMPLE
  ./deploy.ps1
  ./deploy.ps1 -ResourceGroup rg-darkfactory -Location swedencentral -Models gpt-6.2-sol,gpt-6.1-terra
  ./deploy.ps1 -AppOnly -Prefix df2 -ResourceGroup rg-darkfactory
#>
#requires -Version 7
[CmdletBinding()]
param(
    [string]$ResourceGroup = 'rg-darkfactory',
    [string]$Location = 'switzerlandnorth',
    [string]$FoundryLocation = 'switzerlandnorth',
    [string]$Prefix = 'df',
    [string[]]$Models = @('gpt-6.2-sol', 'gpt-6.1-terra'),
    [int]$ModelCapacity = 50,
    [string]$ModelSku = 'GlobalStandard',
    # Comma-separated Entra object ids allowed to use the factory; empty allows every user in your tenant.
    [string]$AllowedObjectIds = '',
    [switch]$RestrictToMe,
    # Deploys without sign-in. The UI is then reachable by anyone who knows the URL; only for short experiments.
    [switch]$NoAuth,
    # Use Cosmos DB serverless even when the free tier is available.
    [switch]$CosmosServerless,
    # Rebuild and update only the existing web and worker apps; do not deploy infrastructure.
    [switch]$AppOnly,
    [switch]$SkipBuild,
    [string]$ImageTag = (Get-Date -Format 'yyyyMMddHHmmss'),
    [string]$CosmosLocation = $Location,
    # GitHub App that users authorize to run GitHub Copilot agents with their own Copilot plan. Kept across redeploys when omitted.
    [string]$GitHubAppClientId = '',
    # Stored in Key Vault; only needed the first time or when rotating it.
    [securestring]$GitHubAppClientSecret
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = $PSScriptRoot

# Optional local settings (git- and docker-ignored); explicit parameters win.
$envFile = Join-Path $root '.env'
if (Test-Path -LiteralPath $envFile) {
    $dotenv = @{}
    foreach ($line in Get-Content -LiteralPath $envFile) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') { $dotenv[$Matches[1]] = $Matches[2].Trim('"', "'") }
    }
    if (-not $GitHubAppClientId -and $dotenv['GITHUB_OAUTH_CLIENT_ID']) { $GitHubAppClientId = $dotenv['GITHUB_OAUTH_CLIENT_ID'] }
    if (-not $GitHubAppClientSecret -and $dotenv['GITHUB_OAUTH_CLIENT_SECRET']) {
        $GitHubAppClientSecret = ConvertTo-SecureString $dotenv['GITHUB_OAUTH_CLIENT_SECRET'] -AsPlainText -Force
    }
    Write-Host "Loaded settings from $envFile"
}
$tags = @('SecurityControl=Ignore', 'app=dark-factory')

function Step([string]$text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Invoke-Az { $out = & az @args; if ($LASTEXITCODE -ne 0) { throw "az $($args -join ' ') failed" }; $out }
function AzJson { (Invoke-Az @args -o json) -join "`n" | ConvertFrom-Json }

function Get-ReusableEasyAuthSecret([string]$ClientId, [string]$TenantId) {
    $webName = "$Prefix-web"
    $web = Invoke-Az resource list -g $ResourceGroup -n $webName --resource-type Microsoft.App/containerApps --query '[].name' -o tsv
    if (-not $web) { return }

    $registration = AzJson containerapp auth show -g $ResourceGroup -n $webName `
        --query 'identityProviders.azureActiveDirectory.registration'
    if (-not $registration.clientId) { return }
    if ($registration.clientId -ne $ClientId) {
        throw "The Entra app registered on $webName does not match the deployment's app registration."
    }
    if (-not $registration.clientSecretSettingName) { return }
    if ($registration.clientSecretSettingName -ne 'microsoft-provider-authentication-secret') {
        throw "The sign-in secret setting on $webName does not match the deployment's secret setting."
    }

    $secret = AzJson containerapp secret list -g $ResourceGroup -n $webName --show-values `
        --query '[?name==`microsoft-provider-authentication-secret`]'
    if (-not $secret) { return }
    if ($secret.keyVaultUrl) { throw "The sign-in secret on $webName is a Key Vault reference; this script cannot reuse it as an inline secret." }
    if (-not $secret.value) { throw "Azure did not return the value of the existing sign-in secret on $webName." }

    $endpoints = AzJson cloud show --query endpoints
    $authority = $endpoints.activeDirectory.TrimEnd('/')
    $scope = "$($endpoints.resourceManager.TrimEnd('/'))/.default"
    $result = Invoke-RestMethod -Method Post -Uri "$authority/$TenantId/oauth2/v2.0/token" `
        -ContentType 'application/x-www-form-urlencoded' -Body @{
            client_id = $ClientId; client_secret = $secret.value; scope = $scope; grant_type = 'client_credentials'
        } -TimeoutSec 30 -MaximumRedirection 0 -SkipHttpErrorCheck -StatusCodeVariable status
    if ($status -eq 200 -and $result.access_token) { return $secret.value }
    if ($status -in 400, 401 -and ($result.error_codes -contains 7000215 -or $result.error_codes -contains 7000222)) {
        return
    }
    throw "Entra credential verification failed (HTTP $status); no sign-in credential was changed."
}

function Deploy-AppsOnly {
    Step 'Checking the existing Container Apps and registry'
    $appNames = @("$Prefix-web", "$Prefix-worker")
    $appImages = @{}
    foreach ($appName in $appNames) {
        $image = (Invoke-Az containerapp show -g $ResourceGroup -n $appName `
            --query 'properties.template.containers[0].image' -o tsv).Trim()
        if (-not $image -or $image -notmatch '^[^/]+\.azurecr\.io/') {
            throw "Could not determine the ACR image for '$appName'. Run the full deployment first."
        }
        $appImages[$appName] = $image
    }

    $loginServer = $appImages[$appNames[0]].Split('/')[0]
    if ($appImages[$appNames[1]].Split('/')[0] -ne $loginServer) {
        throw 'The web and worker apps use different registries; AppOnly requires one shared ACR.'
    }
    $registry = @(AzJson acr list -g $ResourceGroup | Where-Object { $_.loginServer -eq $loginServer } | Select-Object -First 1)
    if ($registry.Count -eq 0) { throw "Registry '$loginServer' was not found in resource group '$ResourceGroup'." }
    $acr = $registry[0].name

    if ($SkipBuild) {
        $webImage = "$loginServer/factory-web:latest"
        $workerImage = "$loginServer/factory-worker:latest"
    } else {
        Step 'Copying agent definitions into the build context'
        $seed = Join-Path $root 'seed/agents'
        New-Item -ItemType Directory -Force -Path $seed | Out-Null
        Get-ChildItem $seed -Filter '*.agent.md' | Remove-Item
        Copy-Item (Join-Path $root '../.github/agents/*.agent.md') $seed

        Step "Queuing web and worker image builds in $acr"
        $builds = @(
            @{ image = 'factory-web'; dockerfile = 'src/Factory.Web/Dockerfile' }
            @{ image = 'factory-worker'; dockerfile = 'src/Factory.Worker/Dockerfile' }
        )
        $runs = foreach ($build in $builds) {
            # With --no-wait, az reports the run ID only on stderr ("Queued a build with ID: <id>").
            $out = (& az acr build -r $acr -t "$($build.image):$ImageTag" -t "$($build.image):latest" `
                -f (Join-Path $root $build.dockerfile) $root --no-logs --no-wait 2>&1 | ForEach-Object { "$_" }) -join "`n"
            if ($LASTEXITCODE -ne 0) { throw "Queuing the $($build.image) build failed:`n$out" }
            $match = [regex]::Match($out, 'Queued a build with ID:\s*(\S+)')
            if (-not $match.Success) { throw "ACR did not return a run ID for $($build.image):`n$out" }
            $runId = $match.Groups[1].Value
            Write-Host "Queued $($build.image) as run $runId"
            @{ image = $build.image; id = $runId; complete = $false }
        }

        while (@($runs | Where-Object { -not $_.complete }).Count -gt 0) {
            Start-Sleep -Seconds 15
            foreach ($run in $runs | Where-Object { -not $_.complete }) {
                $status = (Invoke-Az acr task show-run -r $acr --run-id $run.id --query status -o tsv).Trim()
                if ($status -in 'Queued', 'Started', 'Running') { continue }
                if ($status -ne 'Succeeded') {
                    try { & az acr task logs -r $acr --run-id $run.id 2>&1 | Select-Object -Last 60 | Out-Host }
                    catch { Write-Warning "Could not retrieve logs for failed build $($run.id): $_" }
                    throw "Image build $($run.image) ($($run.id)) ended with status $status."
                }
                $run.complete = $true
                Write-Host "$($run.image): Succeeded"
            }
        }
        $webImage = "$loginServer/factory-web:$ImageTag"
        $workerImage = "$loginServer/factory-worker:$ImageTag"
    }

    Step 'Updating the web and worker apps without redeploying infrastructure'
    $updates = @(
        @{ name = $appNames[0]; image = $webImage }
        @{ name = $appNames[1]; image = $workerImage }
    )
    $revisionSuffix = "app$(Get-Date -Format 'yyyyMMddHHmmss')"
    foreach ($update in $updates) {
        Invoke-Az containerapp update -g $ResourceGroup -n $update.name --image $update.image `
            --revision-suffix $revisionSuffix --no-wait -o none | Out-Null
        Write-Host "Update submitted for $($update.name)"
    }

    Step 'Waiting for both new revisions to become ready'
    $deadline = [DateTimeOffset]::UtcNow.AddMinutes(10)
    while (@($updates | Where-Object { -not $_.ready }).Count -gt 0) {
        foreach ($update in $updates | Where-Object { -not $_.ready }) {
            $app = AzJson containerapp show -g $ResourceGroup -n $update.name `
                --query '{image:properties.template.containers[0].image,latest:properties.latestRevisionName,ready:properties.latestReadyRevisionName}'
            if ($app.image -ne $update.image -or -not $app.latest -or $app.latest -ne $app.ready) { continue }
            $revision = AzJson containerapp revision show -g $ResourceGroup -n $update.name --revision $app.latest `
                --query '{provisioning:properties.provisioningState,health:properties.healthState}'
            if ($revision.provisioning -eq 'Failed' -or $revision.health -eq 'Unhealthy') {
                throw "Revision '$($app.latest)' for $($update.name) failed (provisioning: $($revision.provisioning), health: $($revision.health))."
            }
            if ($revision.provisioning -eq 'Provisioned' -and $revision.health -eq 'Healthy') {
                $update.ready = $true
                Write-Host "$($update.name): revision $($app.latest) is healthy"
            }
        }
        if (@($updates | Where-Object { -not $_.ready }).Count -gt 0) {
            if ([DateTimeOffset]::UtcNow -ge $deadline) { throw 'Timed out waiting for the app-only deployment revisions to become healthy.' }
            Start-Sleep -Seconds 10
        }
    }

    $webUrl = (Invoke-Az containerapp show -g $ResourceGroup -n $appNames[0] `
        --query 'properties.configuration.ingress.fqdn' -o tsv).Trim()
    Step 'App-only deployment complete'
    Write-Host "Factory UI : https://$webUrl"
}

if ($AppOnly) {
    Step 'Checking Azure CLI login'
    $account = AzJson account show
    Write-Host "Subscription: $($account.name) ($($account.id))"
    Deploy-AppsOnly
    return
}

Step 'Checking Azure CLI login'
$account = AzJson account show
Write-Host "Subscription: $($account.name) ($($account.id))"
$me = (Invoke-Az ad signed-in-user show --query id -o tsv).Trim()
if ($RestrictToMe) { $AllowedObjectIds = (@($AllowedObjectIds -split ',' | Where-Object { $_ }) + $me) -join ',' }

Step 'Registering resource providers'
foreach ($ns in 'Microsoft.App', 'Microsoft.ContainerRegistry', 'Microsoft.DocumentDB', 'Microsoft.CognitiveServices',
    'Microsoft.OperationalInsights', 'Microsoft.Insights', 'Microsoft.KeyVault', 'Microsoft.Storage', 'Microsoft.ManagedIdentity') {
    $state = (Invoke-Az provider show --namespace $ns --query registrationState -o tsv).Trim()
    if ($state -ne 'Registered') { Write-Host "Registering $ns"; Invoke-Az provider register --namespace $ns --wait | Out-Null }
}

Step "Creating resource group $ResourceGroup"
Invoke-Az group create --name $ResourceGroup --location $Location --tags @tags -o none

Step "Resolving model versions in $FoundryLocation"
$available = AzJson cognitiveservices model list -l $FoundryLocation --query "[?kind=='OpenAI'].{name:model.name,version:model.version,skus:model.skus[].name}"
$modelParams = foreach ($m in $Models) {
    $candidates = @($available | Where-Object { $_.name -eq $m -and $_.skus -contains $ModelSku } | Sort-Object version -Descending)
    if ($candidates.Count -eq 0) { throw "Model '$m' with SKU $ModelSku is not available in $FoundryLocation." }
    Write-Host "$m -> $($candidates[0].version)"
    @{ name = $m; version = $candidates[0].version; capacity = $ModelCapacity; sku = $ModelSku }
}

Step 'Checking Cosmos DB free tier'
$quotaId = (Invoke-Az rest --method get --url "https://management.azure.com/subscriptions/$($account.id)?api-version=2022-12-01" --query subscriptionPolicies.quotaId -o tsv).Trim()
$ownCosmos = @(AzJson cosmosdb list -g $ResourceGroup --query "[?starts_with(name, '$Prefix-cosmos-')].{location:location,free:enableFreeTier}" |
    Where-Object { ($_.location -replace '\s') -eq ($CosmosLocation -replace '\s') })
if (@($ownCosmos).Count -gt 0) {
    $freeTier = [bool]$ownCosmos[0].free
} elseif ($CosmosServerless -or $quotaId -like 'Internal_*') {
    $freeTier = $false
} else {
    $otherFree = AzJson cosmosdb list --query '[?enableFreeTier].name'
    $freeTier = @($otherFree).Count -eq 0
}
Write-Host ($freeTier ? 'Using the free tier (1000 RU/s shared).' : 'Using serverless (free tier unavailable or already used in this subscription).')

if (-not $GitHubAppClientId) {
    # Keep GitHub Copilot sign-in enabled on redeploys that don't pass the client id again.
    try {
        $GitHubAppClientId = ((& az containerapp show -g $ResourceGroup -n "$Prefix-web" --only-show-errors `
            --query "properties.template.containers[0].env[?name=='GITHUB_OAUTH_CLIENT_ID'].value | [0]" -o tsv 2>$null) -join '').Trim()
    } catch { $GitHubAppClientId = '' }
}
Write-Host ($GitHubAppClientId ? "GitHub Copilot agents: enabled (GitHub App $GitHubAppClientId)." : 'GitHub Copilot agents: disabled (no -GitHubAppClientId).')

$authClientId = ''
$authSecret = ''
if (-not $NoAuth) {
    Step 'Configuring the Entra app registration for sign-in'
    $appName = "dark-factory-$ResourceGroup"
    $authClientId = (Invoke-Az ad app list --display-name $appName --query '[0].appId' -o tsv)
    if (-not $authClientId) {
        $authClientId = (Invoke-Az ad app create --display-name $appName --sign-in-audience AzureADMyOrg --enable-id-token-issuance true --query appId -o tsv).Trim()
        Write-Host "Created app registration $appName ($authClientId)"
    } else {
        $authClientId = $authClientId.Trim()
        Write-Host "Reusing app registration $appName ($authClientId)"
    }
    if (-not (Invoke-Az ad sp list --filter "appId eq '$authClientId'" --query '[0].id' -o tsv)) { Invoke-Az ad sp create --id $authClientId -o none }
    $authSecret = Get-ReusableEasyAuthSecret $authClientId $account.tenantId
    if ($authSecret) {
        Write-Host 'Verified the existing Entra sign-in credential; reusing it.'
    } else {
        Write-Host 'No valid Entra sign-in credential is configured; adding one without revoking existing credentials.'
        $authSecret = (Invoke-Az ad app credential reset --id $authClientId --append `
            --display-name 'container-apps-easy-auth' --years 1 --query password -o tsv).Trim()
    }
}

$paramFile = Join-Path ([IO.Path]::GetTempPath()) "darkfactory-$([guid]::NewGuid()).parameters.json"
function Deploy([bool]$apps, [string]$web = '', [string]$worker = '') {
    $p = @{
        '$schema' = 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#'
        contentVersion = '1.0.0.0'
        parameters = @{
            location = @{ value = $Location }; foundryLocation = @{ value = $FoundryLocation }; prefix = @{ value = $Prefix }
            cosmosLocation = @{ value = $CosmosLocation }
            models = @{ value = @($modelParams) }; cosmosFreeTier = @{ value = $freeTier }; deployApps = @{ value = $apps }
            webImage = @{ value = $web }; workerImage = @{ value = $worker }
            authClientId = @{ value = $authClientId }; authClientSecret = @{ value = $authSecret }
            allowedObjectIds = @{ value = $AllowedObjectIds }; deployerPrincipalId = @{ value = $me }
            githubOAuthClientId = @{ value = $GitHubAppClientId }
        }
    }
    $p | ConvertTo-Json -Depth 10 | Set-Content -Path $paramFile -Encoding utf8
    $name = "darkfactory-$(Get-Date -Format 'yyyyMMddHHmmss')"
    (AzJson deployment group create -g $ResourceGroup -n $name -f (Join-Path $root 'infra/main.bicep') -p "@$paramFile" --query properties.outputs)
}

try {
    Step 'Deploying infrastructure (Cosmos, Key Vault, queue, Foundry, App Insights, ACR, Container Apps environment)'
    $out = Deploy $false

    if (-not $NoAuth) {
        $appWeb = AzJson ad app show --id $authClientId --query web
        $redirectUris = @($appWeb.redirectUris | Where-Object { $_ })
        if ($redirectUris -cnotcontains $out.authRedirectUri.value -or $appWeb.implicitGrantSettings.enableIdTokenIssuance -ne $true) {
            $redirectUris = @($redirectUris + $out.authRedirectUri.value | Select-Object -Unique)
            Invoke-Az ad app update --id $authClientId --web-redirect-uris @redirectUris --enable-id-token-issuance true -o none
        }
    }

    if ($GitHubAppClientSecret) {
        Step 'Storing the GitHub App client secret in Key Vault'
        $secretFile = Join-Path ([IO.Path]::GetTempPath()) "darkfactory-$([guid]::NewGuid()).txt"
        try {
            [IO.File]::WriteAllText($secretFile, [Net.NetworkCredential]::new('', $GitHubAppClientSecret).Password)
            # The deployer's Key Vault role is new on a first deployment and can take a minute to apply.
            for ($i = 1; ; $i++) {
                try {
                    Invoke-Az keyvault secret set --vault-name $out.keyVaultName.value --name github-oauth-client-secret --file $secretFile -o none --only-show-errors
                    break
                } catch {
                    if ($i -ge 6) { throw 'Could not store the GitHub App client secret in Key Vault.' }
                    Start-Sleep -Seconds 20
                }
            }
        } finally {
            Remove-Item $secretFile -ErrorAction SilentlyContinue
        }
    }

    $acr = $out.acrName.value
    $webImage = "$($out.acrLoginServer.value)/factory-web:$ImageTag"
    $workerImage = "$($out.acrLoginServer.value)/factory-worker:$ImageTag"
    if ($SkipBuild) {
        $webImage = "$($out.acrLoginServer.value)/factory-web:latest"
        $workerImage = "$($out.acrLoginServer.value)/factory-worker:latest"
    } else {
        Step 'Copying agent definitions into the build context'
        $seed = Join-Path $root 'seed/agents'
        New-Item -ItemType Directory -Force -Path $seed | Out-Null
        Get-ChildItem $seed -Filter '*.agent.md' | Remove-Item
        Copy-Item (Join-Path $root '../.github/agents/*.agent.md') $seed

        Step "Building images in $acr"
        # Builds run in parallel without log streaming: streaming crashes the Windows az client on non-ASCII build output.
        $runs = @(
            @{ image = 'factory-web'; dockerfile = 'src/Factory.Web/Dockerfile' }
            @{ image = 'factory-worker'; dockerfile = 'src/Factory.Worker/Dockerfile' }
        ) | ForEach-Object {
            $run = AzJson acr build -r $acr -t "$($_.image):$ImageTag" -t "$($_.image):latest" -f (Join-Path $root $_.dockerfile) $root --no-logs
            Write-Host "Queued $($_.image) as run $($run.runId)"
            @{ image = $_.image; id = $run.runId }
        }
        foreach ($r in $runs) {
            do {
                Start-Sleep -Seconds 15
                $status = (Invoke-Az acr task show-run -r $acr --run-id $r.id --query status -o tsv).Trim()
            } while ($status -in 'Queued', 'Started', 'Running')
            Write-Host "$($r.image): $status"
            if ($status -ne 'Succeeded') {
                try { & az acr task logs -r $acr --run-id $r.id 2>&1 | Select-Object -Last 60 | Out-Host } catch { }
                throw "Image build $($r.image) ($($r.id)) ended with status $status."
            }
        }
    }

    Step 'Deploying container apps (web, worker, playwright MCP)'
    $out = Deploy $true $webImage $workerImage
} finally {
    Remove-Item $paramFile -ErrorAction SilentlyContinue
}

Step 'Tagging resources Azure created implicitly (e.g. the App Insights smart detector alert)'
$untagged = AzJson resource list -g $ResourceGroup --query "[?tags.SecurityControl!='Ignore'].id"
foreach ($id in @($untagged)) {
    Write-Host "Tagging $id"
    Invoke-Az resource tag --ids $id --tags SecurityControl=Ignore -i -o none
}

Step 'Done'
Write-Host "Factory UI      : $($out.webUrl.value)"
Write-Host "GitHub webhook  : $($out.webhookUrl.value)  (content type application/json, event: Issues)"
Write-Host "GitHub App callback URL (Copilot sign-in): $($out.webUrl.value)/auth/github/callback"
Write-Host "App Insights    : $($out.appInsightsName.value)  (Agents view: Application Insights > Investigate > Agents)"
Write-Host "Foundry project : $($out.foundryAccount.value)/$($out.foundryProject.value)"
Write-Host "`nNext: open the UI, go to Repositories, add a repository with a fine-grained GitHub PAT, and copy its webhook secret into GitHub."

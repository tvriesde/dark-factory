// Dark Factory: everything runs in one resource group, scales to zero and uses managed identity only.
targetScope = 'resourceGroup'

@description('Default region for resources other than Foundry.')
param location string = resourceGroup().location

@description('Region for the Cosmos DB account and its data.')
param cosmosLocation string = location

@description('Region for the Foundry (AI Services) account and model deployments.')
param foundryLocation string = 'switzerlandnorth'

@description('Short prefix for resource names.')
@maxLength(8)
param prefix string = 'df'

@description('Model deployments: name, version, capacity (thousands of tokens per minute), sku. The first one is the default model.')
param models array = [
  { name: 'gpt-6.2-sol', version: '2026-11-17', capacity: 50, sku: 'GlobalStandard' }
  { name: 'gpt-6.1-terra', version: '2026-10-26', capacity: 50, sku: 'GlobalStandard' }
]

@description('Use the Cosmos DB free tier (one per subscription). Otherwise serverless is used.')
param cosmosFreeTier bool = true

@description('Deploy the container apps. The first deployment sets this to false so images can be built in ACR first.')
param deployApps bool = true

param webImage string = ''
param workerImage string = ''
param playwrightImage string = 'mcr.microsoft.com/playwright/mcp:latest'

@description('Entra app registration (client id) used by Easy Auth on the web app. Empty disables sign-in.')
param authClientId string = ''
@secure()
param authClientSecret string = ''

@description('Optional comma-separated Entra object ids allowed to use the factory. Empty means anyone in the tenant.')
param allowedObjectIds string = ''

@description('Object id of the deploying user; gets Cosmos data and Key Vault secrets access for troubleshooting.')
param deployerPrincipalId string = ''

param githubMcpUrl string = 'https://api.githubcopilot.com/mcp/'

@description('Record prompts and completions in traces (visible in Application Insights).')
param traceSensitiveData bool = true

@description('Client id of the GitHub App users authorize to run GitHub Copilot agents. Its client secret is stored in Key Vault as github-oauth-client-secret. Empty disables Copilot agents.')
param githubOAuthClientId string = ''

param tags object = {
  SecurityControl: 'Ignore'
  app: 'dark-factory'
}

var suffix = uniqueString(resourceGroup().id)
var cosmosSuffix = toLower(cosmosLocation) == toLower(location) ? suffix : uniqueString(resourceGroup().id, toLower(cosmosLocation))
var names = {
  identity: '${prefix}-id-${suffix}'
  logs: '${prefix}-logs-${suffix}'
  insights: '${prefix}-appi-${suffix}'
  acr: '${prefix}acr${suffix}'
  cosmos: '${prefix}-cosmos-${cosmosSuffix}'
  keyVault: '${prefix}-kv-${suffix}'
  storage: '${prefix}st${suffix}'
  foundry: '${prefix}-foundry-${suffix}'
  project: 'factory'
  env: '${prefix}-env-${suffix}'
  web: '${prefix}-web'
  worker: '${prefix}-worker'
  playwright: '${prefix}-playwright'
}

var roles = {
  acrPull: '7f951dda-4ed3-4680-a7ca-43fe172d538d'
  keyVaultSecretsOfficer: 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'
  queueDataContributor: '974c5e8b-45b9-4653-ba55-5f855dd0fb88'
  openAiUser: '5e0bd9bd-7b93-4f28-af87-19fc36ad61bd'
  cosmosDataContributor: '00000000-0000-0000-0000-000000000002'
}

// ---------- Identity, observability, registry ----------

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: names.identity
  location: location
  tags: tags
}

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: names.logs
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    workspaceCapping: { dailyQuotaGb: 1 }
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: names.insights
  location: location
  tags: tags
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logs.id
  }
}

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: names.acr
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false }
}

resource acrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, identity.id, roles.acrPull)
  scope: acr
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.acrPull)
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// ---------- Cosmos DB: agents, pipeline, repositories, sessions, events ----------

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2024-11-15' = {
  name: names.cosmos
  location: cosmosLocation
  tags: tags
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    enableFreeTier: cosmosFreeTier
    disableLocalAuth: true
    consistencyPolicy: { defaultConsistencyLevel: 'Session' }
    locations: [{ locationName: cosmosLocation, failoverPriority: 0, isZoneRedundant: false }]
    capabilities: cosmosFreeTier ? [] : [{ name: 'EnableServerless' }]
  }
}

resource cosmosDb 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-11-15' = {
  parent: cosmos
  name: 'factory'
  properties: {
    resource: { id: 'factory' }
    // The free tier covers 1000 RU/s shared across all containers.
    options: cosmosFreeTier ? { throughput: 1000 } : {}
  }
}

var containers = [
  { name: 'agents', pk: '/id' }
  { name: 'pipelines', pk: '/id' }
  { name: 'repositories', pk: '/id' }
  { name: 'sessions', pk: '/id' }
  { name: 'events', pk: '/sessionId' }
  { name: 'artifacts', pk: '/sessionId' }
  { name: 'checkpoints', pk: '/sessionId' }
]

resource cosmosContainers 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-11-15' = [
  for c in containers: {
    parent: cosmosDb
    name: c.name
    properties: {
      resource: {
        id: c.name
        partitionKey: { paths: [c.pk], kind: 'Hash' }
      }
    }
  }
]

resource cosmosData 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-11-15' = {
  parent: cosmos
  name: guid(cosmos.id, identity.id, roles.cosmosDataContributor)
  properties: {
    principalId: identity.properties.principalId
    roleDefinitionId: '${cosmos.id}/sqlRoleDefinitions/${roles.cosmosDataContributor}'
    scope: cosmos.id
  }
}

resource cosmosDeployer 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-11-15' = if (!empty(deployerPrincipalId)) {
  parent: cosmos
  name: guid(cosmos.id, deployerPrincipalId, roles.cosmosDataContributor)
  properties: {
    principalId: deployerPrincipalId
    roleDefinitionId: '${cosmos.id}/sqlRoleDefinitions/${roles.cosmosDataContributor}'
    scope: cosmos.id
  }
}

// ---------- Key Vault: GitHub PATs and webhook secrets ----------

resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: names.keyVault
  location: location
  tags: tags
  properties: {
    tenantId: tenant().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    softDeleteRetentionInDays: 7
  }
}

resource kvIdentity 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(keyVault.id, identity.id, roles.keyVaultSecretsOfficer)
  scope: keyVault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.keyVaultSecretsOfficer)
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource kvDeployer 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(deployerPrincipalId)) {
  name: guid(keyVault.id, deployerPrincipalId, roles.keyVaultSecretsOfficer)
  scope: keyVault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.keyVaultSecretsOfficer)
    principalId: deployerPrincipalId
  }
}

// ---------- Storage queue: work items for the worker (KEDA scales on it) ----------

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: names.storage
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
  }
}

resource queueService 'Microsoft.Storage/storageAccounts/queueServices@2023-05-01' = {
  parent: storage
  name: 'default'
}

resource runsQueue 'Microsoft.Storage/storageAccounts/queueServices/queues@2023-05-01' = {
  parent: queueService
  name: 'runs'
}

resource queueRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, identity.id, roles.queueDataContributor)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.queueDataContributor)
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// ---------- Foundry: AI Services account, project, model deployments, tracing connection ----------

resource foundry 'Microsoft.CognitiveServices/accounts@2025-06-01' = {
  name: names.foundry
  location: foundryLocation
  tags: tags
  kind: 'AIServices'
  sku: { name: 'S0' }
  identity: { type: 'SystemAssigned' }
  properties: {
    customSubDomainName: names.foundry
    allowProjectManagement: true
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
  }
}

resource project 'Microsoft.CognitiveServices/accounts/projects@2025-06-01' = {
  parent: foundry
  name: names.project
  location: foundryLocation
  tags: tags
  identity: { type: 'SystemAssigned' }
  properties: {
    displayName: 'Dark Factory'
    description: 'Agents of the Dark Factory software factory.'
  }
}

@batchSize(1)
resource deployments 'Microsoft.CognitiveServices/accounts/deployments@2025-06-01' = [
  for m in models: {
    parent: foundry
    name: m.name
    dependsOn: [project]
    sku: { name: m.sku, capacity: m.capacity }
    properties: {
      model: { format: 'OpenAI', name: m.name, version: m.version }
      versionUpgradeOption: 'OnceNewDefaultVersionAvailable'
    }
  }
]

// Links the project to Application Insights so agent traces also show up under Tracing in the Foundry portal.
resource insightsConnection 'Microsoft.CognitiveServices/accounts/projects/connections@2025-06-01' = {
  parent: project
  name: 'appinsights'
  dependsOn: [deployments]
  properties: {
    category: 'AppInsights'
    target: insights.id
    authType: 'ApiKey'
    isSharedToAll: true
    credentials: { key: insights.properties.ConnectionString }
    metadata: { ApiType: 'Azure', ResourceId: insights.id }
  }
}

resource openAiRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(foundry.id, identity.id, roles.openAiUser)
  scope: foundry
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.openAiUser)
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// ---------- Container Apps ----------

resource env 'Microsoft.App/managedEnvironments@2025-01-01' = {
  name: names.env
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
  }
}

var webFqdn = '${names.web}.${env.properties.defaultDomain}'
var playwrightMcpUrl = 'https://${names.playwright}.internal.${env.properties.defaultDomain}/mcp'
var authEnabled = !empty(authClientId)

var commonEnv = [
  { name: 'AZURE_CLIENT_ID', value: identity.properties.clientId }
  { name: 'COSMOS_ENDPOINT', value: cosmos.properties.documentEndpoint }
  { name: 'COSMOS_DATABASE', value: 'factory' }
  { name: 'QUEUE_SERVICE_URI', value: storage.properties.primaryEndpoints.queue }
  { name: 'QUEUE_NAME', value: runsQueue.name }
  { name: 'KEYVAULT_URI', value: keyVault.properties.vaultUri }
  { name: 'FOUNDRY_ENDPOINT', value: 'https://${names.foundry}.openai.azure.com/' }
  { name: 'FOUNDRY_DEPLOYMENTS', value: join(map(models, m => m.name), ',') }
  { name: 'GITHUB_MCP_URL', value: githubMcpUrl }
  { name: 'WEB_BASE_URL', value: 'https://${webFqdn}' }
  { name: 'APPINSIGHTS_RESOURCE_ID', value: insights.id }
  { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', secretRef: 'appinsights-connection-string' }
  { name: 'TRACE_SENSITIVE_DATA', value: string(traceSensitiveData) }
  { name: 'GITHUB_OAUTH_CLIENT_ID', value: githubOAuthClientId }
]

var registries = [{ server: acr.properties.loginServer, identity: identity.id }]
var identityBlock = { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
var insightsSecret = { name: 'appinsights-connection-string', value: insights.properties.ConnectionString }

resource web 'Microsoft.App/containerApps@2025-01-01' = if (deployApps) {
  name: names.web
  location: location
  tags: tags
  identity: identityBlock
  dependsOn: [acrPull, cosmosData, kvIdentity, queueRole]
  properties: {
    environmentId: env.id
    workloadProfileName: 'Consumption'
    configuration: {
      ingress: { external: true, targetPort: 8080, transport: 'auto', allowInsecure: false }
      registries: registries
      secrets: concat(
        [insightsSecret],
        authEnabled ? [{ name: 'microsoft-provider-authentication-secret', value: authClientSecret }] : []
      )
    }
    template: {
      containers: [
        {
          name: 'web'
          image: webImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: concat(commonEnv, [
            { name: 'AUTH_REQUIRED', value: string(authEnabled) }
            { name: 'AUTH_ALLOWED_OBJECT_IDS', value: allowedObjectIds }
          ])
          probes: [
            { type: 'Liveness', httpGet: { path: '/healthz', port: 8080 }, periodSeconds: 30 }
          ]
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 1
        rules: [{ name: 'http', http: { metadata: { concurrentRequests: '50' } } }]
      }
    }
  }
}

resource webAuth 'Microsoft.App/containerApps/authConfigs@2025-01-01' = if (deployApps && authEnabled) {
  parent: web
  name: 'current'
  properties: {
    platform: { enabled: true }
    // The app redirects unauthenticated HTML requests itself; webhooks and previews must stay reachable anonymously.
    globalValidation: { unauthenticatedClientAction: 'AllowAnonymous' }
    identityProviders: {
      azureActiveDirectory: {
        enabled: true
        registration: {
          clientId: authClientId
          clientSecretSettingName: 'microsoft-provider-authentication-secret'
          openIdIssuer: '${environment().authentication.loginEndpoint}${tenant().tenantId}/v2.0'
        }
      }
    }
  }
}

resource worker 'Microsoft.App/containerApps@2025-01-01' = if (deployApps) {
  name: names.worker
  location: location
  tags: tags
  identity: identityBlock
  dependsOn: [acrPull, cosmosData, kvIdentity, queueRole, openAiRole, deployments]
  properties: {
    environmentId: env.id
    workloadProfileName: 'Consumption'
    configuration: {
      registries: registries
      secrets: [insightsSecret]
    }
    template: {
      containers: [
        {
          name: 'worker'
          image: workerImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: concat(commonEnv, [
            { name: 'PLAYWRIGHT_MCP_URL', value: playwrightMcpUrl }
            { name: 'WORKER_CONCURRENCY', value: '3' }
            { name: 'MAX_ITERATIONS', value: '40' }
          ])
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 2
        // In-flight messages stay counted (their visibility is renewed), so the worker is not scaled in mid-run.
        rules: [
          {
            name: 'runs-queue'
            custom: {
              type: 'azure-queue'
              identity: identity.id
              metadata: {
                accountName: storage.name
                queueName: runsQueue.name
                queueLength: '3'
              }
            }
          }
        ]
      }
    }
  }
}

resource playwright 'Microsoft.App/containerApps@2025-01-01' = if (deployApps) {
  name: names.playwright
  location: location
  tags: tags
  properties: {
    environmentId: env.id
    workloadProfileName: 'Consumption'
    configuration: {
      ingress: { external: false, targetPort: 8931, transport: 'http', allowInsecure: false }
    }
    template: {
      containers: [
        {
          name: 'playwright'
          image: playwrightImage
          args: ['--port', '8931', '--host', '0.0.0.0', '--allowed-hosts', '*', '--isolated']
          resources: { cpu: json('1'), memory: '2Gi' }
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 1
        rules: [{ name: 'http', http: { metadata: { concurrentRequests: '10' } } }]
      }
    }
  }
}

output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output webUrl string = 'https://${webFqdn}'
output webhookUrl string = 'https://${webFqdn}/api/webhooks/github'
output authRedirectUri string = 'https://${webFqdn}/.auth/login/aad/callback'
output cosmosAccount string = cosmos.name
output foundryAccount string = foundry.name
output foundryProject string = project.name
output appInsightsName string = insights.name
output keyVaultName string = keyVault.name

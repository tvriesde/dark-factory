using './main.bicep'

// Previous prefix: df
// Previous globally unique names (old resource-group suffix: hcdok6ux3mgbe):
//   ACR:      dfacrhcdok6ux3mgbe        -> df2acr<new-suffix>
//   Storage:  dfsthcdok6ux3mgbe         -> df2st<new-suffix>
//   Key Vault: df-kv-hcdok6ux3mgbe     -> df2-kv-<new-suffix>
//   Cosmos DB: df-cosmos-hcdok6ux3mgbe -> df2-cosmos-<new-suffix>
//   Foundry:   df-foundry-hcdok6ux3mgbe -> df2-foundry-<new-suffix>
// Bicep derives the new suffix from the target resource group ID, including its subscription.
param prefix = 'df2'

// Failed Switzerland North account: df2-cosmos-wcfw4umgw7tnc.
// The regional override gives Cosmos DB a separate name without renaming other resources.
param cosmosLocation = 'germanywestcentral'

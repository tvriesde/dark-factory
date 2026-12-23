# Build context: the factory/ folder (deploy.ps1 copies .github/agents into seed/agents first).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/Factory.Core/Factory.Core.csproj src/Factory.Core/
COPY src/Factory.Worker/Factory.Worker.csproj src/Factory.Worker/
RUN dotnet restore src/Factory.Worker/Factory.Worker.csproj
COPY src/Factory.Core/ src/Factory.Core/
COPY src/Factory.Worker/ src/Factory.Worker/
COPY seed/ seed/
RUN dotnet publish src/Factory.Worker/Factory.Worker.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/runtime:10.0
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
ENTRYPOINT ["dotnet", "Factory.Worker.dll"]

# Build context: the factory/ folder (deploy.ps1 copies .github/agents into seed/agents first).
FROM node:22-alpine AS ui
WORKDIR /ui
COPY src/Factory.Web/ClientApp/package.json src/Factory.Web/ClientApp/package-lock.json ./
# The lockfile may point at a private mirror; resolve the same tarballs from the public registry.
RUN sed -i -E 's#https://[^"]+/_packaging/[^"]+/npm/registry/#https://registry.npmjs.org/#g' package-lock.json \
    && npm ci --no-audit --no-fund
COPY src/Factory.Web/ClientApp/ ./
RUN npm run build -- --outDir /ui/dist

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/Factory.Core/Factory.Core.csproj src/Factory.Core/
COPY src/Factory.Web/Factory.Web.csproj src/Factory.Web/
RUN dotnet restore src/Factory.Web/Factory.Web.csproj
COPY src/Factory.Core/ src/Factory.Core/
COPY src/Factory.Web/ src/Factory.Web/
COPY seed/ seed/
RUN dotnet publish src/Factory.Web/Factory.Web.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
COPY --from=build /app .
COPY --from=ui /ui/dist ./wwwroot
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Factory.Web.dll"]

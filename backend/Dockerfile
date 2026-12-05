FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY src/Chaveler.Domain/Chaveler.Domain.csproj src/Chaveler.Domain/
COPY src/Chaveler.Application/Chaveler.Application.csproj src/Chaveler.Application/
COPY src/Chaveler.Infrastructure/Chaveler.Infrastructure.csproj src/Chaveler.Infrastructure/
COPY src/Chaveler.Api/Chaveler.Api.csproj src/Chaveler.Api/
RUN dotnet restore src/Chaveler.Api/Chaveler.Api.csproj

COPY src/ src/
RUN dotnet publish src/Chaveler.Api/Chaveler.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec dotnet Chaveler.Api.dll --urls http://0.0.0.0:${PORT:-8080}"]

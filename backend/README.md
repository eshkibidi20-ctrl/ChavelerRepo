# Chaveler API

ASP.NET Core 8 Web API using Clean Architecture, MediatR CQRS, FluentValidation, and EF Core.

## Run locally

From `backend`:

```powershell
dotnet build
dotnet run --project src\Chaveler.Api
```

In Development, the API listens on `http://localhost:5050` and `https://localhost:7142`, connects to PostgreSQL at `localhost:5432` using the `chaveler` database, and seeds packages, bookings, visa inquiries, admin users, visa countries, and workspace settings. Seeding is idempotent per table, so partially populated databases still receive missing fixture sets. Swagger is available at `/swagger`.

Database startup applies pending EF Core migrations and then seeds the database. The PostgreSQL schema migration is included in `Chaveler.Infrastructure/Migrations`.

The development connection string assumes the PostgreSQL role `postgres`. If your local role or password differs, set `ConnectionStrings__DefaultConnection` to your PostgreSQL connection string before starting the API. For example, in PowerShell:

```powershell
$env:ConnectionStrings__DefaultConnection = "Host=localhost;Port=5432;Database=chaveler;Username=postgres;Password=YOUR_LOCAL_PASSWORD"
dotnet run --project src\Chaveler.Api
```

Use a secret store/environment variable for passwords; do not commit credentials. The EF provider is Npgsql and the PostgreSQL connection string is configurable for deployment.

The Vite frontend is in `..\frontend`; its `.env.development` points to the local API. From the repository root, start it with:

```powershell
npm --prefix frontend run dev
```

## Authentication setup

The API supports email/password registration with a six-digit email confirmation code, Google Identity sign-in, and 30-minute JWT bearer tokens. Passwords and confirmation codes are stored using ASP.NET Core Identity's password hasher. Confirmation codes expire after 10 minutes and allow at most five guesses. Forgot-password requests return a generic response and send a single-use password reset link that expires after one hour.

Configure these values with environment variables or a secret manager:

- `Auth__JwtSigningKey`: production signing key, at least 32 bytes. Development generates a temporary key if it is omitted, so development tokens expire when the API restarts.
- `Email__Smtp__Host`, `Email__Smtp__Port`, `Email__Smtp__Username`, `Email__Smtp__Password`, `Email__FromAddress`: SMTP delivery for confirmation codes. Gmail requires an app password (with 2-Step Verification); do not use or commit your regular Gmail password.
- `Google__ClientId`: Google OAuth web client ID used by the API to validate Google ID tokens.
- `Frontend__BaseUrl`: public frontend origin used to build password reset links. Use `https://` in production.
- Persist and share ASP.NET Core Data Protection keys across API instances so reset tokens remain valid when deployments restart or scale out.
- `Auth__BootstrapAdmin__Email`, `Auth__BootstrapAdmin__Name`, and `Auth__BootstrapAdmin__Password`: optional first administrator account. Public registration can only create Customer accounts. If the email is set without a password, startup logs a warning and skips provisioning until the password is configured.
- `ConnectionStrings__DefaultConnection`: PostgreSQL connection string, as above.

Set the same Google client ID in `frontend/.env.development` as `VITE_GOOGLE_CLIENT_ID` and add `http://localhost:5173` as an authorized JavaScript origin in Google Cloud Console. Restart Vite after changing the env file. The development `Frontend:BaseUrl` is set to `http://localhost:5173`.

Admin routes require a JWT with Administrator, Staff, or Viewer role; user and role management is Administrator-only. Authentication endpoints have a tighter per-IP rate limit, all routes have a global per-IP limit, and public booking/visa submissions are additionally throttled. The browser keeps the short-lived access token in session storage. Configure trusted forwarded headers and HTTPS at the hosting proxy before deployment.

For local development, store bootstrap credentials outside the repository with `dotnet user-secrets`. After setting the email and name, set `Auth:BootstrapAdmin:Password` to a unique strong password and restart the API; the account is created on startup.

## API notes

- Public catalog and checkout routes are under `/api/packages`, `/api/bookings`, `/api/visa-inquiries`, and `/api/visa-countries`. Authenticated customers can load their bookings from `/api/bookings/me` and update their profile through `/api/auth/me`.
- Admin operations are under `/api/admin`, including persisted workspace settings at `/api/admin/settings`.
- JSON uses camelCase; dates use `yyyy-MM-dd`; status DTOs expose frontend display strings such as `Pending Payment` and `In Progress`.
- Admin routes use role-based authorization; seed a bootstrap administrator before managing the workspace.
- The frontend uses the API directly; offline mock-data fallbacks are disabled.

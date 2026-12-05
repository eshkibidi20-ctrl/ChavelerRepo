using Chaveler.Api;
using Chaveler.Api.Auth;
using Chaveler.Api.Payments;
using Chaveler.Api.Services;
using Chaveler.Application;
using Chaveler.Domain;
using Chaveler.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Security.Claims;
using System.IdentityModel.Tokens.Jwt;
using System.Text;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

var signingKey = builder.Configuration["Auth:JwtSigningKey"];
if (string.IsNullOrWhiteSpace(signingKey))
{
    if (!builder.Environment.IsDevelopment())
        throw new InvalidOperationException("Set Auth:JwtSigningKey to a strong secret of at least 32 characters.");
    signingKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(64));
    builder.Configuration["Auth:JwtSigningKey"] = signingKey;
}
if (Encoding.UTF8.GetByteCount(signingKey) < 32)
    throw new InvalidOperationException("Auth:JwtSigningKey must contain at least 32 bytes.");

builder.Configuration["Auth:Issuer"] ??= "Chaveler.Api";
builder.Configuration["Auth:Audience"] ??= "Chaveler.Frontend";

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services
    .AddIdentityCore<ApplicationUser>(options =>
    {
        options.User.RequireUniqueEmail = true;
        options.SignIn.RequireConfirmedEmail = true;
        options.Password.RequiredLength = 12;
        options.Password.RequiredUniqueChars = 4;
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = true;
        options.Lockout.AllowedForNewUsers = true;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddSignInManager()
    .AddDefaultTokenProviders();
builder.Services.Configure<PasswordHasherOptions>(options => options.IterationCount = 310_000);
builder.Services.Configure<DataProtectionTokenProviderOptions>(options =>
    options.TokenLifespan = TimeSpan.FromHours(1));
builder.Services.Configure<FormOptions>(options =>
    options.MultipartBodyLengthLimit = 10 * 1024 * 1024 + 128 * 1024);
builder.Services.AddHttpClient<BrevoConfirmationEmailSender>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddScoped<SmtpConfirmationEmailSender>();
builder.Services.AddScoped<IConfirmationEmailSender, CompositeConfirmationEmailSender>();
builder.Services.AddHttpContextAccessor();
var storagePaths = new StoragePaths(builder.Environment, builder.Configuration);
builder.Services.AddSingleton(storagePaths);
if (storagePaths.DataProtectionKeysDirectory is not null)
{
    builder.Services.AddDataProtection()
        .PersistKeysToFileSystem(new DirectoryInfo(storagePaths.DataProtectionKeysDirectory));
}
builder.Services.AddSingleton<IUploadedImageCleanup, LocalUploadedImageCleanup>();
builder.Services.AddScoped<JwtTokenIssuer>();
builder.Services.Configure<HitPayOptions>(builder.Configuration.GetSection(HitPayOptions.SectionName));
builder.Services.AddHttpClient<HitPayClient>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor
        | ForwardedHeaders.XForwardedProto
        | ForwardedHeaders.XForwardedHost;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});
builder.Services.AddHealthChecks().AddCheck<DatabaseHealthCheck>("database");
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Auth:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Auth:Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            ValidateLifetime = true,
            RequireExpirationTime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = JwtRegisteredClaimNames.Name,
            RoleClaimType = ClaimTypes.Role
        };
    });
builder.Services.AddAuthorization(options =>
    options.AddPolicy("AdminWorkspace", policy => policy.RequireAuthenticatedUser()
        .RequireRole("Administrator", "Staff", "Viewer")));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 240,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
    options.AddPolicy("auth", context => CreateIpLimiter(context, 12));
    options.AddPolicy("sensitive", context => CreateIpLimiter(context, 15));
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/problem+json";
        await context.HttpContext.Response.WriteAsJsonAsync(new Microsoft.AspNetCore.Mvc.ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Too many requests",
            Detail = "Wait before retrying this request.",
            Instance = context.HttpContext.Request.Path
        }, cancellationToken);
    };
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();
var corsOrigins = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
foreach (var origin in builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
{
    var trimmed = origin.Trim().TrimEnd('/');
    if (!string.IsNullOrEmpty(trimmed)) corsOrigins.Add(trimmed);
}
var corsString = builder.Configuration["Cors:AllowedOrigins"];
if (!string.IsNullOrWhiteSpace(corsString))
{
    foreach (var origin in corsString.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        corsOrigins.Add(origin.TrimEnd('/'));
}
var frontendBaseUrl = builder.Configuration["Frontend:BaseUrl"]?.Trim().TrimEnd('/');
if (!string.IsNullOrEmpty(frontendBaseUrl))
    corsOrigins.Add(frontendBaseUrl);
if (builder.Environment.IsDevelopment())
    corsOrigins.Add("http://localhost:5173");
var allowVercelPreviews = builder.Configuration.GetValue<bool>("Cors:AllowVercelPreviews");

builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
{
    policy.SetIsOriginAllowed(origin =>
    {
        if (string.IsNullOrWhiteSpace(origin)) return false;
        var normalized = origin.TrimEnd('/');
        if (corsOrigins.Contains(normalized)) return true;
        if (allowVercelPreviews &&
            Uri.TryCreate(normalized, UriKind.Absolute, out var uri) &&
            uri.Scheme == Uri.UriSchemeHttps &&
            uri.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase))
            return true;
        return false;
    }).AllowAnyHeader().AllowAnyMethod();
}));
builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    options.JsonSerializerOptions.Converters.Add(new DateOnlyJsonConverter());
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Chaveler API",
        Version = "v1",
        Description = "Storefront booking, travel package, visa inquiry, and admin workspace API."
    });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the JWT access token returned by /api/auth/login or /api/auth/google."
    });
    options.OperationFilter<AuthorizeOperationFilter>();

    var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    if (File.Exists(xmlPath))
        options.IncludeXmlComments(xmlPath, includeControllerXmlComments: true);
});

var app = builder.Build();

app.Environment.WebRootPath = storagePaths.WebRootPath;

app.UseExceptionHandler();
app.UseForwardedHeaders();
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    await next();
});
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(storagePaths.WebRootPath)
});
app.UseRouting();
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
var migrateOnStartup = app.Environment.IsDevelopment()
    || builder.Configuration.GetValue<bool>("Database:MigrateOnStartup");
var seedOnStartup = app.Environment.IsDevelopment()
    || builder.Configuration.GetValue<bool>("Database:SeedOnStartup");
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
if (migrateOnStartup || seedOnStartup)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    if (migrateOnStartup)
        await db.Database.MigrateAsync();
    if (seedOnStartup)
        await DatabaseSeeder.SeedAsync(db);
}
await IdentitySeeder.SeedAsync(app.Services, builder.Configuration);

app.MapHealthChecks("/health").AllowAnonymous().DisableRateLimiting();
app.MapControllers();
app.Run();

static RateLimitPartition<string> CreateIpLimiter(HttpContext context, int permitLimit) =>
    RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permitLimit,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        });

public partial class Program { }

internal sealed class DatabaseHealthCheck(ApplicationDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await db.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy()
                : HealthCheckResult.Unhealthy("Cannot connect to PostgreSQL.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Database health check failed.", ex);
        }
    }
}

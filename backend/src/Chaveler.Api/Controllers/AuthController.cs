using System.Security.Claims;
using System.Security.Cryptography;
using Chaveler.Api.Auth;
using Chaveler.Domain;
using Chaveler.Infrastructure;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Chaveler.Api.Controllers;

/// <summary>Register, confirm, and authenticate Chaveler customer accounts.</summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
[EnableRateLimiting("auth")]
public sealed class AuthController(
    UserManager<ApplicationUser> users,
    IPasswordHasher<ApplicationUser> passwordHasher,
    SignInManager<ApplicationUser> signInManager,
    IConfirmationEmailSender emailSender,
    JwtTokenIssuer tokenIssuer,
    IConfiguration configuration,
    ILogger<AuthController> logger) : ControllerBase
{
    private static readonly TimeSpan ConfirmationLifetime = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan ResendInterval = TimeSpan.FromSeconds(60);
    private const int MaxConfirmationAttempts = 5;
    private const string PasswordResetRequestedMessage =
        "If an account exists for this email, password reset instructions will be sent.";

    /// <summary>Create an account and send a six-digit email confirmation code.</summary>
    [HttpPost("register")]
    [RequestSizeLimit(16_384)]
    [ProducesResponseType(typeof(AuthMessage), StatusCodes.Status202Accepted)]
    public async Task<IActionResult> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        logger.LogInformation("Registration request received.");
        if (!emailSender.IsConfigured)
        {
            logger.LogWarning("Registration cannot continue because SMTP is not configured.");
            return EmailNotConfigured();
        }

        var email = request.Email.Trim();
        if (await users.FindByEmailAsync(email) is not null)
        {
            logger.LogInformation("Registration skipped because the email address already has an account.");
            return Accepted(new AuthMessage("If this address can be registered, a confirmation code will be sent."));
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            DisplayName = request.Name.Trim(),
            EmailConfirmed = false
        };
        var created = await users.CreateAsync(user, request.Password);
        if (!created.Succeeded)
        {
            var errors = created.Errors
                .Where(error => error.Code is not "DuplicateEmail" and not "DuplicateUserName")
                .Select(error => error.Description)
                .ToArray();
            if (errors.Length == 0)
                return Accepted(new AuthMessage("If this address can be registered, a confirmation code will be sent."));
            return BadRequest(new ValidationProblemDetails(
                new Dictionary<string, string[]> { ["password"] = errors }));
        }

        await SetConfirmationCodeAsync(user, cancellationToken);
        return Accepted(new AuthMessage("If this address can be registered, a confirmation code will be sent."));
    }

    /// <summary>Confirm an email address using its unexpired six-digit code.</summary>
    [HttpPost("confirm-email")]
    [RequestSizeLimit(16_384)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null || user.EmailConfirmed || user.EmailConfirmationCodeHash is null ||
            user.EmailConfirmationCodeExpiresAt is null ||
            user.EmailConfirmationCodeExpiresAt <= DateTimeOffset.UtcNow ||
            user.EmailConfirmationFailedAttempts >= MaxConfirmationAttempts)
            return InvalidConfirmationCode();

        user.EmailConfirmationFailedAttempts++;
        var verification = passwordHasher.VerifyHashedPassword(user, user.EmailConfirmationCodeHash, request.Code);
        if (verification == PasswordVerificationResult.Failed)
        {
            if (user.EmailConfirmationFailedAttempts >= MaxConfirmationAttempts)
                ClearConfirmationCode(user);
            var attemptRecorded = await users.UpdateAsync(user);
            if (!attemptRecorded.Succeeded)
                throw new ServiceUnavailableException("Unable to record the confirmation attempt.");
            return InvalidConfirmationCode();
        }

        ClearConfirmationCode(user);
        user.EmailConfirmed = true;
        var updated = await users.UpdateAsync(user);
        if (!updated.Succeeded)
            throw new ConflictException("Unable to confirm the account. Please request a new code.");
        await EnsureCustomerRoleAsync(user);
        return NoContent();
    }

    /// <summary>Resend a confirmation code without revealing account existence.</summary>
    [HttpPost("resend-confirmation")]
    [RequestSizeLimit(16_384)]
    public async Task<IActionResult> ResendConfirmation(ResendConfirmationRequest request, CancellationToken cancellationToken)
    {
        if (!emailSender.IsConfigured)
            return EmailNotConfigured();

        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null || user.EmailConfirmed ||
            user.EmailConfirmationSentAt > DateTimeOffset.UtcNow.Subtract(ResendInterval))
            return Accepted(new AuthMessage("If this account needs confirmation, a new code will be sent."));

        await SetConfirmationCodeAsync(user, cancellationToken);
        return Accepted(new AuthMessage("If this account needs confirmation, a new code will be sent."));
    }

    /// <summary>Send a password reset link without revealing whether an account exists.</summary>
    [HttpPost("forgot-password")]
    [RequestSizeLimit(16_384)]
    [ProducesResponseType(typeof(AuthMessage), StatusCodes.Status202Accepted)]
    public async Task<IActionResult> ForgotPassword(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken)
    {
        if (!emailSender.IsConfigured)
            return EmailNotConfigured();

        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null || !user.EmailConfirmed)
            return Accepted(new AuthMessage(PasswordResetRequestedMessage));

        try
        {
            var token = await users.GeneratePasswordResetTokenAsync(user);
            var resetUrl = BuildPasswordResetUrl(user.Email!, token);
            await emailSender.SendPasswordResetLinkAsync(
                user.Email!, user.DisplayName, resetUrl, cancellationToken);
        }
        catch (ServiceUnavailableException exception)
        {
            logger.LogError(exception, "Password reset email delivery failed.");
        }

        return Accepted(new AuthMessage(PasswordResetRequestedMessage));
    }

    /// <summary>Set a new password using a valid, unexpired reset token.</summary>
    [HttpPost("reset-password")]
    [RequestSizeLimit(16_384)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null || !user.EmailConfirmed)
            return InvalidPasswordResetToken();

        var result = await users.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (result.Succeeded)
            return NoContent();

        if (result.Errors.Any(error => error.Code == "InvalidToken"))
            return InvalidPasswordResetToken();

        return BadRequest(new ValidationProblemDetails(
            new Dictionary<string, string[]>
            {
                ["newPassword"] = result.Errors.Select(error => error.Description).ToArray()
            }));
    }

    /// <summary>Sign in with a confirmed email and password.</summary>
    [HttpPost("login")]
    [RequestSizeLimit(16_384)]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null || !user.EmailConfirmed)
            return Unauthorized(new AuthMessage("Email or password is incorrect."));

        var result = await signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (!result.Succeeded)
            return Unauthorized(new AuthMessage("Email or password is incorrect."));

        return Ok(await tokenIssuer.IssueAsync(user));
    }

    /// <summary>Sign in or register with a Google Identity credential.</summary>
    [HttpPost("google")]
    [RequestSizeLimit(16_384)]
    public async Task<ActionResult<AuthResponse>> GoogleLogin(GoogleLoginRequest request)
    {
        var clientId = configuration["Google:ClientId"];
        if (string.IsNullOrWhiteSpace(clientId))
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new AuthMessage("Google sign-in is not configured."));

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(
                request.Credential,
                new GoogleJsonWebSignature.ValidationSettings { Audience = [clientId] });
        }
        catch (InvalidJwtException)
        {
            return Unauthorized(new AuthMessage("Google sign-in failed."));
        }

        if (!payload.EmailVerified || string.IsNullOrWhiteSpace(payload.Subject) ||
            string.IsNullOrWhiteSpace(payload.Email))
            return Unauthorized(new AuthMessage("Google sign-in failed."));

        var user = await users.FindByLoginAsync("Google", payload.Subject);
        if (user is null)
        {
            user = await users.FindByEmailAsync(payload.Email);
            if (user is null)
            {
                user = new ApplicationUser
                {
                    Id = Guid.NewGuid(),
                    UserName = payload.Email,
                    Email = payload.Email,
                    DisplayName = string.IsNullOrWhiteSpace(payload.Name) ? payload.Email : payload.Name,
                    EmailConfirmed = true
                };
                var created = await users.CreateAsync(user);
                if (!created.Succeeded)
                    throw new ConflictException("Unable to create the account. Please try again.");
            }
            else if (!user.EmailConfirmed)
            {
                user.EmailConfirmed = true;
                var updated = await users.UpdateAsync(user);
                if (!updated.Succeeded)
                    throw new ConflictException("Unable to verify the account. Please try again.");
            }

            var linked = await users.AddLoginAsync(user, new UserLoginInfo("Google", payload.Subject, "Google"));
            if (!linked.Succeeded)
                throw new ConflictException("Unable to link the Google account. Please try again.");
        }

        await EnsureCustomerRoleAsync(user);
        return Ok(await tokenIssuer.IssueAsync(user));
    }

    /// <summary>Return the signed-in user's profile and roles.</summary>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(typeof(AuthUserDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthUserDto>> Me()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userId, out var id))
            return Unauthorized();
        var user = await users.FindByIdAsync(id.ToString());
        if (user is null || !user.EmailConfirmed)
            return Unauthorized();
        var roles = await users.GetRolesAsync(user);
        return Ok(new AuthUserDto(user.Id, user.DisplayName, user.Email ?? "", user.PhoneNumber, roles.ToArray()));
    }

    /// <summary>Update the authenticated customer's name and phone number.</summary>
    [Authorize]
    [HttpPatch("me")]
    [ProducesResponseType(typeof(AuthUserDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthUserDto>> UpdateProfile(
        UpdateProfileRequest request,
        CancellationToken cancellationToken)
    {
        var user = await FindAuthenticatedUserAsync();
        user.DisplayName = request.Name.Trim();
        user.PhoneNumber = request.Phone?.Trim();
        var updated = await users.UpdateAsync(user);
        if (!updated.Succeeded)
            throw new ConflictException("The profile could not be updated.");
        var roles = await users.GetRolesAsync(user);
        return Ok(new AuthUserDto(user.Id, user.DisplayName, user.Email ?? "", user.PhoneNumber, roles.ToArray()));
    }

    /// <summary>Change the authenticated user's password.</summary>
    [Authorize]
    [HttpPost("change-password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var user = await FindAuthenticatedUserAsync();
        var result = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
            return BadRequest(new ValidationProblemDetails(
                new Dictionary<string, string[]>
                {
                    ["password"] = result.Errors.Select(error => error.Description).ToArray()
                }));
        return NoContent();
    }

    private async Task SetConfirmationCodeAsync(ApplicationUser user, CancellationToken cancellationToken)
    {
        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        user.EmailConfirmationCodeHash = passwordHasher.HashPassword(user, code);
        user.EmailConfirmationCodeExpiresAt = DateTimeOffset.UtcNow.Add(ConfirmationLifetime);
        user.EmailConfirmationFailedAttempts = 0;
        user.EmailConfirmationSentAt = DateTimeOffset.UtcNow;
        var updated = await users.UpdateAsync(user);
        if (!updated.Succeeded)
            throw new ConflictException("Unable to issue a confirmation code. Please try again.");
        await emailSender.SendCodeAsync(user.Email!, user.DisplayName, code, cancellationToken);
        logger.LogInformation("Email confirmation code delivered.");
    }

    private async Task EnsureCustomerRoleAsync(ApplicationUser user)
    {
        if (!await users.IsInRoleAsync(user, "Customer"))
        {
            var result = await users.AddToRoleAsync(user, "Customer");
            if (!result.Succeeded)
                throw new ServiceUnavailableException("The account could not be assigned its default role.");
        }
    }

    private IActionResult EmailNotConfigured() => StatusCode(
        StatusCodes.Status503ServiceUnavailable,
        new AuthMessage("Email confirmation is temporarily unavailable."));

    private IActionResult InvalidConfirmationCode() => BadRequest(new AuthMessage("The confirmation code is invalid or expired."));

    private IActionResult InvalidPasswordResetToken() => BadRequest(
        new AuthMessage("This password reset link is invalid or expired. Request a new one."));

    private async Task<ApplicationUser> FindAuthenticatedUserAsync()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userId, out var id))
            throw new UnauthorizedAccessException("An authenticated account is required.");
        var user = await users.FindByIdAsync(id.ToString());
        if (user is null || !user.EmailConfirmed)
            throw new UnauthorizedAccessException("An authenticated account is required.");
        return user;
    }

    private string BuildPasswordResetUrl(string email, string token)
    {
        var configuredBaseUrl = configuration["Frontend:BaseUrl"];
        if (!Uri.TryCreate(configuredBaseUrl, UriKind.Absolute, out var frontendUri) ||
            (frontendUri.Scheme != Uri.UriSchemeHttps &&
             !(frontendUri.Scheme == Uri.UriSchemeHttp && frontendUri.IsLoopback)) ||
            frontendUri.AbsolutePath != "/" ||
            !string.IsNullOrEmpty(frontendUri.Query) ||
            !string.IsNullOrEmpty(frontendUri.Fragment) ||
            !string.IsNullOrEmpty(frontendUri.UserInfo))
            throw new ServiceUnavailableException("A valid frontend base URL is required for password recovery.");

        var resetUri = new UriBuilder(frontendUri)
        {
            Path = "/reset-password",
            Query = $"email={Uri.EscapeDataString(email)}",
            Fragment = $"token={Uri.EscapeDataString(token)}"
        };
        return resetUri.Uri.AbsoluteUri;
    }

    private static void ClearConfirmationCode(ApplicationUser user)
    {
        user.EmailConfirmationCodeHash = null;
        user.EmailConfirmationCodeExpiresAt = null;
        user.EmailConfirmationFailedAttempts = 0;
    }
}

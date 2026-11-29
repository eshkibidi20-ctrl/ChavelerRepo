using System.ComponentModel.DataAnnotations;

namespace Chaveler.Api.Auth;

/// <summary>Details for creating a customer account.</summary>
public sealed record RegisterRequest(
    [param: Required, StringLength(160, MinimumLength = 2)] string Name,
    [param: Required, EmailAddress, StringLength(254)] string Email,
    [param: Required, MinLength(12), MaxLength(128)] string Password);

/// <summary>Email address and six-digit code used to confirm an account.</summary>
public sealed record ConfirmEmailRequest(
    [param: Required, EmailAddress, StringLength(254)] string Email,
    [param: Required, RegularExpression(@"^\d{6}$")] string Code);

/// <summary>Email address for requesting another confirmation code.</summary>
public sealed record ResendConfirmationRequest(
    [param: Required, EmailAddress, StringLength(254)] string Email);

/// <summary>Email address for requesting password recovery.</summary>
public sealed record ForgotPasswordRequest(
    [param: Required, EmailAddress, StringLength(254)] string Email);

/// <summary>Email, reset token, and new password for completing recovery.</summary>
public sealed record ResetPasswordRequest(
    [param: Required, EmailAddress, StringLength(254)] string Email,
    [param: Required, StringLength(4096, MinimumLength = 1)] string Token,
    [param: Required, MinLength(12), MaxLength(128)] string NewPassword);

/// <summary>Credentials for email and password sign-in.</summary>
public sealed record LoginRequest(
    [param: Required, EmailAddress, StringLength(254)] string Email,
    [param: Required, StringLength(128)] string Password);

/// <summary>Google Identity credential to validate for sign-in.</summary>
public sealed record GoogleLoginRequest(
    [param: Required, StringLength(8192, MinimumLength = 20)] string Credential);

/// <summary>Profile fields that an authenticated customer can update.</summary>
public sealed record UpdateProfileRequest(
    [param: Required, StringLength(160, MinimumLength = 2)] string Name,
    [param: Phone, StringLength(32)] string? Phone);

/// <summary>Current and replacement password for an authenticated account.</summary>
public sealed record ChangePasswordRequest(
    [param: Required, StringLength(128)] string CurrentPassword,
    [param: Required, MinLength(12), MaxLength(128)] string NewPassword);

/// <summary>Public profile and roles for an authenticated account.</summary>
public sealed record AuthUserDto(Guid Id, string Name, string Email, string? Phone, IReadOnlyList<string> Roles);

/// <summary>Short-lived access token and authenticated account details.</summary>
public sealed record AuthResponse(string AccessToken, DateTimeOffset ExpiresAt, AuthUserDto User);

/// <summary>Non-sensitive account operation status message.</summary>
public sealed record AuthMessage(string Message);

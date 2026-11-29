using Microsoft.AspNetCore.Identity;

namespace Chaveler.Infrastructure;

public sealed class ApplicationUser : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = "";
    public string? EmailConfirmationCodeHash { get; set; }
    public DateTimeOffset? EmailConfirmationCodeExpiresAt { get; set; }
    public int EmailConfirmationFailedAttempts { get; set; }
    public DateTimeOffset? EmailConfirmationSentAt { get; set; }
}

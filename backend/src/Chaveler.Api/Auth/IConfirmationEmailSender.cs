namespace Chaveler.Api.Auth;

public interface IConfirmationEmailSender
{
    bool IsConfigured { get; }
    Task SendCodeAsync(string email, string name, string code, CancellationToken cancellationToken);
    Task SendPasswordResetLinkAsync(string email, string name, string resetUrl, CancellationToken cancellationToken);
}

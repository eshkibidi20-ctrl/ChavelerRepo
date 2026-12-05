using System.Net.Sockets;
using Chaveler.Domain;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace Chaveler.Api.Auth;

public sealed class SmtpConfirmationEmailSender(IConfiguration configuration) : IConfirmationEmailSender
{
    private string? Host => configuration["Email:Smtp:Host"];
    private string? Username => configuration["Email:Smtp:Username"];
    private string? Password => configuration["Email:Smtp:Password"];
    private string? FromAddress => configuration["Email:FromAddress"];
    private string FromName => configuration["Email:FromName"] ?? "Chaveler Travel & Tours";
    private int Port => int.TryParse(configuration["Email:Smtp:Port"], out var port) ? port : 587;

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Host) &&
        !string.IsNullOrWhiteSpace(Username) &&
        !string.IsNullOrWhiteSpace(Password) &&
        !string.IsNullOrWhiteSpace(FromAddress);

    public async Task SendCodeAsync(string email, string name, string code, CancellationToken cancellationToken)
    {
        if (!IsConfigured)
            throw new ServiceUnavailableException("Email confirmation is not configured.");

        var content = ConfirmationEmailTemplates.BuildConfirmationCode(name, code);
        var message = BuildMimeMessage(email, name, content);
        await SendMessageAsync(message, cancellationToken);
    }

    public async Task SendPasswordResetLinkAsync(
        string email,
        string name,
        string resetUrl,
        CancellationToken cancellationToken)
    {
        if (!IsConfigured)
            throw new ServiceUnavailableException("Password recovery email is not configured.");

        var content = ConfirmationEmailTemplates.BuildPasswordReset(name, resetUrl);
        var message = BuildMimeMessage(email, name, content);
        await SendMessageAsync(message, cancellationToken);
    }

    private MimeMessage BuildMimeMessage(string toEmail, string toName, BrandedEmailContent content)
    {
        var bodyBuilder = new BodyBuilder
        {
            TextBody = content.TextBody,
            HtmlBody = content.HtmlBody
        };

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(FromName, FromAddress!));
        message.To.Add(new MailboxAddress(string.IsNullOrWhiteSpace(toName) ? toEmail : toName, toEmail));
        message.Subject = content.Subject;
        message.Body = bodyBuilder.ToMessageBody();
        return message;
    }

    private async Task SendMessageAsync(MimeMessage message, CancellationToken cancellationToken)
    {
        using var client = new SmtpClient();
        try
        {
            await client.ConnectAsync(Host!, Port, SecureSocketOptions.StartTls, cancellationToken);
            await client.AuthenticateAsync(Username!, Password!, cancellationToken);
            await ((IMailTransport)client).SendAsync(message, cancellationToken);
            await client.DisconnectAsync(true, cancellationToken);
        }
        catch (MailKit.Security.AuthenticationException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
        catch (SmtpCommandException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
        catch (SmtpProtocolException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
        catch (IOException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
        catch (SocketException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
        catch (TimeoutException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
    }
}

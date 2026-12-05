using System.Net.Http.Json;
using Chaveler.Domain;

namespace Chaveler.Api.Auth;

/// <summary>Sends transactional emails via Brevo's HTTPS v3 API (works even when SMTP ports are blocked).</summary>
public sealed class BrevoConfirmationEmailSender(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<BrevoConfirmationEmailSender> logger) : IConfirmationEmailSender
{
    private const string Endpoint = "https://api.brevo.com/v3/smtp/email";

    private string? ApiKey =>
        configuration["Email:Brevo:ApiKey"] ?? configuration["Brevo:ApiKey"];

    private string? FromAddress => configuration["Email:FromAddress"];
    private string FromName => configuration["Email:FromName"] ?? "Chaveler Travel & Tours";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(ApiKey) &&
        !string.IsNullOrWhiteSpace(FromAddress);

    public Task SendCodeAsync(string email, string name, string code, CancellationToken cancellationToken)
    {
        if (!IsConfigured)
            throw new ServiceUnavailableException("Email confirmation is not configured.");

        var content = ConfirmationEmailTemplates.BuildConfirmationCode(name, code);
        return SendAsync(email, name, content, cancellationToken);
    }

    public Task SendPasswordResetLinkAsync(
        string email,
        string name,
        string resetUrl,
        CancellationToken cancellationToken)
    {
        if (!IsConfigured)
            throw new ServiceUnavailableException("Password recovery email is not configured.");

        var content = ConfirmationEmailTemplates.BuildPasswordReset(name, resetUrl);
        return SendAsync(email, name, content, cancellationToken);
    }

    private async Task SendAsync(
        string toEmail,
        string toName,
        BrandedEmailContent content,
        CancellationToken cancellationToken)
    {
        var payload = new
        {
            sender = new { name = FromName, email = FromAddress!.Trim() },
            to = new[] { new { email = toEmail.Trim(), name = string.IsNullOrWhiteSpace(toName) ? toEmail.Trim() : toName.Trim() } },
            subject = content.Subject,
            htmlContent = content.HtmlBody,
            textContent = content.TextBody
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, Endpoint)
        {
            Content = JsonContent.Create(payload)
        };
        request.Headers.Add("api-key", ApiKey!.Trim());

        try
        {
            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync(cancellationToken);
                logger.LogWarning("Brevo email delivery failed with status {StatusCode}: {Body}",
                    (int)response.StatusCode, body);
                throw new ServiceUnavailableException("Confirmation email delivery failed.");
            }
        }
        catch (HttpRequestException exception)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            throw new ServiceUnavailableException("Confirmation email delivery failed.", exception);
        }
    }
}

/// <summary>Prefers Brevo HTTPS API when configured, falling back to SMTP.</summary>
public sealed class CompositeConfirmationEmailSender(
    BrevoConfirmationEmailSender brevo,
    SmtpConfirmationEmailSender smtp) : IConfirmationEmailSender
{
    private IConfirmationEmailSender Active => brevo.IsConfigured ? brevo : smtp;

    public bool IsConfigured => brevo.IsConfigured || smtp.IsConfigured;

    public Task SendCodeAsync(string email, string name, string code, CancellationToken cancellationToken) =>
        Active.SendCodeAsync(email, name, code, cancellationToken);

    public Task SendPasswordResetLinkAsync(string email, string name, string resetUrl, CancellationToken cancellationToken) =>
        Active.SendPasswordResetLinkAsync(email, name, resetUrl, cancellationToken);
}

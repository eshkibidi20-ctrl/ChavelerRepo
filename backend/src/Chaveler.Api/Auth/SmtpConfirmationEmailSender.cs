using System.Net;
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

        var firstName = ExtractFirstName(name);
        var safeName = WebUtility.HtmlEncode(firstName);
        var safeCode = WebUtility.HtmlEncode(code);

        var bodyHtml = $"""
            <div style="font-size:12px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#0D9488;margin:0 0 10px;">
              Account Verification
            </div>
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;font-weight:800;color:#0F172A;">
              Confirm your email, {safeName}.
            </h1>
            <p style="margin:0 0 22px;font-size:14px;line-height:1.65;color:#475569;">
              Welcome to <strong>Chaveler Travel &amp; Tours</strong>. Enter the verification code below to finish setting up your traveler desk.
            </p>
            <div style="margin:0 0 22px;padding:20px 16px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:16px;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#64748B;margin-bottom:8px;">
                One-Time Confirmation Code
              </div>
              <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#0F172A;padding-left:0.28em;">
                {safeCode}
              </div>
            </div>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#64748B;">
              This code expires in <strong style="color:#0F172A;">10 minutes</strong>. If you didn’t create a Chaveler account, you can safely ignore this message.
            </p>
            """;

        var plainText =
            $"Hi {firstName},\n\n" +
            $"Your Chaveler confirmation code is: {code}\n\n" +
            "This code expires in 10 minutes. If you did not request this, you can safely ignore this email.\n\n" +
            "— Chaveler Travel & Tours";

        var message = BuildBrandedMessage(
            toName: name,
            toEmail: email,
            subject: $"{code} is your Chaveler confirmation code",
            preheader: $"Use verification code {code} to confirm your Chaveler account (expires in 10 minutes).",
            innerHtml: bodyHtml,
            plainText: plainText);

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

        var firstName = ExtractFirstName(name);
        var safeName = WebUtility.HtmlEncode(firstName);
        var safeUrl = WebUtility.HtmlEncode(resetUrl);

        var bodyHtml = $"""
            <div style="font-size:12px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#0D9488;margin:0 0 10px;">
              Security &amp; Access
            </div>
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;font-weight:800;color:#0F172A;">
              Reset your password, {safeName}.
            </h1>
            <p style="margin:0 0 24px;font-size:14px;line-height:1.65;color:#475569;">
              We received a request to reset the password for your <strong>Chaveler</strong> account. Click the button below to choose a new password.
            </p>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;">
              <tr>
                <td style="border-radius:12px;background-color:#F97316;">
                  <a href="{safeUrl}" target="_blank" rel="noopener noreferrer"
                     style="display:inline-block;padding:14px 26px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">
                    Reset password &rarr;
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#64748B;">
              This link expires in <strong style="color:#0F172A;">1 hour</strong> and can only be used once. If you didn’t request a password reset, no changes have been made to your account.
            </p>
            <div style="padding:14px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;font-size:12px;line-height:1.5;color:#64748B;word-break:break-all;">
              <span style="display:block;font-weight:700;color:#475569;margin-bottom:4px;">Button not working? Paste this link into your browser:</span>
              <a href="{safeUrl}" style="color:#0D9488;text-decoration:underline;">{safeUrl}</a>
            </div>
            """;

        var plainText =
            $"Hi {firstName},\n\n" +
            "Use this secure link to reset your Chaveler password (expires in 1 hour and can only be used once):\n\n" +
            $"{resetUrl}\n\n" +
            "If you did not request a password reset, you can safely ignore this email.\n\n" +
            "— Chaveler Travel & Tours";

        var message = BuildBrandedMessage(
            toName: name,
            toEmail: email,
            subject: "Reset your Chaveler password",
            preheader: "Use this secure link to reset your Chaveler account password (expires in 1 hour).",
            innerHtml: bodyHtml,
            plainText: plainText);

        await SendMessageAsync(message, cancellationToken);
    }

    private MimeMessage BuildBrandedMessage(
        string toName,
        string toEmail,
        string subject,
        string preheader,
        string innerHtml,
        string plainText)
    {
        var safePreheader = WebUtility.HtmlEncode(preheader);
        var year = DateTime.UtcNow.Year;

        var fullHtml = $$"""
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>{{WebUtility.HtmlEncode(subject)}}</title>
            </head>
            <body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#0F172A;">
              <!-- Hidden Inbox Preview Text -->
              <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
                {{safePreheader}}
              </div>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F1F5F9;padding:32px 16px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 10px 25px rgba(15,23,42,0.06);">
                      <!-- Navy Brand Header -->
                      <tr>
                        <td style="background-color:#0F172A;padding:24px 32px;border-bottom:3px solid #0D9488;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                              <td style="vertical-align:middle;">
                                <span style="display:inline-block;width:10px;height:10px;border-radius:999px;background-color:#F97316;margin-right:8px;vertical-align:middle;"></span>
                                <span style="font-size:18px;font-weight:800;letter-spacing:0.06em;color:#FFFFFF;vertical-align:middle;">
                                  CHAVELER<span style="color:#F97316;">.</span>
                                </span>
                                <span style="display:block;margin-top:3px;padding-left:22px;font-size:10px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:#94A3B8;">
                                  Travel &amp; Tours
                                </span>
                              </td>
                              <td align="right" style="vertical-align:middle;">
                                <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:rgba(13,148,136,0.18);color:#5EEAD4;font-size:11px;font-weight:700;">
                                  Curated Escapes
                                </span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Main Content Card -->
                      <tr>
                        <td style="padding:32px;">
                          {{innerHtml}}
                        </td>
                      </tr>

                      <!-- Footer -->
                      <tr>
                        <td style="background-color:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;font-size:12px;line-height:1.6;color:#64748B;">
                          <strong style="color:#0F172A;">Chaveler Travel &amp; Tours</strong> &middot; Curated Domestic &amp; International Trips<br />
                          Need assistance? Reply to this email or reach us at
                          <a href="mailto:hello@chaveler.ph" style="color:#0D9488;font-weight:600;text-decoration:none;">hello@chaveler.ph</a>.<br />
                          <span style="display:inline-block;margin-top:6px;font-size:11px;color:#94A3B8;">
                            &copy; {{year}} Chaveler Travel &amp; Tours. All rights reserved.
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;

        var bodyBuilder = new BodyBuilder
        {
            TextBody = plainText,
            HtmlBody = fullHtml
        };

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(FromName, FromAddress!));
        message.To.Add(new MailboxAddress(toName, toEmail));
        message.Subject = subject;
        message.Body = bodyBuilder.ToMessageBody();
        return message;
    }

    private static string ExtractFirstName(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return "Traveler";

        var trimmed = name.Trim();
        var spaceIndex = trimmed.IndexOf(' ');
        return spaceIndex > 0 ? trimmed[..spaceIndex] : trimmed;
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
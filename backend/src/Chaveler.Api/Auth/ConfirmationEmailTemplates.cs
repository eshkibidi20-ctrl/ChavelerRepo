using System.Net;

namespace Chaveler.Api.Auth;

internal sealed record BrandedEmailContent(string Subject, string HtmlBody, string TextBody);

internal static class ConfirmationEmailTemplates
{
    public static BrandedEmailContent BuildConfirmationCode(string name, string code)
    {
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

        var subject = $"{code} is your Chaveler confirmation code";
        var fullHtml = WrapBrandedLayout(
            subject: subject,
            preheader: $"Use verification code {code} to confirm your Chaveler account (expires in 10 minutes).",
            innerHtml: bodyHtml);

        return new BrandedEmailContent(subject, fullHtml, plainText);
    }

    public static BrandedEmailContent BuildPasswordReset(string name, string resetUrl)
    {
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

        const string subject = "Reset your Chaveler password";
        var fullHtml = WrapBrandedLayout(
            subject: subject,
            preheader: "Use this secure link to reset your Chaveler account password (expires in 1 hour).",
            innerHtml: bodyHtml);

        return new BrandedEmailContent(subject, fullHtml, plainText);
    }

    private static string WrapBrandedLayout(string subject, string preheader, string innerHtml)
    {
        var safePreheader = WebUtility.HtmlEncode(preheader);
        var year = DateTime.UtcNow.Year;

        return $$"""
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>{{WebUtility.HtmlEncode(subject)}}</title>
            </head>
            <body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#0F172A;">
              <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
                {{safePreheader}}
              </div>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F1F5F9;padding:32px 16px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 10px 25px rgba(15,23,42,0.06);">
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

                      <tr>
                        <td style="padding:32px;">
                          {{innerHtml}}
                        </td>
                      </tr>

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
    }

    private static string ExtractFirstName(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return "Traveler";

        var trimmed = name.Trim();
        var spaceIndex = trimmed.IndexOf(' ');
        return spaceIndex > 0 ? trimmed[..spaceIndex] : trimmed;
    }
}

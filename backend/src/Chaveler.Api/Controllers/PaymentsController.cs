using System.Globalization;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Chaveler.Api.Payments;
using Chaveler.Application;
using Chaveler.Domain;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace Chaveler.Api.Controllers;

/// <summary>Create HitPay checkout links and handle HitPay payment webhooks.</summary>
[ApiController]
[Produces("application/json")]
public sealed class PaymentsController(
    ISender sender,
    HitPayClient hitPayClient,
    IOptions<HitPayOptions> hitPayOptions,
    IConfiguration configuration,
    ILogger<PaymentsController> logger) : ControllerBase
{
    /// <summary>Create a HitPay payment request checkout URL for an authenticated traveler's booking.</summary>
    [Authorize]
    [EnableRateLimiting("sensitive")]
    [HttpPost("api/bookings/{referenceCode}/hitpay-checkout")]
    [ProducesResponseType(typeof(HitPayCheckoutResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<HitPayCheckoutResponse>> CreateHitPayCheckout(
        string referenceCode,
        CancellationToken cancellationToken)
    {
        var email = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized();

        var options = hitPayOptions.Value;
        if (!options.IsConfigured)
            throw new ServiceUnavailableException("Online payment gateway is not configured.");

        var target = await sender.Send(new GetBookingForHitPayCheckoutQuery(email, referenceCode), cancellationToken);
        var redirectUrl = BuildRedirectUrl();
        var purpose = $"Chaveler {target.ReferenceCode} - {target.SummaryTitle}";
        if (purpose.Length > 100) purpose = purpose[..100];

        var result = await hitPayClient.CreatePaymentRequestAsync(
            new CreateHitPayPaymentInput(
                Amount: target.AmountToCharge,
                Currency: options.Currency,
                Email: target.LeadTravelerEmail,
                Name: target.LeadTravelerName,
                Purpose: purpose,
                ReferenceNumber: target.HitPayReferenceNumber,
                RedirectUrl: redirectUrl),
            cancellationToken);

        return Ok(new HitPayCheckoutResponse(result.Id, result.CheckoutUrl));
    }

    /// <summary>Receive and validate HitPay payment_request webhook notifications.</summary>
    [AllowAnonymous]
    [DisableRateLimiting]
    [HttpPost("api/webhooks/hitpay")]
    public async Task<IActionResult> HitPayWebhook(CancellationToken cancellationToken)
    {
        var options = hitPayOptions.Value;
        if (!options.IsWebhookConfigured)
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { error = "HitPay webhook salt is not configured." });

        string rawBody;
        using (var reader = new StreamReader(Request.Body, Encoding.UTF8))
            rawBody = await reader.ReadToEndAsync(cancellationToken);

        var signature = Request.Headers["Hitpay-Signature"].FirstOrDefault();
        if (!hitPayClient.VerifyWebhookSignature(rawBody, signature))
        {
            logger.LogWarning("Rejected HitPay webhook due to invalid signature.");
            return Unauthorized(new { error = "Invalid signature" });
        }

        JsonDocument doc;
        try
        {
            doc = JsonDocument.Parse(rawBody);
        }
        catch (JsonException)
        {
            return BadRequest(new { error = "Invalid JSON payload" });
        }

        using (doc)
        {
            var root = doc.RootElement;
            var status = ReadString(root, "status");
            var eventType = Request.Headers["Hitpay-Event-Type"].FirstOrDefault();

            if (!string.Equals(status, "completed", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(eventType, "completed", StringComparison.OrdinalIgnoreCase))
            {
                return Ok(new { received = true, ignored = true });
            }

            var referenceNumber = ReadString(root, "reference_number");
            var currency = ReadString(root, "currency");
            var paymentId = ReadString(root, "payment_id")
                ?? ReadString(root, "payment_request_id")
                ?? ReadString(root, "id")
                ?? "HITPAY";
            var amount = ReadDecimal(root, "amount");

            if (string.IsNullOrWhiteSpace(referenceNumber) || amount is null || amount <= 0)
            {
                logger.LogWarning("HitPay completed webhook missing reference_number or amount.");
                return Ok(new { received = true, ignored = true });
            }

            if (!string.IsNullOrWhiteSpace(currency) &&
                !string.Equals(currency, options.Currency, StringComparison.OrdinalIgnoreCase))
            {
                logger.LogWarning("HitPay webhook currency mismatch: expected {Expected}, got {Actual}.",
                    options.Currency, currency);
                return BadRequest(new { error = "Currency mismatch" });
            }

            var matched = await sender.Send(
                new CompleteHitPayPaymentCommand(referenceNumber, paymentId, amount.Value, currency ?? options.Currency),
                cancellationToken);

            if (!matched)
            {
                logger.LogWarning("HitPay webhook reference {Reference} did not match any booking.", referenceNumber);
            }

            return Ok(new { received = true });
        }
    }

    private string BuildRedirectUrl()
    {
        var configured = configuration["Frontend:BaseUrl"]?.Trim().TrimEnd('/');
        if (!Uri.TryCreate(configured, UriKind.Absolute, out var baseUri) ||
            (baseUri.Scheme != Uri.UriSchemeHttps && !(baseUri.Scheme == Uri.UriSchemeHttp && baseUri.IsLoopback)))
        {
            throw new ServiceUnavailableException("Frontend:BaseUrl must be configured for online payment redirects.");
        }

        return new UriBuilder(baseUri) { Path = "/account" }.Uri.AbsoluteUri;
    }

    private static string? ReadString(JsonElement root, string propertyName)
    {
        if (!root.TryGetProperty(propertyName, out var prop))
            return null;
        return prop.ValueKind switch
        {
            JsonValueKind.String => prop.GetString(),
            JsonValueKind.Number => prop.GetRawText(),
            _ => null
        };
    }

    private static decimal? ReadDecimal(JsonElement root, string propertyName)
    {
        if (!root.TryGetProperty(propertyName, out var prop))
            return null;
        if (prop.ValueKind == JsonValueKind.Number && prop.TryGetDecimal(out var numeric))
            return numeric;
        if (prop.ValueKind == JsonValueKind.String &&
            decimal.TryParse(prop.GetString(), NumberStyles.Number, CultureInfo.InvariantCulture, out var parsed))
            return parsed;
        return null;
    }
}

public sealed record HitPayCheckoutResponse(string PaymentRequestId, string CheckoutUrl);

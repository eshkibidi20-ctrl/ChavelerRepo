using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Chaveler.Domain;
using Microsoft.Extensions.Options;

namespace Chaveler.Api.Payments;

public sealed record CreateHitPayPaymentInput(
    decimal Amount,
    string Currency,
    string Email,
    string Name,
    string Purpose,
    string ReferenceNumber,
    string RedirectUrl);

public sealed record HitPayPaymentRequestResult(
    string Id,
    string CheckoutUrl,
    string Status);

public sealed class HitPayClient(
    HttpClient httpClient,
    IOptions<HitPayOptions> optionsAccessor,
    ILogger<HitPayClient> logger)
{
    private readonly HitPayOptions options = optionsAccessor.Value;

    public async Task<HitPayPaymentRequestResult> CreatePaymentRequestAsync(
        CreateHitPayPaymentInput input,
        CancellationToken cancellationToken)
    {
        if (!options.IsConfigured)
            throw new ServiceUnavailableException("Online payment gateway is not configured.");

        var form = new List<KeyValuePair<string, string>>
        {
            new("amount", input.Amount.ToString("F2", CultureInfo.InvariantCulture)),
            new("currency", input.Currency),
            new("email", input.Email),
            new("name", input.Name),
            new("purpose", input.Purpose),
            new("reference_number", input.ReferenceNumber),
            new("redirect_url", input.RedirectUrl),
            new("allow_repeated_payments", "false"),
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{options.BaseUrl}/v1/payment-requests")
        {
            Content = new FormUrlEncodedContent(form)
        };
        request.Headers.Add("X-BUSINESS-API-KEY", options.ApiKey);
        request.Headers.Add("X-Requested-With", "XMLHttpRequest");

        using var response = await httpClient.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning(
                "HitPay payment request creation failed with status {StatusCode}: {Body}",
                (int)response.StatusCode,
                body);
            throw new ServiceUnavailableException("Unable to initialize online payment checkout right now.");
        }

        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;
        var id = root.TryGetProperty("id", out var idProp) ? idProp.GetString() : null;
        var url = root.TryGetProperty("url", out var urlProp) ? urlProp.GetString() : null;
        var status = root.TryGetProperty("status", out var statusProp) ? statusProp.GetString() : "pending";

        if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(url))
            throw new ServiceUnavailableException("HitPay returned an incomplete payment checkout response.");

        return new HitPayPaymentRequestResult(id, url, status ?? "pending");
    }

    public bool VerifyWebhookSignature(string rawPayload, string? signatureHeader)
    {
        if (!options.IsWebhookConfigured || string.IsNullOrWhiteSpace(signatureHeader))
            return false;

        var keyBytes = Encoding.UTF8.GetBytes(options.Salt);
        var payloadBytes = Encoding.UTF8.GetBytes(rawPayload);
        var computedBytes = HMACSHA256.HashData(keyBytes, payloadBytes);
        var computedHex = Convert.ToHexString(computedBytes).ToLowerInvariant();
        var incomingHex = signatureHeader.Trim().ToLowerInvariant();

        var a = Encoding.ASCII.GetBytes(computedHex);
        var b = Encoding.ASCII.GetBytes(incomingHex);
        return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    }
}

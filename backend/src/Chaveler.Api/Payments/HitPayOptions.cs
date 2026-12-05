namespace Chaveler.Api.Payments;

public sealed class HitPayOptions
{
    public const string SectionName = "HitPay";

    public string ApiKey { get; set; } = string.Empty;
    public string Salt { get; set; } = string.Empty;
    public bool UseSandbox { get; set; } = true;
    public string Currency { get; set; } = "PHP";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
    public bool IsWebhookConfigured => !string.IsNullOrWhiteSpace(Salt);
    public string BaseUrl => UseSandbox
        ? "https://api.sandbox.hit-pay.com"
        : "https://api.hit-pay.com";
}

namespace Chaveler.Api.Services;

/// <summary>Resolves public upload and private receipt paths, honoring Storage:RootPath for persistent disks.</summary>
public sealed class StoragePaths
{
    public string WebRootPath { get; }
    public string PackageUploadsDirectory { get; }
    public string DestinationUploadsDirectory { get; }
    public string PaymentProofsDirectory { get; }
    public string? DataProtectionKeysDirectory { get; }

    public StoragePaths(IWebHostEnvironment environment, IConfiguration configuration)
    {
        var configuredRoot = configuration["Storage:RootPath"]?.Trim();
        if (!string.IsNullOrWhiteSpace(configuredRoot))
        {
            var root = Path.GetFullPath(configuredRoot);
            WebRootPath = Path.Combine(root, "wwwroot");
            PaymentProofsDirectory = Path.Combine(root, "payment-proofs");
            DataProtectionKeysDirectory = Path.Combine(root, "dp-keys");
        }
        else
        {
            WebRootPath = string.IsNullOrWhiteSpace(environment.WebRootPath)
                ? Path.Combine(environment.ContentRootPath, "wwwroot")
                : environment.WebRootPath;
            PaymentProofsDirectory = Path.Combine(environment.ContentRootPath, "App_Data", "payment-proofs");
            DataProtectionKeysDirectory = null;
        }

        PackageUploadsDirectory = Path.Combine(WebRootPath, "uploads", "packages");
        DestinationUploadsDirectory = Path.Combine(WebRootPath, "uploads", "destinations");

        Directory.CreateDirectory(PackageUploadsDirectory);
        Directory.CreateDirectory(DestinationUploadsDirectory);
        Directory.CreateDirectory(PaymentProofsDirectory);
        if (DataProtectionKeysDirectory is not null)
            Directory.CreateDirectory(DataProtectionKeysDirectory);
    }
}

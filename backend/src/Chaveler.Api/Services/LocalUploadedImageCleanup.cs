using Chaveler.Application;

namespace Chaveler.Api.Services;

public sealed class LocalUploadedImageCleanup(
    IWebHostEnvironment environment,
    IHttpContextAccessor httpContextAccessor) : IUploadedImageCleanup
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp"
    };

    public Task DeletePackageImageIfLocalAsync(string? imageUrl, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(imageUrl))
            return Task.CompletedTask;

        var imagePath = GetManagedPackagePath(imageUrl);
        if (imagePath is null)
            return Task.CompletedTask;

        cancellationToken.ThrowIfCancellationRequested();
        if (File.Exists(imagePath))
            File.Delete(imagePath);
        return Task.CompletedTask;
    }

    private string? GetManagedPackagePath(string imageUrl)
    {
        string path;
        if (imageUrl.StartsWith("/", StringComparison.Ordinal))
        {
            path = Uri.UnescapeDataString(imageUrl);
        }
        else if (Uri.TryCreate(imageUrl, UriKind.Absolute, out var absoluteUri))
        {
            if (absoluteUri.Scheme is not ("http" or "https"))
                return null;

            var request = httpContextAccessor.HttpContext?.Request;
            if (request is null ||
                !string.Equals(absoluteUri.Authority, request.Host.Value, StringComparison.OrdinalIgnoreCase))
                return null;

            path = Uri.UnescapeDataString(absoluteUri.AbsolutePath);
        }
        else
        {
            path = Uri.UnescapeDataString(imageUrl);
        }

        const string managedPrefix = "/uploads/packages/";
        if (!path.StartsWith(managedPrefix, StringComparison.OrdinalIgnoreCase))
            return null;

        var fileName = path[managedPrefix.Length..];
        if (fileName.Contains('/') || fileName.Contains('\\'))
            return null;

        var extension = Path.GetExtension(fileName);
        if (!AllowedExtensions.Contains(extension) ||
            !Guid.TryParseExact(Path.GetFileNameWithoutExtension(fileName), "N", out _))
            return null;

        var webRoot = environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(environment.ContentRootPath, "wwwroot");
        var uploadsRoot = Path.GetFullPath(Path.Combine(webRoot, "uploads", "packages"));
        var candidate = Path.GetFullPath(Path.Combine(uploadsRoot, fileName));
        var rootWithSeparator = uploadsRoot.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        if (!candidate.StartsWith(rootWithSeparator, StringComparison.OrdinalIgnoreCase))
            return null;

        return candidate;
    }
}

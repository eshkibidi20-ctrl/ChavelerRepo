using System.Text;
using Chaveler.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Chaveler.Api.Controllers;

/// <summary>Upload public image assets for admin-managed packages and destinations.</summary>
[ApiController]
[Authorize(Roles = "Administrator,Staff")]
[EnableRateLimiting("sensitive")]
[Route("api/admin/uploads")]
[Produces("application/json")]
public sealed class AdminUploadsController(IWebHostEnvironment environment) : ControllerBase
{
    private const long MaximumImageSize = 10 * 1024 * 1024;
    private static readonly IReadOnlyDictionary<string, string> SupportedTypes =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp"
        };

    /// <summary>Save a validated cover image and return its public URL.</summary>
    [HttpPost("images")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaximumImageSize + 64 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaximumImageSize + 64 * 1024)]
    [ProducesResponseType(typeof(ImageUploadResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UploadImage(
        IFormFile file,
        [FromForm] string folder = "packages",
        CancellationToken cancellationToken = default)
    {
        if (file is null || file.Length == 0)
            return InvalidImage("Choose a non-empty image file.");
        if (file.Length > MaximumImageSize)
            return InvalidImage("Image files must be 10 MB or smaller.");

        var normalizedFolder = folder.Trim().ToLowerInvariant();
        if (normalizedFolder is not ("packages" or "destinations"))
            return InvalidImage("Folder must be 'packages' or 'destinations'.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var contentType = file.ContentType.Split(';', 2)[0].Trim();
        if (!SupportedTypes.TryGetValue(extension, out var expectedContentType) ||
            !string.Equals(contentType, expectedContentType, StringComparison.OrdinalIgnoreCase))
            return InvalidImage("Supported image types are JPG, PNG, and WebP.");

        if (!await HasValidSignatureAsync(file, extension, cancellationToken))
            return InvalidImage("The file contents do not match the selected image type.");

        var webRoot = environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(environment.ContentRootPath, "wwwroot");
        var uploadDirectory = Path.Combine(webRoot, "uploads", normalizedFolder);
        Directory.CreateDirectory(uploadDirectory);

        var fileName = $"{Guid.NewGuid():N}{extension}";
        var filePath = Path.Combine(uploadDirectory, fileName);
        await using (var destination = new FileStream(
            filePath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true))
        await using (var source = file.OpenReadStream())
        {
            await source.CopyToAsync(destination, cancellationToken);
        }

        var url = $"{Request.Scheme}://{Request.Host}/uploads/{normalizedFolder}/{fileName}";
        return Created(url, new ImageUploadResponse(url, fileName));
    }

    private static IActionResult InvalidImage(string detail) =>
        new BadRequestObjectResult(new ProblemDetails
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Invalid image upload",
            Detail = detail
        });

    private static async Task<bool> HasValidSignatureAsync(
        IFormFile file,
        string extension,
        CancellationToken cancellationToken)
    {
        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var bytesRead = await stream.ReadAsync(header.AsMemory(), cancellationToken);
        return extension switch
        {
            ".jpg" or ".jpeg" => bytesRead >= 3 &&
                                 header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            ".png" => bytesRead >= 8 &&
                      header.AsSpan(0, 8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            ".webp" => bytesRead >= 12 &&
                       Encoding.ASCII.GetString(header, 0, 4) == "RIFF" &&
                       Encoding.ASCII.GetString(header, 8, 4) == "WEBP",
            _ => false
        };
    }
}

/// <summary>Public URL and generated filename for an uploaded image.</summary>
public sealed record ImageUploadResponse(string Url, string FileName);

using System.Security.Claims;
using Chaveler.Api.Services;
using Chaveler.Application;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Chaveler.Api.Controllers;

/// <summary>Browse published tour packages.</summary>
[ApiController]
[Route("api/packages")]
[Produces("application/json")]
public sealed class PackagesController(ISender sender) : ControllerBase
{
    /// <summary>List published packages, optionally filtered and sorted.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<TourPackageDto>), StatusCodes.Status200OK)]
    public Task<IReadOnlyList<TourPackageDto>> Get(
        [FromQuery] string? category, [FromQuery] string? search,
        [FromQuery] string? duration, [FromQuery] string? sort,
        CancellationToken cancellationToken) =>
        sender.Send(new GetPackagesQuery(category, search, duration, sort), cancellationToken);

    /// <summary>Get a published package by its slug.</summary>
    [HttpGet("{slug}")]
    [ProducesResponseType(typeof(TourPackageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<TourPackageDto> GetBySlug(string slug, CancellationToken cancellationToken) =>
        sender.Send(new GetPackageBySlugQuery(slug), cancellationToken);

    /// <summary>Get remaining package spaces for a requested departure date.</summary>
    [HttpGet("{slug}/availability")]
    [ProducesResponseType(typeof(PackageAvailabilityDto), StatusCodes.Status200OK)]
    public Task<PackageAvailabilityDto> Availability(
        string slug, [FromQuery] DateOnly date, CancellationToken cancellationToken) =>
        sender.Send(new GetPackageAvailabilityQuery(slug, date), cancellationToken);
}

/// <summary>Create bookings and retrieve booking details.</summary>
[ApiController]
[Authorize]
[EnableRateLimiting("sensitive")]
[Route("api/bookings")]
[Produces("application/json")]
public sealed class BookingsController(ISender sender, StoragePaths storagePaths) : ControllerBase
{
    /// <summary>List bookings belonging to the authenticated customer.</summary>
    [HttpGet("me")]
    [ProducesResponseType(typeof(IReadOnlyList<CustomerBookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CustomerBookingDto>>> Mine(CancellationToken cancellationToken)
    {
        var email = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized();
        return Ok(await sender.Send(new GetCustomerBookingsQuery(email), cancellationToken));
    }

    /// <summary>Create a booking using current server-side package prices.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(BookingConfirmationDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateBookingCommand command, CancellationToken cancellationToken)
    {
        var callerEmail = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(callerEmail))
            return Unauthorized();
        var isPrivileged = User.IsInRole("Administrator") || User.IsInRole("Staff");
        if (!isPrivileged && !string.Equals(command.LeadTraveler.Email.Trim(), callerEmail.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Account email mismatch",
                Detail = "Lead traveler email must match your signed-in account email so your booking stays linked to your account."
            });
        }

        var result = await sender.Send(command, cancellationToken);
        return CreatedAtAction(nameof(Lookup), new { email = command.LeadTraveler.Email, referenceCode = result.ReferenceCode }, result);
    }

    /// <summary>Upload payment proof for a pending customer booking.</summary>
    [HttpPost("{referenceCode}/payment-proof")]
    [RequestSizeLimit(10 * 1024 * 1024 + 128 * 1024)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(CustomerBookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerBookingDto>> SubmitPaymentProof(
        string referenceCode, [FromForm] PaymentProofUploadBody body, CancellationToken cancellationToken)
    {
        var email = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized();
        if (body.File is null || body.File.Length is 0 or > 10 * 1024 * 1024)
            return BadRequest(new ProblemDetails { Title = "Invalid payment proof", Detail = "Upload a file no larger than 10 MB." });
        var extension = Path.GetExtension(body.File.FileName).ToLowerInvariant();
        var allowedTypes = new Dictionary<string, string>
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png",
            [".webp"] = "image/webp", [".pdf"] = "application/pdf"
        };
        if (!allowedTypes.TryGetValue(extension, out var expectedType)
            || !string.Equals(body.File.ContentType, expectedType, StringComparison.OrdinalIgnoreCase))
            return BadRequest(new ProblemDetails
            {
                Title = "Invalid payment proof",
                Detail = "Payment proof must be a JPG, PNG, WebP, or PDF file."
            });
        if (string.IsNullOrWhiteSpace(body.TransactionReference) || body.TransactionReference.Length > 120)
            return BadRequest(new ProblemDetails { Title = "Invalid transaction reference", Detail = "Enter a transaction reference up to 120 characters." });
        var booking = await sender.Send(new LookupBookingQuery(email, referenceCode), cancellationToken);
        if (booking.Status != "Pending Payment")
            return Conflict(new ProblemDetails
            {
                Title = "Payment proof cannot be submitted",
                Detail = "Payment proof can only be uploaded while the booking is pending payment."
            });
        await using (var stream = body.File.OpenReadStream())
        {
            var header = new byte[12];
            var bytesRead = await stream.ReadAsync(header, cancellationToken);
            var signatureMatches = extension switch
            {
                ".jpg" or ".jpeg" => bytesRead >= 3 && header[0] == 0xff && header[1] == 0xd8 && header[2] == 0xff,
                ".png" => bytesRead >= 8 && header.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }),
                ".webp" => bytesRead >= 12 && header.AsSpan(0, 4).SequenceEqual("RIFF"u8)
                    && header.AsSpan(8, 4).SequenceEqual("WEBP"u8),
                ".pdf" => bytesRead >= 5 && header.AsSpan(0, 5).SequenceEqual("%PDF-"u8),
                _ => false
            };
            if (!signatureMatches)
                return BadRequest(new ProblemDetails
                {
                    Title = "Invalid payment proof",
                    Detail = "The uploaded file content does not match its file type."
                });
        }

        var folder = storagePaths.PaymentProofsDirectory;
        Directory.CreateDirectory(folder);
        var fileName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(folder, fileName);
        await using (var stream = System.IO.File.Create(fullPath))
            await body.File.CopyToAsync(stream, cancellationToken);
        return Ok(await sender.Send(new SubmitPaymentProofCommand(email, referenceCode, fileName,
            body.TransactionReference), cancellationToken));
    }

    /// <summary>Request cancellation of a booking with a traveler-provided reason.</summary>
    [HttpPost("{referenceCode}/cancel")]
    [ProducesResponseType(typeof(CustomerBookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerBookingDto>> Cancel(
        string referenceCode, [FromBody] BookingCancellationBody body, CancellationToken cancellationToken)
    {
        var email = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized();
        return Ok(await sender.Send(new RequestBookingCancellationCommand(email, referenceCode, body.Reason, body.RequestType),
            cancellationToken));
    }

    /// <summary>Look up a booking using the traveler's email and reference code.</summary>
    [HttpGet("lookup")]
    [ProducesResponseType(typeof(BookingDetailsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingDetailsDto>> Lookup(
        [FromQuery] string email, [FromQuery] string referenceCode, CancellationToken cancellationToken)
    {
        var callerEmail = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(callerEmail))
            return Unauthorized();
        var isAdminViewer = User.IsInRole("Administrator") || User.IsInRole("Staff") || User.IsInRole("Viewer");
        if (!isAdminViewer && !string.Equals(email.Trim(), callerEmail.Trim(), StringComparison.OrdinalIgnoreCase))
            return Forbid();
        return Ok(await sender.Send(new LookupBookingQuery(email, referenceCode), cancellationToken));
    }
}

public sealed record PaymentProofUploadBody(IFormFile File, string TransactionReference);
public sealed record BookingCancellationBody(string Reason, string RequestType = "Cancellation");

/// <summary>Submit an authenticated customer's visa assistance inquiry.</summary>
[ApiController]
[Authorize]
[EnableRateLimiting("sensitive")]
[Route("api/visa-inquiries")]
[Produces("application/json")]
public sealed class VisaInquiriesController(ISender sender) : ControllerBase
{
    /// <summary>Create a new visa inquiry.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(AdminVisaInquiryDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateVisaInquiryCommand command, CancellationToken cancellationToken)
    {
        var result = await sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, result);
    }
}

/// <summary>List visa assistance destinations configured in the database.</summary>
[ApiController]
[Route("api/visa-countries")]
[Produces("application/json")]
public sealed class VisaCountriesController(ISender sender) : ControllerBase
{
    /// <summary>Get the available visa assistance country catalog.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<VisaCountryDto>), StatusCodes.Status200OK)]
    public Task<IReadOnlyList<VisaCountryDto>> Get(CancellationToken cancellationToken) =>
        sender.Send(new GetVisaCountriesQuery(), cancellationToken);
}

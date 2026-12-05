using Chaveler.Api.Services;
using Chaveler.Application;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Chaveler.Api.Controllers;

/// <summary>Manage Chaveler bookings, packages, visa inquiries, and admin users.</summary>
[ApiController]
[Authorize(Policy = "AdminWorkspace")]
[Route("api/admin")]
[Produces("application/json")]
public sealed class AdminController(ISender sender, StoragePaths storagePaths) : ControllerBase
{
    /// <summary>Get dashboard totals and recent activity.</summary>
    [HttpGet("dashboard")]
    public Task<AdminDashboardData> Dashboard([FromQuery] string? period, CancellationToken ct) =>
        sender.Send(new GetAdminDashboardQuery(period ?? "30d"), ct);

    /// <summary>List bookings, optionally filtered by status or search text.</summary>
    [HttpGet("bookings")]
    public Task<IReadOnlyList<AdminBookingDto>> Bookings([FromQuery] string? status, [FromQuery] string? search, CancellationToken ct) =>
        sender.Send(new GetAdminBookingsQuery(status, search), ct);

    /// <summary>Get the full manifest and payment details for an admin booking drawer.</summary>
    [HttpGet("bookings/{id:guid}")]
    public Task<AdminBookingDetailsDto> BookingDetails(Guid id, CancellationToken ct) =>
        sender.Send(new GetAdminBookingDetailsQuery(id), ct);

    /// <summary>View the private payment proof for an admin booking.</summary>
    [HttpGet("bookings/{id:guid}/payment-proof")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> PaymentProof(Guid id, CancellationToken ct)
    {
        var details = await sender.Send(new GetAdminBookingDetailsQuery(id), ct);
        var storedFileName = details.Booking.PaymentProofUrl;
        if (string.IsNullOrWhiteSpace(storedFileName) || Path.GetFileName(storedFileName) != storedFileName)
            return NotFound();
        var extension = Path.GetExtension(storedFileName).ToLowerInvariant();
        var contentType = extension switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".pdf" => "application/pdf",
            _ => "application/octet-stream"
        };
        var fullPath = Path.Combine(storagePaths.PaymentProofsDirectory, storedFileName);
        if (!System.IO.File.Exists(fullPath))
            return NotFound();
        return PhysicalFile(fullPath, contentType, enableRangeProcessing: true);
    }

    /// <summary>Change a booking's status.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPatch("bookings/{id:guid}/status")]
    public Task<AdminBookingDto> UpdateBookingStatus(Guid id, [FromBody] UpdateBookingStatusBody body, CancellationToken ct) =>
        sender.Send(new UpdateBookingStatusCommand(id, body.Status), ct);

    /// <summary>Verify submitted payment proof and confirm the booking.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPost("bookings/{id:guid}/verify-payment")]
    public Task<AdminBookingDto> VerifyBookingPayment(Guid id, CancellationToken ct) =>
        sender.Send(new VerifyBookingPaymentCommand(id), ct);

    /// <summary>Reject submitted payment proof and return the booking to pending payment.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPost("bookings/{id:guid}/reject-payment")]
    public Task<AdminBookingDto> RejectBookingPayment(
        Guid id, [FromBody] RejectBookingPaymentBody body, CancellationToken ct) =>
        sender.Send(new RejectBookingPaymentCommand(id, body.Reason), ct);

    /// <summary>Save internal booking coordinator notes.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPut("bookings/{id:guid}/notes")]
    public Task<AdminBookingDto> UpdateBookingNotes(
        Guid id, [FromBody] UpdateBookingNotesBody body, CancellationToken ct) =>
        sender.Send(new UpdateBookingCoordinatorNotesCommand(id, body.Notes), ct);

    /// <summary>List all packages, including drafts.</summary>
    [HttpGet("packages")]
    public Task<IReadOnlyList<AdminPackageDto>> Packages(CancellationToken ct) =>
        sender.Send(new GetAdminPackagesQuery(), ct);

    /// <summary>Create a package and generate a unique slug from its title.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPost("packages")]
    [ProducesResponseType(typeof(AdminPackageDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreatePackage([FromBody] PackageWriteModel package, CancellationToken ct)
    {
        var result = await sender.Send(new CreateTourPackageCommand(package), ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    /// <summary>Update a package.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPut("packages/{id:guid}")]
    public Task<AdminPackageDto> UpdatePackage(Guid id, [FromBody] PackageWriteModel package, CancellationToken ct) =>
        sender.Send(new UpdateTourPackageCommand(id, package), ct);

    /// <summary>Delete a package that has no existing bookings.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpDelete("packages/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeletePackage(Guid id, CancellationToken ct)
    {
        await sender.Send(new DeleteTourPackageCommand(id), ct);
        return NoContent();
    }

    /// <summary>Publish or draft a package.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPatch("packages/{id:guid}/status")]
    public Task<AdminPackageDto> TogglePackageStatus(Guid id, [FromBody] TogglePackageStatusBody? body, CancellationToken ct) =>
        sender.Send(new TogglePackageStatusCommand(id, body?.Status), ct);

    /// <summary>List visa inquiries.</summary>
    [HttpGet("visa-inquiries")]
    public Task<IReadOnlyList<AdminVisaInquiryDto>> VisaInquiries(CancellationToken ct) =>
        sender.Send(new GetAdminVisaInquiriesQuery(), ct);

    /// <summary>Update an inquiry's status and/or priority.</summary>
    [Authorize(Roles = "Administrator,Staff")]
    [HttpPatch("visa-inquiries/{id:guid}")]
    public Task<AdminVisaInquiryDto> UpdateVisaInquiry(Guid id, [FromBody] UpdateVisaInquiryBody body, CancellationToken ct) =>
        sender.Send(body.ToCommand(id), ct);

    /// <summary>List admin users.</summary>
    [Authorize(Roles = "Administrator")]
    [HttpGet("users")]
    public Task<IReadOnlyList<AdminUserDto>> Users(CancellationToken ct) =>
        sender.Send(new GetAdminUsersQuery(), ct);

    /// <summary>Invite a new admin user.</summary>
    [Authorize(Roles = "Administrator")]
    [HttpPost("users/invite")]
    [ProducesResponseType(typeof(AdminUserDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> InviteUser([FromBody] InviteAdminUserCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    /// <summary>Change an admin user's role.</summary>
    [Authorize(Roles = "Administrator")]
    [HttpPatch("users/{id:guid}/role")]
    public Task<AdminUserDto> UpdateUserRole(Guid id, [FromBody] UpdateAdminUserRoleBody body, CancellationToken ct) =>
        sender.Send(new UpdateAdminUserRoleCommand(id, body.Role), ct);

    /// <summary>Remove an admin user, except the last administrator.</summary>
    [Authorize(Roles = "Administrator")]
    [HttpDelete("users/{id:guid}")]
    public async Task<IActionResult> RemoveUser(Guid id, CancellationToken ct)
    {
        await sender.Send(new RemoveAdminUserCommand(id), ct);
        return NoContent();
    }

    /// <summary>Read persisted admin workspace settings.</summary>
    [Authorize(Roles = "Administrator")]
    [HttpGet("settings")]
    public Task<WorkspaceSettingsDto> Settings(CancellationToken ct) =>
        sender.Send(new GetWorkspaceSettingsQuery(), ct);

    /// <summary>Update persisted admin workspace settings.</summary>
    [Authorize(Roles = "Administrator")]
    [HttpPut("settings")]
    public Task<WorkspaceSettingsDto> UpdateSettings(
        [FromBody] UpdateWorkspaceSettingsCommand command,
        CancellationToken ct) => sender.Send(command, ct);
}

public sealed record UpdateBookingStatusBody(string Status);
public sealed record RejectBookingPaymentBody(string Reason);
public sealed record UpdateBookingNotesBody(string Notes);
public sealed record TogglePackageStatusBody(string? Status);
public sealed record UpdateVisaInquiryBody(
    string? Status, string? Priority, string? AssignedSpecialist = null, string? InternalNotes = null,
    bool? PassportReceived = null, bool? BankCertificateReceived = null, bool? ItrReceived = null,
    bool? PhotoReceived = null)
{
    public UpdateVisaInquiryCommand ToCommand(Guid id) =>
        new(id, Status, Priority, AssignedSpecialist, InternalNotes, PassportReceived,
            BankCertificateReceived, ItrReceived, PhotoReceived);
}
public sealed record UpdateAdminUserRoleBody(string Role);

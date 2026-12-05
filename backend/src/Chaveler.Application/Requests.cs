using Chaveler.Domain;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace Chaveler.Application;

public sealed record GetPackagesQuery(string? Category, string? Search, string? Duration, string? Sort)
    : IRequest<IReadOnlyList<TourPackageDto>>;

public sealed class GetPackagesHandler(IApplicationDbContext db) : IRequestHandler<GetPackagesQuery, IReadOnlyList<TourPackageDto>>
{
    public async Task<IReadOnlyList<TourPackageDto>> Handle(GetPackagesQuery request, CancellationToken ct)
    {
        var query = db.TourPackages.AsNoTracking().Where(p => p.Status == PackageStatus.Published);
        if (!string.IsNullOrWhiteSpace(request.Category))
            query = query.Where(p => p.Category.ToString() == request.Category);
        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(p => p.Title.Contains(request.Search) || p.Destination.Contains(request.Search));
        if (!string.IsNullOrWhiteSpace(request.Duration))
            query = query.Where(p => p.Duration.Contains(request.Duration));
        query = request.Sort?.ToLowerInvariant() switch
        {
            "price_asc" => query.OrderBy(p => p.PromoPrice),
            "price_desc" => query.OrderByDescending(p => p.PromoPrice),
            "discount" => query.OrderByDescending(p => p.DiscountPercent),
            _ => query.OrderBy(p => p.Title)
        };
        var packages = await query.ToListAsync(ct);
        return packages.Select(package => package.ToDto()).ToList();
    }
}

public sealed record GetPackageBySlugQuery(string Slug) : IRequest<TourPackageDto>;
public sealed class GetPackageBySlugHandler(IApplicationDbContext db) : IRequestHandler<GetPackageBySlugQuery, TourPackageDto>
{
    public async Task<TourPackageDto> Handle(GetPackageBySlugQuery request, CancellationToken ct)
    {
        var package = await db.TourPackages.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Slug == request.Slug && p.Status == PackageStatus.Published, ct);
        return package?.ToDto() ?? throw new NotFoundException($"Package '{request.Slug}' was not found.");
    }
}

public sealed record PackageAvailabilityDto(DateOnly TravelDate, int MaxSlots, int BookedSlots, int RemainingSlots);
public sealed record GetPackageAvailabilityQuery(string Slug, DateOnly TravelDate) : IRequest<PackageAvailabilityDto>;
public sealed class GetPackageAvailabilityHandler(IApplicationDbContext db)
    : IRequestHandler<GetPackageAvailabilityQuery, PackageAvailabilityDto>
{
    public async Task<PackageAvailabilityDto> Handle(GetPackageAvailabilityQuery request, CancellationToken ct)
    {
        var package = await db.TourPackages.AsNoTracking()
            .FirstOrDefaultAsync(item => item.Slug == request.Slug && item.Status == PackageStatus.Published, ct)
            ?? throw new NotFoundException("Package was not found.");
        var earliestDate = DateOnly.FromDateTime(DateTime.UtcNow.Date.AddDays(package.CutoffDaysBeforeTravel));
        if (request.TravelDate < earliestDate)
            throw new DomainException($"This package must be booked at least {package.CutoffDaysBeforeTravel} days before travel.");
        var booked = await db.BookingItems.Where(item => item.TourPackageId == package.Id
                && item.TravelDate == request.TravelDate && item.Booking.Status != BookingStatus.Cancelled)
            .SumAsync(item => item.Adults + item.Children, ct);
        return new PackageAvailabilityDto(request.TravelDate, package.MaxSlotsPerDate, booked,
            Math.Max(0, package.MaxSlotsPerDate - booked));
    }
}

public sealed record LeadTravelerInput(string Name, string Email, string Phone);
public sealed record PackageReferenceInput(Guid Id);
public sealed record CreateBookingItemInput(PackageReferenceInput Package, DateOnly TravelDate, int Adults, int Children);
public sealed record CreateBookingCommand(
    LeadTravelerInput LeadTraveler, string PaymentMethod, string? PromoCode,
    IReadOnlyList<CreateBookingItemInput> Items, string? SpecialRequests = null,
    string PaymentPlan = "Full Payment", IReadOnlyList<TravelerManifestGuestDto>? TravelerManifest = null) : IRequest<BookingConfirmationDto>;

public sealed class CreateBookingHandler(IApplicationDbContext db, IReferenceCodeGenerator referenceCodes)
    : IRequestHandler<CreateBookingCommand, BookingConfirmationDto>
{
    public Task<BookingConfirmationDto> Handle(CreateBookingCommand request, CancellationToken ct) =>
        db.ExecuteSerializableAsync(async token =>
        {
            var ids = request.Items.Select(item => item.Package.Id).Distinct().ToList();
            var packages = await db.TourPackages.Where(p => ids.Contains(p.Id) && p.Status == PackageStatus.Published)
                .ToDictionaryAsync(p => p.Id, token);
            if (packages.Count != ids.Count)
                throw new DomainException("One or more selected packages are unavailable.");

            foreach (var requestedItem in request.Items)
            {
                var package = packages[requestedItem.Package.Id];
                var requestedPax = requestedItem.Adults + requestedItem.Children;
                if (requestedPax < package.MinPax)
                    throw new DomainException($"{package.Title} requires at least {package.MinPax} travelers.");
                var earliestDate = DateOnly.FromDateTime(DateTime.UtcNow.Date.AddDays(package.CutoffDaysBeforeTravel));
                if (requestedItem.TravelDate < earliestDate)
                    throw new DomainException($"{package.Title} must be booked at least {package.CutoffDaysBeforeTravel} days before travel.");
                var alreadyReserved = await db.BookingItems
                    .Where(item => item.TourPackageId == package.Id && item.TravelDate == requestedItem.TravelDate
                        && item.Booking.Status != BookingStatus.Cancelled)
                    .SumAsync(item => item.Adults + item.Children, token);
                if (alreadyReserved + requestedPax > package.MaxSlotsPerDate)
                    throw new DomainException($"Only {Math.Max(0, package.MaxSlotsPerDate - alreadyReserved)} spaces remain for {requestedItem.TravelDate:yyyy-MM-dd}.");
            }

            var paymentMethod = request.PaymentMethod.Trim().ToLowerInvariant() switch
            {
                "gcash" => PaymentMethod.GCash,
                "maya" => PaymentMethod.Maya,
                "bdo / bpi bank transfer" or "bank transfer" => PaymentMethod.BankTransfer,
                "credit / debit card" or "credit/debit card" or "credit card" => PaymentMethod.CreditDebitCard,
                _ => throw new DomainException("The selected payment method is not supported.")
            };

            var booking = new Booking
            {
                LeadTravelerName = request.LeadTraveler.Name.Trim(),
                LeadTravelerEmail = request.LeadTraveler.Email.Trim().ToLowerInvariant(),
                LeadTravelerPhone = request.LeadTraveler.Phone.Trim(),
                SpecialRequests = request.SpecialRequests?.Trim(),
                PaymentMethod = paymentMethod,
                PromoCode = request.PromoCode?.Trim(),
                TravelerManifest = request.TravelerManifest?.Select(guest => new TravelerManifestEntry
                {
                    Name = guest.Name.Trim(),
                    Age = guest.Age
                }).ToList() ?? [],
                Status = BookingStatus.PendingPayment
            };
            foreach (var requestedItem in request.Items)
            {
                var package = packages[requestedItem.Package.Id];
                var adultPrice = package.PromoPrice;
                var childPrice = Math.Round(adultPrice * 0.5m);
                booking.Items.Add(new BookingItem
                {
                    TourPackageId = package.Id,
                    PackageTitle = package.Title,
                    Destination = Mapping.AdminDestination(package.Destination),
                    TravelDate = requestedItem.TravelDate,
                    Adults = requestedItem.Adults,
                    Children = requestedItem.Children,
                    AdultUnitPrice = adultPrice,
                    ChildUnitPrice = childPrice
                });
            }

            booking.Subtotal = booking.Items.Sum(item => item.Adults * item.AdultUnitPrice + item.Children * item.ChildUnitPrice);
            booking.Discount = booking.PromoCode?.ToUpperInvariant() switch
            {
                "CHAVELER5" => Math.Round(booking.Subtotal * 0.05m, 2),
                "FIRSTTRIP" when booking.Subtotal >= 8000m => 1000m,
                _ => 0m
            };
            booking.TotalAmount = Math.Max(0m, booking.Subtotal - booking.Discount);
            var depositSelected = string.Equals(request.PaymentPlan, "Reservation Deposit", StringComparison.OrdinalIgnoreCase);
            if (depositSelected && packages.Values.Any(package => !package.AllowDepositOption))
                throw new DomainException("A selected package does not allow deposit payments.");
            if (!depositSelected && !string.Equals(request.PaymentPlan, "Full Payment", StringComparison.OrdinalIgnoreCase))
                throw new DomainException("Select Full Payment or Reservation Deposit.");
            booking.IsDepositPayment = depositSelected;
            var depositBeforeDiscount = booking.Items.Sum(item =>
                (item.Adults * item.AdultUnitPrice + item.Children * item.ChildUnitPrice)
                * packages[item.TourPackageId].DepositPercent / 100m);
            var allocatedDiscount = booking.Subtotal == 0 ? 0
                : booking.Discount * depositBeforeDiscount / booking.Subtotal;
            booking.AmountDueNow = depositSelected
                ? Math.Round(Math.Max(0, depositBeforeDiscount - allocatedDiscount), 2)
                : booking.TotalAmount;
            booking.RemainingBalance = booking.TotalAmount - booking.AmountDueNow;
            var now = DateTime.UtcNow;
            for (var attempt = 0; attempt < 5; attempt++)
            {
                var code = referenceCodes.Generate(now);
                if (!await db.Bookings.AnyAsync(b => b.ReferenceCode == code, token))
                {
                    booking.ReferenceCode = code;
                    break;
                }
            }
            if (string.IsNullOrEmpty(booking.ReferenceCode))
                throw new ConflictException("Unable to allocate a unique booking reference. Please retry.");
            await db.Bookings.AddAsync(booking, token);
            await db.SaveChangesAsync(token);
            return new BookingConfirmationDto(booking.ReferenceCode, booking.CreatedAt, DisplayNames.For(booking.Status),
                booking.TotalAmount, booking.AmountDueNow, booking.RemainingBalance);
        }, ct);
}

public sealed record LookupBookingQuery(string Email, string ReferenceCode) : IRequest<BookingDetailsDto>;
public sealed class LookupBookingHandler(IApplicationDbContext db) : IRequestHandler<LookupBookingQuery, BookingDetailsDto>
{
    public async Task<BookingDetailsDto> Handle(LookupBookingQuery request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var booking = await db.Bookings.AsNoTracking().Include(b => b.Items).ThenInclude(item => item.TourPackage)
            .FirstOrDefaultAsync(b => b.LeadTravelerEmail == email && b.ReferenceCode == request.ReferenceCode, ct);
        if (booking is null)
            throw new NotFoundException("No booking matches the supplied email and reference code.");
        var first = booking.Items.FirstOrDefault();
        return new BookingDetailsDto(booking.Id, booking.ReferenceCode,
            first?.PackageTitle ?? "Travel booking", first is null ? "" : Mapping.AdminDestination(first.Destination),
            first?.TravelDate.ToString("yyyy-MM-dd") ?? "", booking.TotalAmount,
            DisplayNames.For(booking.Status), first?.TourPackage.ImageUrl ?? "", booking.LeadTravelerEmail, booking.LeadTravelerName);
    }
}

public sealed record GetCustomerBookingsQuery(string Email) : IRequest<IReadOnlyList<CustomerBookingDto>>;
public sealed class GetCustomerBookingsHandler(IApplicationDbContext db)
    : IRequestHandler<GetCustomerBookingsQuery, IReadOnlyList<CustomerBookingDto>>
{
    public async Task<IReadOnlyList<CustomerBookingDto>> Handle(GetCustomerBookingsQuery request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var bookings = await db.Bookings.AsNoTracking().Include(booking => booking.Items)
            .ThenInclude(item => item.TourPackage)
            .Where(booking => booking.LeadTravelerEmail.ToLower() == email)
            .OrderByDescending(booking => booking.CreatedAt)
            .ToListAsync(ct);

        return bookings.Select(booking =>
        {
            var item = booking.Items.FirstOrDefault();
            return new CustomerBookingDto(
                booking.Id,
                booking.ReferenceCode,
                item?.PackageTitle ?? "Travel booking",
                item is null ? "" : Mapping.AdminDestination(item.Destination),
                item?.TravelDate.ToString("yyyy-MM-dd") ?? "",
                booking.TotalAmount,
                DisplayNames.For(booking.Status),
                item?.TourPackage.ImageUrl ?? "",
                booking.PaidAmount, booking.AmountDueNow, booking.RemainingBalance, booking.VoucherCode,
                booking.PaymentProofUrl, booking.TransactionReference, booking.CancellationReason,
                item?.TourPackage.CancellationPolicy, item?.TourPackage.DepartureCity,
                booking.Items.Sum(line => line.Adults + line.Children), booking.LeadTravelerName,
                booking.RefundableAmount, item?.TourPackage.Inclusions,
                item?.TourPackage.DayByDayItinerary.Select(day =>
                    new PackageItineraryDayDto(day.DayNumber, day.Title, day.Description)).ToList(),
                booking.ChangeRequestType, booking.PaymentMethod.ToString());
        }).ToList();
    }
}

public sealed record CreateVisaInquiryCommand(
    string Name, string Email, string? Phone, string Country, DateOnly? TravelDate, string? Notes,
    string? Purpose = null)
    : IRequest<AdminVisaInquiryDto>;
public sealed class CreateVisaInquiryHandler(IApplicationDbContext db) : IRequestHandler<CreateVisaInquiryCommand, AdminVisaInquiryDto>
{
    public async Task<AdminVisaInquiryDto> Handle(CreateVisaInquiryCommand request, CancellationToken ct)
    {
        var inquiry = new VisaInquiry
        {
            TravelerName = request.Name.Trim(), Email = request.Email.Trim().ToLowerInvariant(), Phone = request.Phone?.Trim(),
            Country = request.Country.Trim(),
            Purpose = string.IsNullOrWhiteSpace(request.Purpose)
                ? VisaPurpose.Tourism
                : DisplayNames.Parse<VisaPurpose>(request.Purpose),
            TravelDate = request.TravelDate, Notes = request.Notes?.Trim(),
            Status = VisaInquiryStatus.New, Priority = VisaPriority.Normal
        };
        await db.VisaInquiries.AddAsync(inquiry, ct);
        await db.SaveChangesAsync(ct);
        return inquiry.ToAdminDto();
    }
}

public sealed record GetVisaCountriesQuery : IRequest<IReadOnlyList<VisaCountryDto>>;
public sealed class GetVisaCountriesHandler(IApplicationDbContext db)
    : IRequestHandler<GetVisaCountriesQuery, IReadOnlyList<VisaCountryDto>>
{
    public async Task<IReadOnlyList<VisaCountryDto>> Handle(GetVisaCountriesQuery request, CancellationToken ct)
    {
        var countries = await db.VisaCountries.AsNoTracking().OrderBy(country => country.Country).ToListAsync(ct);
        return countries.Select(country => country.ToDto()).ToList();
    }
}

public sealed record GetWorkspaceSettingsQuery : IRequest<WorkspaceSettingsDto>;
public sealed class GetWorkspaceSettingsHandler(IApplicationDbContext db)
    : IRequestHandler<GetWorkspaceSettingsQuery, WorkspaceSettingsDto>
{
    public async Task<WorkspaceSettingsDto> Handle(GetWorkspaceSettingsQuery request, CancellationToken ct)
    {
        var settings = await db.WorkspaceSettings.AsNoTracking().FirstOrDefaultAsync(ct);
        return settings?.ToDto() ?? new WorkspaceSettingsDto(
            "Chaveler Travel Co.", "hello@chaveler.ph", "Asia/Manila", true, true, true, false);
    }
}

public sealed record UpdateWorkspaceSettingsCommand(
    string BusinessName,
    string SupportEmail,
    string TimeZone,
    bool RequirePaymentReview,
    bool AutoSendVouchers,
    bool InquiryAlerts,
    bool DailyDigest) : IRequest<WorkspaceSettingsDto>;
public sealed class UpdateWorkspaceSettingsHandler(IApplicationDbContext db)
    : IRequestHandler<UpdateWorkspaceSettingsCommand, WorkspaceSettingsDto>
{
    public async Task<WorkspaceSettingsDto> Handle(UpdateWorkspaceSettingsCommand request, CancellationToken ct)
    {
        var settings = await db.WorkspaceSettings.FirstOrDefaultAsync(ct);
        if (settings is null)
        {
            settings = new WorkspaceSettings();
            await db.WorkspaceSettings.AddAsync(settings, ct);
        }

        settings.BusinessName = request.BusinessName.Trim();
        settings.SupportEmail = request.SupportEmail.Trim().ToLowerInvariant();
        settings.TimeZone = request.TimeZone.Trim();
        settings.RequirePaymentReview = request.RequirePaymentReview;
        settings.AutoSendVouchers = request.AutoSendVouchers;
        settings.InquiryAlerts = request.InquiryAlerts;
        settings.DailyDigest = request.DailyDigest;
        await db.SaveChangesAsync(ct);
        return settings.ToDto();
    }
}

public sealed record GetAdminDashboardQuery(string Period) : IRequest<AdminDashboardData>;
public sealed class GetAdminDashboardHandler(IApplicationDbContext db) : IRequestHandler<GetAdminDashboardQuery, AdminDashboardData>
{
    public async Task<AdminDashboardData> Handle(GetAdminDashboardQuery request, CancellationToken ct)
    {
        var periodDays = request.Period switch
        {
            "7d" => 7,
            "90d" => 90,
            _ => 30
        };
        var now = DateTime.UtcNow;
        var currentStart = now.AddDays(-periodDays);
        var previousStart = currentStart.AddDays(-periodDays);
        var bookings = await db.Bookings.AsNoTracking().Include(b => b.Items)
            .OrderByDescending(b => b.CreatedAt).ToListAsync(ct);
        var packages = await db.TourPackages.AsNoTracking().Include(p => p.BookingItems).ToListAsync(ct);
        var revenueBookings = bookings.Where(b => b.Status is BookingStatus.Confirmed or BookingStatus.Completed).ToList();
        var currentBookings = bookings.Where(b => b.CreatedAt >= currentStart).ToList();
        var previousBookings = bookings.Where(b => b.CreatedAt >= previousStart && b.CreatedAt < currentStart).ToList();
        var revenue = revenueBookings.Where(b => b.CreatedAt >= currentStart).Sum(b => b.PaidAmount);
        var previousRevenue = revenueBookings.Where(b => b.CreatedAt >= previousStart && b.CreatedAt < currentStart).Sum(b => b.PaidAmount);
        var revenueChange = previousRevenue == 0 ? 0 : (revenue - previousRevenue) / previousRevenue * 100;
        var bookingsChange = previousBookings.Count == 0 ? 0 :
            (decimal)(currentBookings.Count - previousBookings.Count) / previousBookings.Count * 100;
        var recent = bookings.Take(5).Select(b => b.ToAdminDto()).ToList();
        var popular = packages.OrderByDescending(p => p.BookingItems.Count).ThenBy(p => p.Title).Take(4)
            .Select(p => p.ToAdminDto(p.BookingItems.Count)).ToList();
        var upcomingDepartures = bookings.Where(booking => booking.Status == BookingStatus.Confirmed)
            .SelectMany(booking => booking.Items.Select(item => (Booking: booking, Item: item)))
            .Where(item => item.Item.TravelDate >= DateOnly.FromDateTime(now.Date)
                && item.Item.TravelDate <= DateOnly.FromDateTime(now.Date.AddDays(7)))
            .OrderBy(item => item.Item.TravelDate).Take(10)
            .Select(item => item.Booking.ToAdminDto()).ToList();
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var monthBookings = bookings.Where(booking => booking.CreatedAt >= monthStart).ToList();
        return new AdminDashboardData(revenue, revenueChange, currentBookings.Count, bookingsChange,
            await db.VisaInquiries.CountAsync(v => v.Status != VisaInquiryStatus.Completed, ct),
            packages.Count(p => p.Status == PackageStatus.Published),
            packages.Count(p => p.Status == PackageStatus.Draft), recent, popular, upcomingDepartures,
            bookings.Count(booking => booking.Status == BookingStatus.PaymentSubmitted),
            await db.VisaInquiries.CountAsync(v => v.Status != VisaInquiryStatus.Completed, ct),
            monthBookings.Where(booking => booking.Status is BookingStatus.Confirmed or BookingStatus.Completed)
                .Sum(booking => booking.PaidAmount), monthBookings.Count);
    }
}

public sealed record GetAdminBookingsQuery(string? Status, string? Search) : IRequest<IReadOnlyList<AdminBookingDto>>;
public sealed class GetAdminBookingsHandler(IApplicationDbContext db) : IRequestHandler<GetAdminBookingsQuery, IReadOnlyList<AdminBookingDto>>
{
    public async Task<IReadOnlyList<AdminBookingDto>> Handle(GetAdminBookingsQuery request, CancellationToken ct)
    {
        var query = db.Bookings.AsNoTracking().Include(b => b.Items).AsQueryable();
        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            var status = DisplayNames.Parse<BookingStatus>(request.Status);
            query = query.Where(b => b.Status == status);
        }
        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(b => b.ReferenceCode.Contains(request.Search) ||
                b.LeadTravelerName.Contains(request.Search) || b.LeadTravelerEmail.Contains(request.Search));
        var results = await query.OrderByDescending(b => b.CreatedAt).ToListAsync(ct);
        return results.Select(b => b.ToAdminDto()).ToList();
    }
}

public sealed record GetAdminBookingDetailsQuery(Guid Id) : IRequest<AdminBookingDetailsDto>;
public sealed class GetAdminBookingDetailsHandler(IApplicationDbContext db)
    : IRequestHandler<GetAdminBookingDetailsQuery, AdminBookingDetailsDto>
{
    public async Task<AdminBookingDetailsDto> Handle(GetAdminBookingDetailsQuery request, CancellationToken ct)
    {
        var booking = await db.Bookings.AsNoTracking().Include(item => item.Items)
            .FirstOrDefaultAsync(item => item.Id == request.Id, ct)
            ?? throw new NotFoundException("Booking was not found.");
        return new AdminBookingDetailsDto(booking.ToAdminDto(), booking.Items.Select(item =>
            new AdminBookingLineDto(item.PackageTitle, item.Destination, item.TravelDate.ToString("yyyy-MM-dd"),
                item.Adults, item.Children, item.AdultUnitPrice, item.ChildUnitPrice)).ToList());
    }
}

public sealed record UpdateBookingStatusCommand(Guid Id, string Status) : IRequest<AdminBookingDto>;
public sealed class UpdateBookingStatusHandler(IApplicationDbContext db) : IRequestHandler<UpdateBookingStatusCommand, AdminBookingDto>
{
    public async Task<AdminBookingDto> Handle(UpdateBookingStatusCommand request, CancellationToken ct)
    {
        var booking = await db.Bookings.Include(b => b.Items).FirstOrDefaultAsync(b => b.Id == request.Id, ct)
            ?? throw new NotFoundException("Booking was not found.");
        var nextStatus = DisplayNames.Parse<BookingStatus>(request.Status);
        if (nextStatus == BookingStatus.Confirmed)
            throw new ConflictException("Verify a submitted payment before confirming the booking.");
        if (nextStatus == BookingStatus.Completed && booking.Status != BookingStatus.Confirmed)
            throw new ConflictException("Only confirmed bookings can be marked completed.");
        if (nextStatus == BookingStatus.Cancelled && booking.Status != BookingStatus.CancellationRequested)
            throw new ConflictException("A cancellation request is required before processing cancellation.");
        booking.Status = nextStatus;
        booking.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return booking.ToAdminDto();
    }
}

public sealed record VerifyBookingPaymentCommand(Guid Id) : IRequest<AdminBookingDto>;
public sealed class VerifyBookingPaymentHandler(IApplicationDbContext db)
    : IRequestHandler<VerifyBookingPaymentCommand, AdminBookingDto>
{
    public async Task<AdminBookingDto> Handle(VerifyBookingPaymentCommand request, CancellationToken ct)
    {
        var booking = await db.Bookings.Include(item => item.Items)
            .FirstOrDefaultAsync(item => item.Id == request.Id, ct)
            ?? throw new NotFoundException("Booking was not found.");
        if (booking.Status != BookingStatus.PaymentSubmitted)
            throw new ConflictException("Only submitted payments can be verified.");
        booking.PaidAmount = booking.AmountDueNow;
        booking.RemainingBalance = Math.Max(0, booking.TotalAmount - booking.PaidAmount);
        booking.Status = BookingStatus.Confirmed;
        booking.VoucherCode ??= $"VCH-{Guid.NewGuid():N}"[..10].ToUpperInvariant();
        await db.SaveChangesAsync(ct);
        return booking.ToAdminDto();
    }
}

public sealed record RejectBookingPaymentCommand(Guid Id, string Reason) : IRequest<AdminBookingDto>;
public sealed class RejectBookingPaymentHandler(IApplicationDbContext db)
    : IRequestHandler<RejectBookingPaymentCommand, AdminBookingDto>
{
    public async Task<AdminBookingDto> Handle(RejectBookingPaymentCommand request, CancellationToken ct)
    {
        var booking = await db.Bookings.Include(item => item.Items)
            .FirstOrDefaultAsync(item => item.Id == request.Id, ct)
            ?? throw new NotFoundException("Booking was not found.");
        if (booking.Status != BookingStatus.PaymentSubmitted)
            throw new ConflictException("Only submitted payments can be rejected.");
        booking.Status = BookingStatus.PendingPayment;
        booking.PaymentProofUrl = null;
        booking.TransactionReference = null;
        booking.CoordinatorNotes = request.Reason.Trim();
        await db.SaveChangesAsync(ct);
        return booking.ToAdminDto();
    }
}

public sealed record UpdateBookingCoordinatorNotesCommand(Guid Id, string Notes) : IRequest<AdminBookingDto>;
public sealed class UpdateBookingCoordinatorNotesHandler(IApplicationDbContext db)
    : IRequestHandler<UpdateBookingCoordinatorNotesCommand, AdminBookingDto>
{
    public async Task<AdminBookingDto> Handle(UpdateBookingCoordinatorNotesCommand request, CancellationToken ct)
    {
        var booking = await db.Bookings.Include(item => item.Items)
            .FirstOrDefaultAsync(item => item.Id == request.Id, ct)
            ?? throw new NotFoundException("Booking was not found.");
        booking.CoordinatorNotes = request.Notes.Trim();
        await db.SaveChangesAsync(ct);
        return booking.ToAdminDto();
    }
}

public sealed record RequestBookingCancellationCommand(
    string Email, string ReferenceCode, string Reason, string RequestType = "Cancellation")
    : IRequest<CustomerBookingDto>;
public sealed class RequestBookingCancellationHandler(IApplicationDbContext db)
    : IRequestHandler<RequestBookingCancellationCommand, CustomerBookingDto>
{
    public async Task<CustomerBookingDto> Handle(RequestBookingCancellationCommand request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var booking = await db.Bookings.Include(item => item.Items).ThenInclude(item => item.TourPackage)
            .FirstOrDefaultAsync(item => item.ReferenceCode == request.ReferenceCode
                && item.LeadTravelerEmail == email, ct)
            ?? throw new NotFoundException("Booking was not found.");
        if (booking.Status is BookingStatus.Cancelled or BookingStatus.Completed
            or BookingStatus.CancellationRequested or BookingStatus.DateChangeRequested)
            throw new ConflictException("This booking can no longer be cancelled.");
        var today = DateOnly.FromDateTime(DateTime.UtcNow.Date);
        booking.RefundableAmount = request.RequestType == "Cancellation" && booking.TotalAmount > 0
            ? Math.Round(booking.Items.Sum(item =>
            {
                var itemAmount = item.Adults * item.AdultUnitPrice + item.Children * item.ChildUnitPrice;
                var allocatedPaid = booking.PaidAmount * itemAmount / booking.TotalAmount;
                var daysUntilTravel = item.TravelDate.DayNumber - today.DayNumber;
                var refundPercent = CancellationRefundCalculator.GetRefundPercent(
                    item.TourPackage.CancellationPolicy, daysUntilTravel);
                return allocatedPaid * refundPercent / 100m;
            }), 2)
            : 0m;
        booking.CancellationReason = request.Reason.Trim();
        booking.ChangeRequestType = request.RequestType;
        booking.Status = request.RequestType == "Date Change"
            ? BookingStatus.DateChangeRequested : BookingStatus.CancellationRequested;
        await db.SaveChangesAsync(ct);
        var line = booking.Items.First();
        return new CustomerBookingDto(booking.Id, booking.ReferenceCode, line.PackageTitle, line.Destination,
            line.TravelDate.ToString("yyyy-MM-dd"), booking.TotalAmount, DisplayNames.For(booking.Status),
            line.TourPackage.ImageUrl, booking.PaidAmount, booking.AmountDueNow, booking.RemainingBalance,
            booking.VoucherCode, booking.PaymentProofUrl, booking.TransactionReference, booking.CancellationReason,
            line.TourPackage.CancellationPolicy, line.TourPackage.DepartureCity,
            booking.Items.Sum(item => item.Adults + item.Children), booking.LeadTravelerName,
            booking.RefundableAmount, line.TourPackage.Inclusions,
            line.TourPackage.DayByDayItinerary.Select(day =>
                new PackageItineraryDayDto(day.DayNumber, day.Title, day.Description)).ToList(),
            booking.ChangeRequestType, booking.PaymentMethod.ToString());
    }
}

internal static class CancellationRefundCalculator
{
    public static decimal GetRefundPercent(string? policy, int daysUntilTravel)
    {
        if (daysUntilTravel < 0 || policy?.Contains("non-refundable", StringComparison.OrdinalIgnoreCase) == true)
            return 0m;
        if (!string.IsNullOrWhiteSpace(policy))
        {
            var freeCancellation = Regex.Match(policy,
                @"free\s+cancellation\s+(?:up\s+to\s+)?(\d+)\s+days?\s+before",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
            if (freeCancellation.Success
                && daysUntilTravel >= int.Parse(freeCancellation.Groups[1].Value))
                return 100m;
            var feeWindow = Regex.Match(policy,
                @"(\d{1,3})%\s*(?:cancellation\s*)?fee\s*within\s*(\d+)\s*[-–]\s*(\d+)\s*days?",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
            if (feeWindow.Success && daysUntilTravel >= int.Parse(feeWindow.Groups[2].Value)
                && daysUntilTravel <= int.Parse(feeWindow.Groups[3].Value))
                return Math.Max(0m, 100m - int.Parse(feeWindow.Groups[1].Value));
        }
        return daysUntilTravel >= 7 ? 100m : daysUntilTravel >= 3 ? 50m : 0m;
    }
}

public sealed record SubmitPaymentProofCommand(string Email, string ReferenceCode, string FileUrl, string TransactionReference)
    : IRequest<CustomerBookingDto>;
public sealed class SubmitPaymentProofHandler(IApplicationDbContext db)
    : IRequestHandler<SubmitPaymentProofCommand, CustomerBookingDto>
{
    public async Task<CustomerBookingDto> Handle(SubmitPaymentProofCommand request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var booking = await db.Bookings.Include(item => item.Items).ThenInclude(item => item.TourPackage)
            .FirstOrDefaultAsync(item => item.ReferenceCode == request.ReferenceCode
                && item.LeadTravelerEmail == email, ct)
            ?? throw new NotFoundException("Booking was not found.");
        if (booking.Status != BookingStatus.PendingPayment)
            throw new ConflictException("Payment proof can only be submitted for a pending-payment booking.");
        booking.PaymentProofUrl = request.FileUrl;
        booking.TransactionReference = request.TransactionReference.Trim();
        booking.Status = BookingStatus.PaymentSubmitted;
        await db.SaveChangesAsync(ct);
        var line = booking.Items.First();
        return new CustomerBookingDto(booking.Id, booking.ReferenceCode, line.PackageTitle, line.Destination,
            line.TravelDate.ToString("yyyy-MM-dd"), booking.TotalAmount, DisplayNames.For(booking.Status),
            line.TourPackage.ImageUrl, booking.PaidAmount, booking.AmountDueNow, booking.RemainingBalance,
            booking.VoucherCode, booking.PaymentProofUrl, booking.TransactionReference, booking.CancellationReason,
            line.TourPackage.CancellationPolicy, line.TourPackage.DepartureCity,
            booking.Items.Sum(item => item.Adults + item.Children), booking.LeadTravelerName,
            booking.RefundableAmount, line.TourPackage.Inclusions,
            line.TourPackage.DayByDayItinerary.Select(day =>
                new PackageItineraryDayDto(day.DayNumber, day.Title, day.Description)).ToList(),
            booking.ChangeRequestType, booking.PaymentMethod.ToString());
    }
}

public sealed record GetAdminPackagesQuery : IRequest<IReadOnlyList<AdminPackageDto>>;
public sealed class GetAdminPackagesHandler(IApplicationDbContext db) : IRequestHandler<GetAdminPackagesQuery, IReadOnlyList<AdminPackageDto>>
{
    public async Task<IReadOnlyList<AdminPackageDto>> Handle(GetAdminPackagesQuery request, CancellationToken ct)
    {
        var packages = await db.TourPackages.AsNoTracking().Include(p => p.BookingItems)
            .OrderBy(p => p.Title).ToListAsync(ct);
        return packages.Select(p => p.ToAdminDto(p.BookingItems.Count)).ToList();
    }
}

public sealed record PackageWriteModel(
    string Title, string Destination, string Category, string Duration, int Days, int Nights,
    decimal OriginalPrice, decimal PromoPrice, int DiscountPercent, string ImageUrl, string Tag,
    string ShortDescription, IReadOnlyList<string> Highlights, IReadOnlyList<string> Inclusions,
    IReadOnlyList<string> Exclusions, IReadOnlyList<ItineraryDayDto> Itinerary, string Status,
    string DepartureCity = "Manila (MNL)", int MinPax = 1, int MaxSlotsPerDate = 20,
    int CutoffDaysBeforeTravel = 3, IReadOnlyList<PackageItineraryDayDto>? DayByDayItinerary = null,
    string CancellationPolicy = "", bool AllowDepositOption = true, int DepositPercent = 30);
public sealed record CreateTourPackageCommand(PackageWriteModel Package) : IRequest<AdminPackageDto>;
public sealed record UpdateTourPackageCommand(Guid Id, PackageWriteModel Package) : IRequest<AdminPackageDto>;
public sealed record TogglePackageStatusCommand(Guid Id, string? Status) : IRequest<AdminPackageDto>;

public static class PackageWriter
{
    public static void Apply(TourPackage entity, PackageWriteModel input, string slug)
    {
        entity.Slug = slug;
        entity.Title = input.Title.Trim();
        entity.Destination = input.Destination.Trim();
        entity.Category = DisplayNames.Parse<PackageCategory>(input.Category);
        entity.Duration = input.Duration.Trim();
        entity.Days = input.Days;
        entity.Nights = input.Nights;
        entity.OriginalPrice = input.OriginalPrice;
        entity.PromoPrice = input.PromoPrice;
        entity.DiscountPercent = input.DiscountPercent;
        entity.ImageUrl = input.ImageUrl.Trim();
        entity.Tag = input.Tag.Trim();
        entity.ShortDescription = input.ShortDescription.Trim();
        entity.DepartureCity = input.DepartureCity.Trim();
        entity.MinPax = input.MinPax;
        entity.MaxSlotsPerDate = input.MaxSlotsPerDate;
        entity.CutoffDaysBeforeTravel = input.CutoffDaysBeforeTravel;
        entity.DayByDayItinerary = input.DayByDayItinerary?.Select(day => new PackageItineraryDay
        {
            DayNumber = day.DayNumber,
            Title = day.Title.Trim(),
            Description = day.Description.Trim()
        }).ToList() ?? [];
        entity.CancellationPolicy = input.CancellationPolicy.Trim();
        entity.AllowDepositOption = input.AllowDepositOption;
        entity.DepositPercent = input.DepositPercent;
        entity.Highlights = input.Highlights.ToList();
        entity.Inclusions = input.Inclusions.ToList();
        entity.Exclusions = input.Exclusions.ToList();
        entity.Itinerary = input.Itinerary.Select(day => new ItineraryDay { Day = day.Day, Title = day.Title, Activities = day.Activities.ToList() }).ToList();
        entity.Status = DisplayNames.Parse<PackageStatus>(input.Status);
        entity.UpdatedAt = DateTime.UtcNow;
    }

    public static string Slugify(string title)
    {
        var chars = title.ToLowerInvariant().Select(c => char.IsLetterOrDigit(c) ? c : '-').ToArray();
        return string.Join('-', new string(chars).Split('-', StringSplitOptions.RemoveEmptyEntries));
    }
}

public sealed class CreateTourPackageHandler(IApplicationDbContext db) : IRequestHandler<CreateTourPackageCommand, AdminPackageDto>
{
    public async Task<AdminPackageDto> Handle(CreateTourPackageCommand request, CancellationToken ct)
    {
        var slugBase = PackageWriter.Slugify(request.Package.Title);
        var slug = slugBase;
        for (var suffix = 2; await db.TourPackages.AnyAsync(p => p.Slug == slug, ct); suffix++)
            slug = $"{slugBase}-{suffix}";
        var entity = new TourPackage();
        PackageWriter.Apply(entity, request.Package, slug);
        await db.TourPackages.AddAsync(entity, ct);
        await db.SaveChangesAsync(ct);
        return entity.ToAdminDto();
    }
}

public sealed class UpdateTourPackageHandler(
    IApplicationDbContext db,
    IUploadedImageCleanup imageCleanup) : IRequestHandler<UpdateTourPackageCommand, AdminPackageDto>
{
    public async Task<AdminPackageDto> Handle(UpdateTourPackageCommand request, CancellationToken ct)
    {
        var entity = await db.TourPackages.Include(p => p.BookingItems).FirstOrDefaultAsync(p => p.Id == request.Id, ct)
            ?? throw new NotFoundException("Package was not found.");
        var slugBase = PackageWriter.Slugify(request.Package.Title);
        var slug = slugBase;
        for (var suffix = 2; await db.TourPackages.AnyAsync(p => p.Id != entity.Id && p.Slug == slug, ct); suffix++)
            slug = $"{slugBase}-{suffix}";
        var oldImageUrl = entity.ImageUrl;
        PackageWriter.Apply(entity, request.Package, slug);
        await db.SaveChangesAsync(ct);
        if (!string.Equals(oldImageUrl, entity.ImageUrl, StringComparison.Ordinal))
            await imageCleanup.DeletePackageImageIfLocalAsync(oldImageUrl, ct);
        return entity.ToAdminDto(entity.BookingItems.Count);
    }
}

public sealed record DeleteTourPackageCommand(Guid Id) : IRequest;

public sealed class DeleteTourPackageHandler(
    IApplicationDbContext db,
    IUploadedImageCleanup imageCleanup) : IRequestHandler<DeleteTourPackageCommand>
{
    public async Task Handle(DeleteTourPackageCommand request, CancellationToken ct)
    {
        var entity = await db.TourPackages.Include(p => p.BookingItems)
            .FirstOrDefaultAsync(p => p.Id == request.Id, ct)
            ?? throw new NotFoundException("Package was not found.");
        if (entity.BookingItems.Count > 0)
            throw new ConflictException("A package with existing bookings cannot be deleted.");

        var imageUrl = entity.ImageUrl;
        db.TourPackages.Remove(entity);
        await db.SaveChangesAsync(ct);
        await imageCleanup.DeletePackageImageIfLocalAsync(imageUrl, ct);
    }
}

public sealed class TogglePackageStatusHandler(IApplicationDbContext db) : IRequestHandler<TogglePackageStatusCommand, AdminPackageDto>
{
    public async Task<AdminPackageDto> Handle(TogglePackageStatusCommand request, CancellationToken ct)
    {
        var package = await db.TourPackages.Include(p => p.BookingItems).FirstOrDefaultAsync(p => p.Id == request.Id, ct)
            ?? throw new NotFoundException("Package was not found.");
        package.Status = string.IsNullOrWhiteSpace(request.Status)
            ? package.Status == PackageStatus.Published ? PackageStatus.Draft : PackageStatus.Published
            : DisplayNames.Parse<PackageStatus>(request.Status);
        package.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return package.ToAdminDto(package.BookingItems.Count);
    }
}

public sealed record GetAdminVisaInquiriesQuery : IRequest<IReadOnlyList<AdminVisaInquiryDto>>;
public sealed class GetAdminVisaInquiriesHandler(IApplicationDbContext db) : IRequestHandler<GetAdminVisaInquiriesQuery, IReadOnlyList<AdminVisaInquiryDto>>
{
    public async Task<IReadOnlyList<AdminVisaInquiryDto>> Handle(GetAdminVisaInquiriesQuery request, CancellationToken ct)
    {
        var list = await db.VisaInquiries.AsNoTracking().OrderByDescending(v => v.CreatedAt).ToListAsync(ct);
        return list.Select(v => v.ToAdminDto()).ToList();
    }
}

public sealed record UpdateVisaInquiryCommand(
    Guid Id, string? Status, string? Priority, string? AssignedSpecialist = null,
    string? InternalNotes = null, bool? PassportReceived = null,
    bool? BankCertificateReceived = null, bool? ItrReceived = null, bool? PhotoReceived = null)
    : IRequest<AdminVisaInquiryDto>;
public sealed class UpdateVisaInquiryHandler(IApplicationDbContext db) : IRequestHandler<UpdateVisaInquiryCommand, AdminVisaInquiryDto>
{
    public async Task<AdminVisaInquiryDto> Handle(UpdateVisaInquiryCommand request, CancellationToken ct)
    {
        var inquiry = await db.VisaInquiries.FirstOrDefaultAsync(v => v.Id == request.Id, ct)
            ?? throw new NotFoundException("Visa inquiry was not found.");
        if (!string.IsNullOrWhiteSpace(request.Status)) inquiry.Status = DisplayNames.Parse<VisaInquiryStatus>(request.Status);
        if (!string.IsNullOrWhiteSpace(request.Priority)) inquiry.Priority = DisplayNames.Parse<VisaPriority>(request.Priority);
        if (request.AssignedSpecialist is not null) inquiry.AssignedSpecialist = request.AssignedSpecialist.Trim();
        if (request.InternalNotes is not null) inquiry.InternalNotes = request.InternalNotes.Trim();
        if (request.PassportReceived.HasValue) inquiry.PassportReceived = request.PassportReceived.Value;
        if (request.BankCertificateReceived.HasValue) inquiry.BankCertificateReceived = request.BankCertificateReceived.Value;
        if (request.ItrReceived.HasValue) inquiry.ItrReceived = request.ItrReceived.Value;
        if (request.PhotoReceived.HasValue) inquiry.PhotoReceived = request.PhotoReceived.Value;
        inquiry.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return inquiry.ToAdminDto();
    }
}

public sealed record GetAdminUsersQuery : IRequest<IReadOnlyList<AdminUserDto>>;
public sealed class GetAdminUsersHandler(IApplicationDbContext db) : IRequestHandler<GetAdminUsersQuery, IReadOnlyList<AdminUserDto>>
{
    public async Task<IReadOnlyList<AdminUserDto>> Handle(GetAdminUsersQuery request, CancellationToken ct)
    {
        var users = await db.AdminUsers.AsNoTracking().OrderBy(u => u.Name).ToListAsync(ct);
        return users.Select(u => u.ToAdminDto()).ToList();
    }
}

public sealed record InviteAdminUserCommand(string Name, string Email, string Role) : IRequest<AdminUserDto>;
public sealed class InviteAdminUserHandler(IApplicationDbContext db) : IRequestHandler<InviteAdminUserCommand, AdminUserDto>
{
    public async Task<AdminUserDto> Handle(InviteAdminUserCommand request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.AdminUsers.AnyAsync(u => u.Email == email, ct))
            throw new ConflictException("A user with this email already exists.");
        var user = new AdminUser { Name = request.Name.Trim(), Email = email, Role = DisplayNames.Parse<AdminRole>(request.Role), Status = AdminUserStatus.Invited };
        await db.AdminUsers.AddAsync(user, ct);
        await db.SaveChangesAsync(ct);
        return user.ToAdminDto();
    }
}

public sealed record UpdateAdminUserRoleCommand(Guid Id, string Role) : IRequest<AdminUserDto>;
public sealed class UpdateAdminUserRoleHandler(IApplicationDbContext db) : IRequestHandler<UpdateAdminUserRoleCommand, AdminUserDto>
{
    public async Task<AdminUserDto> Handle(UpdateAdminUserRoleCommand request, CancellationToken ct)
    {
        var user = await db.AdminUsers.FirstOrDefaultAsync(u => u.Id == request.Id, ct)
            ?? throw new NotFoundException("Admin user was not found.");
        user.Role = DisplayNames.Parse<AdminRole>(request.Role);
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return user.ToAdminDto();
    }
}

public sealed record RemoveAdminUserCommand(Guid Id) : IRequest;
public sealed class RemoveAdminUserHandler(IApplicationDbContext db) : IRequestHandler<RemoveAdminUserCommand>
{
    public async Task Handle(RemoveAdminUserCommand request, CancellationToken ct)
    {
        var user = await db.AdminUsers.FirstOrDefaultAsync(u => u.Id == request.Id, ct)
            ?? throw new NotFoundException("Admin user was not found.");
        if (user.Role == AdminRole.Administrator &&
            await db.AdminUsers.CountAsync(u => u.Role == AdminRole.Administrator, ct) <= 1)
            throw new ConflictException("The last Administrator cannot be removed.");
        db.AdminUsers.Remove(user);
        await db.SaveChangesAsync(ct);
    }
}

public sealed record HitPayBookingCheckoutTarget(
    string ReferenceCode,
    string HitPayReferenceNumber,
    decimal AmountToCharge,
    string LeadTravelerName,
    string LeadTravelerEmail,
    string SummaryTitle,
    bool IsBalancePayment);

public sealed record GetBookingForHitPayCheckoutQuery(string Email, string ReferenceCode)
    : IRequest<HitPayBookingCheckoutTarget>;

public sealed class GetBookingForHitPayCheckoutHandler(IApplicationDbContext db)
    : IRequestHandler<GetBookingForHitPayCheckoutQuery, HitPayBookingCheckoutTarget>
{
    public async Task<HitPayBookingCheckoutTarget> Handle(GetBookingForHitPayCheckoutQuery request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var booking = await db.Bookings.AsNoTracking()
            .Include(b => b.Items)
            .FirstOrDefaultAsync(b => b.ReferenceCode == request.ReferenceCode && b.LeadTravelerEmail == email, ct)
            ?? throw new NotFoundException("Booking was not found.");

        var firstTitle = booking.Items.FirstOrDefault()?.PackageTitle ?? "Chaveler Trip";
        if (booking.Status is BookingStatus.PendingPayment or BookingStatus.PaymentSubmitted)
        {
            if (booking.AmountDueNow <= 0)
                throw new ConflictException("This booking does not have a balance due.");
            return new HitPayBookingCheckoutTarget(
                booking.ReferenceCode,
                booking.ReferenceCode,
                booking.AmountDueNow,
                booking.LeadTravelerName,
                booking.LeadTravelerEmail,
                firstTitle,
                IsBalancePayment: false);
        }

        if (booking.Status == BookingStatus.Confirmed && booking.RemainingBalance > 0)
        {
            return new HitPayBookingCheckoutTarget(
                booking.ReferenceCode,
                $"{booking.ReferenceCode}-BAL",
                booking.RemainingBalance,
                booking.LeadTravelerName,
                booking.LeadTravelerEmail,
                $"{firstTitle} (Remaining balance)",
                IsBalancePayment: true);
        }

        throw new ConflictException("This booking is not eligible for online payment.");
    }
}

public sealed record CompleteHitPayPaymentCommand(
    string ReferenceNumber,
    string PaymentReference,
    decimal PaidAmount,
    string Currency) : IRequest<bool>;

public sealed class CompleteHitPayPaymentHandler(IApplicationDbContext db)
    : IRequestHandler<CompleteHitPayPaymentCommand, bool>
{
    public Task<bool> Handle(CompleteHitPayPaymentCommand request, CancellationToken ct) =>
        db.ExecuteSerializableAsync(async token =>
        {
            var rawRef = request.ReferenceNumber.Trim();
            var isBalancePayment = rawRef.EndsWith("-BAL", StringComparison.OrdinalIgnoreCase);
            var bookingRef = isBalancePayment ? rawRef[..^4] : rawRef;

            var booking = await db.Bookings
                .Include(b => b.Items)
                .FirstOrDefaultAsync(b => b.ReferenceCode == bookingRef, token);
            if (booking is null)
                return false;

            if (booking.Status is BookingStatus.Cancelled or BookingStatus.Completed)
                return true;

            if (isBalancePayment && booking.Status == BookingStatus.Confirmed)
            {
                if (booking.RemainingBalance <= 0)
                    return true;
                if (Math.Abs(request.PaidAmount - booking.RemainingBalance) > 0.01m)
                    throw new DomainException("Paid amount does not match the remaining booking balance.");

                booking.PaidAmount = booking.TotalAmount;
                booking.RemainingBalance = 0m;
                booking.TransactionReference = request.PaymentReference;
                booking.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(token);
                return true;
            }

            if (booking.Status == BookingStatus.Confirmed)
                return true;

            if (booking.Status is not (BookingStatus.PendingPayment or BookingStatus.PaymentSubmitted or BookingStatus.NeedsReview))
                return true;

            if (Math.Abs(request.PaidAmount - booking.AmountDueNow) > 0.01m)
                throw new DomainException("Paid amount does not match the booking amount due.");

            booking.PaidAmount = booking.AmountDueNow;
            booking.RemainingBalance = Math.Max(0m, booking.TotalAmount - booking.PaidAmount);
            booking.Status = BookingStatus.Confirmed;
            booking.VoucherCode ??= $"VCH-{Guid.NewGuid():N}"[..10].ToUpperInvariant();
            booking.TransactionReference = request.PaymentReference;
            booking.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(token);
            return true;
        }, ct);
}

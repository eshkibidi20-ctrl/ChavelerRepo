using Chaveler.Domain;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Chaveler.Application;

public interface IApplicationDbContext
{
    DbSet<TourPackage> TourPackages { get; }
    DbSet<Booking> Bookings { get; }
    DbSet<BookingItem> BookingItems { get; }
    DbSet<VisaInquiry> VisaInquiries { get; }
    DbSet<VisaCountry> VisaCountries { get; }
    DbSet<AdminUser> AdminUsers { get; }
    DbSet<WorkspaceSettings> WorkspaceSettings { get; }
    Task<int> SaveChangesAsync(CancellationToken cancellationToken);
    Task<T> ExecuteSerializableAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken cancellationToken);
}

public interface IUploadedImageCleanup
{
    Task DeletePackageImageIfLocalAsync(string? imageUrl, CancellationToken cancellationToken);
}

public interface IReferenceCodeGenerator
{
    string Generate(DateTime utcNow);
}

public sealed class ReferenceCodeGenerator : IReferenceCodeGenerator
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    public string Generate(DateTime utcNow)
    {
        Span<byte> bytes = stackalloc byte[4];
        System.Security.Cryptography.RandomNumberGenerator.Fill(bytes);
        var suffix = string.Concat(bytes.ToArray().Select(value => Alphabet[value % Alphabet.Length]));
        return $"CHV-{utcNow:yyMMdd}-{suffix}";
    }
}

public sealed record ItineraryDayDto(int Day, string Title, IReadOnlyList<string> Activities);
public sealed record PackageItineraryDayDto(int DayNumber, string Title, string Description);
public sealed record TravelerManifestGuestDto(string Name, int? Age);
public sealed record TourPackageDto(
    Guid Id, string Slug, string Title, string Destination, string Category,
    string Duration, int Days, int Nights, decimal RegularPrice, decimal PromoPrice,
    int DiscountPercent, string ImageUrl, string Tag, string ShortDescription,
    IReadOnlyList<string> Highlights, IReadOnlyList<string> Inclusions,
    IReadOnlyList<string> Exclusions, IReadOnlyList<ItineraryDayDto> Itinerary, string Status,
    string DepartureCity, int MinPax, int MaxSlotsPerDate, int CutoffDaysBeforeTravel,
    IReadOnlyList<PackageItineraryDayDto> DayByDayItinerary, string CancellationPolicy,
    bool AllowDepositOption, int DepositPercent);
public sealed record BookingConfirmationDto(
    string ReferenceCode, DateTime CreatedAt, string Status, decimal Total,
    decimal AmountDueNow = 0, decimal RemainingBalance = 0);
public sealed record BookingDetailsDto(
    Guid Id, string ReferenceCode, string Title, string Destination, string Date,
    decimal Amount, string Status, string ImageUrl, string Email, string Traveler);
public sealed record CustomerBookingDto(
    Guid Id, string ReferenceCode, string Title, string Destination, string Date,
    decimal Amount, string Status, string ImageUrl, decimal PaidAmount = 0,
    decimal AmountDueNow = 0, decimal RemainingBalance = 0, string? VoucherCode = null,
    string? PaymentProofUrl = null, string? TransactionReference = null,
    string? CancellationReason = null, string? CancellationPolicy = null,
    string? DepartureCity = null, int GuestCount = 0, string LeadTraveler = "",
    decimal RefundableAmount = 0, IReadOnlyList<string>? Inclusions = null,
    IReadOnlyList<PackageItineraryDayDto>? Itinerary = null, string? ChangeRequestType = null,
    string? PaymentMethod = null);
public sealed record AdminBookingDto(
    Guid Id, string ReferenceCode, string Traveler, string Email, string PackageTitle,
    string Destination, string TravelDate, int Guests, decimal Amount, string Status, DateTime CreatedAt,
    decimal PaidAmount = 0, decimal RemainingBalance = 0, decimal AmountDueNow = 0,
    string? VoucherCode = null, string? PaymentProofUrl = null, string? TransactionReference = null,
    string? CoordinatorNotes = null, IReadOnlyList<TravelerManifestGuestDto>? TravelerManifest = null,
    string? PaymentMethod = null, string? CancellationReason = null, string? ChangeRequestType = null,
    string? LeadTravelerPhone = null, decimal RefundableAmount = 0);
public sealed record AdminBookingDetailsDto(
    AdminBookingDto Booking, IReadOnlyList<AdminBookingLineDto> Items);
public sealed record AdminBookingLineDto(
    string PackageTitle, string Destination, string TravelDate, int Adults, int Children,
    decimal AdultUnitPrice, decimal ChildUnitPrice);
public sealed record AdminPackageDto(
    Guid Id, string Title, string Destination, string Category, string Duration,
    decimal Price, int Bookings, string Status, DateTime UpdatedAt,
    string ImageUrl, string ShortDescription, decimal OriginalPrice,
    int Days, int Nights, int DiscountPercent, string Tag,
    IReadOnlyList<string> Highlights, IReadOnlyList<string> Inclusions,
    IReadOnlyList<string> Exclusions, IReadOnlyList<ItineraryDayDto> Itinerary,
    string DepartureCity = "Manila (MNL)", int MinPax = 1, int MaxSlotsPerDate = 20,
    int CutoffDaysBeforeTravel = 3, IReadOnlyList<PackageItineraryDayDto>? DayByDayItinerary = null,
    string CancellationPolicy = "", bool AllowDepositOption = true, int DepositPercent = 30);
public sealed record AdminVisaInquiryDto(
    Guid Id, string Traveler, string Country, string Purpose, string Email, DateTime SubmittedAt,
    string Status, string Priority, string? AssignedSpecialist = null, string? InternalNotes = null,
    bool PassportReceived = false, bool BankCertificateReceived = false, bool ItrReceived = false,
    bool PhotoReceived = false);
public sealed record AdminUserDto(
    Guid Id, string Name, string Email, string Role, string Status, DateTime? LastActive);
public sealed record VisaCountryDto(
    string Id, string Country, string Flag, string ProcessingDays, decimal Fee,
    IReadOnlyList<string> Documents, string Tone);
public sealed record WorkspaceSettingsDto(
    string BusinessName, string SupportEmail, string TimeZone,
    bool RequirePaymentReview, bool AutoSendVouchers, bool InquiryAlerts, bool DailyDigest);
public sealed record AdminDashboardData(
    decimal TotalRevenue, decimal RevenueChange, int Bookings, decimal BookingsChange,
    int PendingInquiries, int ActivePackages, int DraftPackages, IReadOnlyList<AdminBookingDto> RecentBookings,
    IReadOnlyList<AdminPackageDto> PopularPackages, IReadOnlyList<AdminBookingDto>? UpcomingDepartures = null,
    int PaymentsAwaitingVerification = 0, int PendingVisaCases = 0,
    decimal MonthlyRevenue = 0, int MonthlyBookings = 0);

public static class DisplayNames
{
    public static string For(BookingStatus value) => value switch
    {
        BookingStatus.PendingPayment => "Pending Payment",
        BookingStatus.PaymentSubmitted => "Payment Submitted",
        BookingStatus.NeedsReview => "Needs Review",
        BookingStatus.CancellationRequested => "Cancellation Requested",
        BookingStatus.DateChangeRequested => "Date Change Requested",
        _ => value.ToString()
    };

    public static string For(VisaInquiryStatus value) => value switch
    {
        VisaInquiryStatus.InProgress => "In Progress",
        VisaInquiryStatus.DocumentsReviewing => "Documents Reviewing",
        VisaInquiryStatus.LodgedAtEmbassy => "Lodged at Embassy",
        _ => value.ToString()
    };
    public static string For(VisaPurpose value) => value == VisaPurpose.VisitingRelatives ? "Visiting relatives" : value.ToString();

    public static T Parse<T>(string value) where T : struct, Enum
    {
        var normalized = new string(value.Where(char.IsLetterOrDigit).ToArray());
        foreach (var name in Enum.GetNames<T>())
            if (string.Equals(new string(name.Where(char.IsLetterOrDigit).ToArray()), normalized, StringComparison.OrdinalIgnoreCase))
                return Enum.Parse<T>(name);
        throw new DomainException($"'{value}' is not a valid {typeof(T).Name}.");
    }
}

public static class Mapping
{
    public static string AdminDestination(string destination) => destination switch
    {
        "Bali" => "Bali, Indonesia",
        "Palawan" => "Palawan, Philippines",
        "Coron" => "Coron, Philippines",
        "Taipei" => "Taipei, Taiwan",
        "Bohol" => "Bohol, Philippines",
        "Siargao" => "Siargao, Philippines",
        "Davao" => "Davao, Philippines",
        "Kuala Lumpur" => "Kuala Lumpur, Malaysia",
        "Kota Kinabalu" => "Kota Kinabalu, Malaysia",
        "Zamboanga" => "Zamboanga, Philippines",
        "El Nido" => "El Nido, Philippines",
        _ => destination
    };

    public static TourPackageDto ToDto(this TourPackage entity) => new(
        entity.Id, entity.Slug, entity.Title, entity.Destination, entity.Category.ToString(),
        entity.Duration, entity.Days, entity.Nights, entity.OriginalPrice, entity.PromoPrice,
        entity.DiscountPercent, entity.ImageUrl, entity.Tag, entity.ShortDescription,
        entity.Highlights, entity.Inclusions, entity.Exclusions,
        entity.Itinerary.Select(day => new ItineraryDayDto(day.Day, day.Title, day.Activities)).ToList(),
        entity.Status.ToString(), entity.DepartureCity, entity.MinPax, entity.MaxSlotsPerDate,
        entity.CutoffDaysBeforeTravel,
        entity.DayByDayItinerary.Select(day =>
            new PackageItineraryDayDto(day.DayNumber, day.Title, day.Description)).ToList(),
        entity.CancellationPolicy,
        entity.AllowDepositOption, entity.DepositPercent);

    public static AdminPackageDto ToAdminDto(this TourPackage entity, int bookings = 0) => new(
        entity.Id, entity.Title, AdminDestination(entity.Destination), entity.Category.ToString(), entity.Duration,
        entity.PromoPrice, bookings, entity.Status.ToString(), entity.UpdatedAt,
        entity.ImageUrl, entity.ShortDescription, entity.OriginalPrice,
        entity.Days, entity.Nights, entity.DiscountPercent, entity.Tag,
        entity.Highlights, entity.Inclusions, entity.Exclusions,
        entity.Itinerary.Select(day => new ItineraryDayDto(day.Day, day.Title, day.Activities)).ToList(),
        entity.DepartureCity, entity.MinPax, entity.MaxSlotsPerDate, entity.CutoffDaysBeforeTravel,
        entity.DayByDayItinerary.Select(day =>
            new PackageItineraryDayDto(day.DayNumber, day.Title, day.Description)).ToList(),
        entity.CancellationPolicy, entity.AllowDepositOption, entity.DepositPercent);

    public static AdminBookingDto ToAdminDto(this Booking entity)
    {
        var item = entity.Items.FirstOrDefault();
        return new AdminBookingDto(entity.Id, entity.ReferenceCode, entity.LeadTravelerName,
            entity.LeadTravelerEmail, item?.PackageTitle ?? "", item is null ? "" : AdminDestination(item.Destination),
            item?.TravelDate.ToString("yyyy-MM-dd") ?? "", entity.Items.Sum(x => x.Adults + x.Children),
            entity.TotalAmount, DisplayNames.For(entity.Status), entity.CreatedAt,
            entity.PaidAmount, entity.RemainingBalance, entity.AmountDueNow, entity.VoucherCode,
            entity.PaymentProofUrl, entity.TransactionReference, entity.CoordinatorNotes,
            entity.TravelerManifest.Select(guest =>
                new TravelerManifestGuestDto(guest.Name, guest.Age)).ToList(),
            entity.PaymentMethod.ToString(), entity.CancellationReason, entity.ChangeRequestType,
            entity.LeadTravelerPhone, entity.RefundableAmount);
    }

    public static AdminVisaInquiryDto ToAdminDto(this VisaInquiry entity) => new(
        entity.Id, entity.TravelerName, entity.Country, DisplayNames.For(entity.Purpose), entity.Email, entity.CreatedAt,
        DisplayNames.For(entity.Status), entity.Priority.ToString(), entity.AssignedSpecialist,
        entity.InternalNotes, entity.PassportReceived, entity.BankCertificateReceived,
        entity.ItrReceived, entity.PhotoReceived);

    public static AdminUserDto ToAdminDto(this AdminUser entity) => new(
        entity.Id, entity.Name, entity.Email, entity.Role.ToString(), entity.Status.ToString(), entity.LastActiveAt);

    public static VisaCountryDto ToDto(this VisaCountry entity) => new(
        entity.Id, entity.Country, entity.Flag, entity.ProcessingDays, entity.Fee,
        entity.Documents, entity.Tone);

    public static WorkspaceSettingsDto ToDto(this WorkspaceSettings entity) => new(
        entity.BusinessName, entity.SupportEmail, entity.TimeZone,
        entity.RequirePaymentReview, entity.AutoSendVouchers, entity.InquiryAlerts, entity.DailyDigest);
}

public sealed class ValidationBehavior<TRequest, TResponse>(
    IEnumerable<FluentValidation.IValidator<TRequest>> validators)
    : IPipelineBehavior<TRequest, TResponse> where TRequest : notnull
{
    public async Task<TResponse> Handle(
        TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken cancellationToken)
    {
        foreach (var validator in validators)
        {
            var result = await validator.ValidateAsync(request, cancellationToken);
            if (!result.IsValid)
                throw new FluentValidation.ValidationException(result.Errors);
        }
        return await next();
    }
}

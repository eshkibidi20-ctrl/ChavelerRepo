namespace Chaveler.Domain;

public enum PackageCategory { Domestic, International, Activities }
public enum PackageStatus { Published, Draft }
public enum PaymentMethod { GCash, Maya, BankTransfer, CreditDebitCard }
public enum BookingStatus { Confirmed, PendingPayment, PaymentSubmitted, NeedsReview, Completed, CancellationRequested, DateChangeRequested, Cancelled }
public enum VisaPriority { Normal, High }
public enum VisaPurpose { Tourism, Business, VisitingRelatives, Other }
public enum VisaInquiryStatus { New, DocumentsReviewing, LodgedAtEmbassy, Approved, Completed, InProgress }
public enum AdminRole { Administrator, Staff, Viewer }
public enum AdminUserStatus { Active, Invited }

public abstract class AuditableEntity
{
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class ItineraryDay
{
    public int Day { get; set; }
    public string Title { get; set; } = "";
    public List<string> Activities { get; set; } = [];
}

public sealed class PackageItineraryDay
{
    public int DayNumber { get; set; }
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
}

public sealed class TravelerManifestEntry
{
    public string Name { get; set; } = "";
    public int? Age { get; set; }
}

public sealed class TourPackage : AuditableEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Slug { get; set; } = "";
    public string Title { get; set; } = "";
    public string Destination { get; set; } = "";
    public PackageCategory Category { get; set; }
    public string Duration { get; set; } = "";
    public int Days { get; set; }
    public int Nights { get; set; }
    public decimal OriginalPrice { get; set; }
    public decimal PromoPrice { get; set; }
    public int DiscountPercent { get; set; }
    public string ImageUrl { get; set; } = "";
    public string Tag { get; set; } = "";
    public string ShortDescription { get; set; } = "";
    public string DepartureCity { get; set; } = "Manila (MNL)";
    public int MinPax { get; set; } = 1;
    public int MaxSlotsPerDate { get; set; } = 20;
    public int CutoffDaysBeforeTravel { get; set; } = 3;
    public List<PackageItineraryDay> DayByDayItinerary { get; set; } = [];
    public string CancellationPolicy { get; set; } = "";
    public bool AllowDepositOption { get; set; } = true;
    public int DepositPercent { get; set; } = 30;
    public List<string> Highlights { get; set; } = [];
    public List<string> Inclusions { get; set; } = [];
    public List<string> Exclusions { get; set; } = [];
    public List<ItineraryDay> Itinerary { get; set; } = [];
    public PackageStatus Status { get; set; } = PackageStatus.Draft;
    public ICollection<BookingItem> BookingItems { get; set; } = new List<BookingItem>();
}

public sealed class Booking : AuditableEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string ReferenceCode { get; set; } = "";
    public string LeadTravelerName { get; set; } = "";
    public string LeadTravelerEmail { get; set; } = "";
    public string LeadTravelerPhone { get; set; } = "";
    public string? SpecialRequests { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string? PromoCode { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Discount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountDueNow { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RemainingBalance { get; set; }
    public bool IsDepositPayment { get; set; }
    public string? VoucherCode { get; set; }
    public string? PaymentProofUrl { get; set; }
    public string? TransactionReference { get; set; }
    public string? CancellationReason { get; set; }
    public string? ChangeRequestType { get; set; }
    public decimal RefundableAmount { get; set; }
    public string? CoordinatorNotes { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.PendingPayment;
    public List<TravelerManifestEntry> TravelerManifest { get; set; } = [];
    public ICollection<BookingItem> Items { get; set; } = new List<BookingItem>();
}

public sealed class BookingItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid BookingId { get; set; }
    public Booking Booking { get; set; } = null!;
    public Guid TourPackageId { get; set; }
    public TourPackage TourPackage { get; set; } = null!;
    public string PackageTitle { get; set; } = "";
    public string Destination { get; set; } = "";
    public DateOnly TravelDate { get; set; }
    public int Adults { get; set; }
    public int Children { get; set; }
    public decimal AdultUnitPrice { get; set; }
    public decimal ChildUnitPrice { get; set; }
}

public sealed class VisaInquiry : AuditableEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string TravelerName { get; set; } = "";
    public string Email { get; set; } = "";
    public string? Phone { get; set; }
    public string Country { get; set; } = "";
    public VisaPurpose Purpose { get; set; } = VisaPurpose.Tourism;
    public DateOnly? TravelDate { get; set; }
    public string? Notes { get; set; }
    public VisaPriority Priority { get; set; } = VisaPriority.Normal;
    public VisaInquiryStatus Status { get; set; } = VisaInquiryStatus.New;
    public string? AssignedSpecialist { get; set; }
    public string? InternalNotes { get; set; }
    public bool PassportReceived { get; set; }
    public bool BankCertificateReceived { get; set; }
    public bool ItrReceived { get; set; }
    public bool PhotoReceived { get; set; }
}

public sealed class VisaCountry : AuditableEntity
{
    public string Id { get; set; } = "";
    public string Country { get; set; } = "";
    public string Flag { get; set; } = "";
    public string ProcessingDays { get; set; } = "";
    public decimal Fee { get; set; }
    public List<string> Documents { get; set; } = [];
    public string Tone { get; set; } = "";
}

public sealed class AdminUser : AuditableEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public AdminRole Role { get; set; }
    public AdminUserStatus Status { get; set; } = AdminUserStatus.Active;
    public DateTime? LastActiveAt { get; set; }
}

public sealed class WorkspaceSettings : AuditableEntity
{
    public Guid Id { get; set; } = Guid.Empty;
    public string BusinessName { get; set; } = "";
    public string SupportEmail { get; set; } = "";
    public string TimeZone { get; set; } = "Asia/Manila";
    public bool RequirePaymentReview { get; set; } = true;
    public bool AutoSendVouchers { get; set; } = true;
    public bool InquiryAlerts { get; set; } = true;
    public bool DailyDigest { get; set; }
}

public sealed class DomainException(string message) : Exception(message) { }
public sealed class NotFoundException(string message) : Exception(message) { }
public sealed class ConflictException(string message) : Exception(message) { }
public sealed class ServiceUnavailableException : Exception
{
    public ServiceUnavailableException(string message) : base(message) { }
    public ServiceUnavailableException(string message, Exception innerException) : base(message, innerException) { }
}

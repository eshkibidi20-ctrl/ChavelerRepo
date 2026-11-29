using Chaveler.Domain;
using Chaveler.Application;
using Microsoft.EntityFrameworkCore;

namespace Chaveler.Infrastructure;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(ApplicationDbContext db, CancellationToken cancellationToken = default)
    {
        var seedPackages = Array.Empty<TourPackage>();

        var existingPackages = await db.TourPackages.ToListAsync(cancellationToken);
        var bySlug = existingPackages.ToDictionary(package => package.Slug, StringComparer.OrdinalIgnoreCase);
        var missingPackages = seedPackages.Where(package => !bySlug.ContainsKey(package.Slug)).ToArray();
        await db.TourPackages.AddRangeAsync(missingPackages, cancellationToken);
        foreach (var package in missingPackages)
            bySlug.Add(package.Slug, package);

        if (seedPackages.Length > 0 && !await db.Bookings.AnyAsync(cancellationToken))
        {
            var bookings = new[]
            {
                Booking(1, "CHV-261118-K8M4", "Alex Santos", "alex.santos@email.com", "09171234567", bySlug["bali-classic-fullboard"], new DateOnly(2026, 10, 18), 2, 0, BookingStatus.Confirmed, 71800, new DateTime(2026, 11, 18, 8, 0, 0, DateTimeKind.Utc)),
                Booking(2, "CHV-261117-H2P9", "Mia Dela Cruz", "mia.delacruz@email.com", "09181234567", bySlug["puerto-princesa-free-easy"], new DateOnly(2026, 12, 4), 3, 0, BookingStatus.PendingPayment, 26970, new DateTime(2026, 11, 17, 8, 0, 0, DateTimeKind.Utc)),
                Booking(3, "CHV-261116-Q4N1", "Carlo Reyes", "carlo.reyes@email.com", "09191234567", bySlug["coron-island-escapade"], new DateOnly(2027, 1, 12), 2, 0, BookingStatus.NeedsReview, 25800, new DateTime(2026, 11, 16, 8, 0, 0, DateTimeKind.Utc)),
                Booking(4, "CHV-261115-Z7L3", "Andrea Ramos", "andrea.ramos@email.com", "09201234567", bySlug["taipei-jiufen-explorer"], new DateOnly(2027, 2, 2), 1, 0, BookingStatus.Confirmed, 29900, new DateTime(2026, 11, 15, 8, 0, 0, DateTimeKind.Utc)),
                Booking(5, "CHV-261110-B5R8", "Paolo Lim", "paolo.lim@email.com", "09211234567", bySlug["bohol-countryside-panglao"], new DateOnly(2026, 11, 28), 4, 0, BookingStatus.Completed, 42000, new DateTime(2026, 11, 10, 8, 0, 0, DateTimeKind.Utc))
            };
            await db.Bookings.AddRangeAsync(bookings, cancellationToken);
        }

        if (!await db.VisaInquiries.AnyAsync(cancellationToken))
        {
            db.VisaInquiries.AddRange(
                Visa(1, "Andrea Ramos", "Japan", "andrea.ramos@email.com", new DateTime(2026, 11, 21, 8, 0, 0, DateTimeKind.Utc), VisaInquiryStatus.New, VisaPriority.High),
                Visa(2, "Miguel Tan", "South Korea", "miguel.tan@email.com", new DateTime(2026, 11, 20, 8, 0, 0, DateTimeKind.Utc), VisaInquiryStatus.InProgress, VisaPriority.Normal),
                Visa(3, "Sofia Cruz", "Japan", "sofia.cruz@email.com", new DateTime(2026, 11, 19, 8, 0, 0, DateTimeKind.Utc), VisaInquiryStatus.InProgress, VisaPriority.High),
                Visa(4, "Daniel Ong", "South Korea", "daniel.ong@email.com", new DateTime(2026, 11, 18, 8, 0, 0, DateTimeKind.Utc), VisaInquiryStatus.Completed, VisaPriority.Normal));
        }

        if (!await db.AdminUsers.AnyAsync(cancellationToken))
        {
            var now = DateTime.UtcNow;
            db.AdminUsers.AddRange(
                new AdminUser { Id = Id(1), Name = "Alex Santos", Email = "alex.santos@email.com", Role = AdminRole.Administrator, Status = AdminUserStatus.Active, LastActiveAt = now },
                new AdminUser { Id = Id(2), Name = "Mia Dela Cruz", Email = "mia.delacruz@email.com", Role = AdminRole.Staff, Status = AdminUserStatus.Active, LastActiveAt = now.AddMinutes(-12) },
                new AdminUser { Id = Id(3), Name = "Carlo Reyes", Email = "carlo.reyes@email.com", Role = AdminRole.Viewer, Status = AdminUserStatus.Invited, LastActiveAt = null });
        }

        var visaCountries = SeedVisaCountries();
        var allowedVisaCountryIds = visaCountries.Select(country => country.Id).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var existingVisaCountries = await db.VisaCountries.ToListAsync(cancellationToken);
        db.VisaCountries.RemoveRange(existingVisaCountries.Where(country => !allowedVisaCountryIds.Contains(country.Id)));
        var existingVisaCountryIds = existingVisaCountries
            .Where(country => allowedVisaCountryIds.Contains(country.Id))
            .Select(country => country.Id)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        await db.VisaCountries.AddRangeAsync(
            visaCountries.Where(country => !existingVisaCountryIds.Contains(country.Id)),
            cancellationToken);

        if (!await db.WorkspaceSettings.AnyAsync(cancellationToken))
            db.WorkspaceSettings.Add(new WorkspaceSettings
            {
                BusinessName = "Chaveler Travel Co.",
                SupportEmail = "hello@chaveler.ph",
                TimeZone = "Asia/Manila",
                RequirePaymentReview = true,
                AutoSendVouchers = true,
                InquiryAlerts = true,
                DailyDigest = false
            });

        await db.SaveChangesAsync(cancellationToken);
    }

    private static VisaCountry[] SeedVisaCountries() =>
    [
        new() { Id = "japan", Country = "Japan", Flag = "JP", ProcessingDays = "7–10 days", Fee = 2800, Documents = ["Passport and photo", "Bank certificate", "Certificate of employment", "Daily itinerary"], Tone = "from-rose-50 to-white" },
        new() { Id = "korea", Country = "South Korea", Flag = "KR", ProcessingDays = "10–15 days", Fee = 3200, Documents = ["Passport and photo", "Bank certificate", "COE or employment proof", "Hotel booking"], Tone = "from-blue-50 to-cyan-50" },
    ];

    private static TourPackage Package(int id, string slug, string title, string destination, PackageCategory category,
        string duration, int days, int nights, decimal original, decimal promo, int discount, string tag,
        string description, PackageStatus status) => new()
    {
        Id = Id(id), Slug = slug, Title = title, Destination = destination, Category = category,
        Duration = duration, Days = days, Nights = nights, OriginalPrice = original, PromoPrice = promo,
        DiscountPercent = discount, Tag = tag, ShortDescription = description,
        ImageUrl = ImageFor(slug), Highlights = [tag],
        Inclusions = InclusionsFor(slug), Exclusions = ExclusionsFor(slug),
        Itinerary = ItineraryFor(slug), Status = status
    };

    private static Booking Booking(int id, string reference, string name, string email, string phone, TourPackage package,
        DateOnly travelDate, int adults, int children, BookingStatus status, decimal total, DateTime createdAt)
    {
        var booking = new Booking
        {
            Id = Id(id), ReferenceCode = reference, LeadTravelerName = name, LeadTravelerEmail = email,
            LeadTravelerPhone = phone, PaymentMethod = PaymentMethod.GCash, Status = status,
            Subtotal = total, TotalAmount = total, CreatedAt = createdAt, UpdatedAt = createdAt
        };
        booking.Items.Add(new BookingItem
        {
            Id = Id(id + 100), TourPackage = package, PackageTitle = package.Title,
            Destination = Mapping.AdminDestination(package.Destination),
            TravelDate = travelDate, Adults = adults, Children = children,
            AdultUnitPrice = package.PromoPrice, ChildUnitPrice = Math.Round(package.PromoPrice * 0.5m)
        });
        return booking;
    }

    private static VisaInquiry Visa(int id, string name, string country, string email, DateTime submittedAt,
        VisaInquiryStatus status, VisaPriority priority) => new()
    {
        Id = Id(id), TravelerName = name, Country = country, Email = email,
        CreatedAt = submittedAt, UpdatedAt = submittedAt, Status = status, Priority = priority
    };

    private static string ImageFor(string slug) => slug switch
    {
        "puerto-princesa-free-easy" or "pink-sand-zamboanga" => "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85",
        "bohol-countryside-panglao" => "https://images.unsplash.com/photo-1518509562904-e7ef99cdcc86?auto=format&fit=crop&w=1200&q=85",
        "coron-island-escapade" or "coron-pukaway-reef" => "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=85",
        "siargao-surf-lagoon" or "kota-kinabalu-kundasang" => "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85",
        "davao-city-samal" or "el-nido-tour-a" => "https://images.unsplash.com/photo-1493552152660-f915ab47ae9d?auto=format&fit=crop&w=1200&q=85",
        "kuala-lumpur-genting" => "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=85",
        "bali-classic-fullboard" => "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=85",
        "taipei-jiufen-explorer" => "https://images.unsplash.com/photo-1470004914212-05527e49370b?auto=format&fit=crop&w=1200&q=85",
        _ => ""
    };

    private static List<string> InclusionsFor(string slug) => slug switch
    {
        "pink-sand-zamboanga" => ["Boat transfers", "Local guide", "Entrance fees", "Lunch"],
        "coron-pukaway-reef" => ["Boat transfers", "Snorkeling gear", "Picnic lunch", "Guide"],
        "el-nido-tour-a" => ["Boat transfers", "Environmental fee", "Snorkel gear", "Lunch"],
        _ => ["Hotel accommodation", "Daily breakfast", "Airport transfers", "English-speaking guide", "Tours & entrance fees"]
    };

    private static List<string> ExclusionsFor(string slug) => slug switch
    {
        "puerto-princesa-free-easy" => ["Flights", "Personal expenses", "Travel insurance"],
        "bohol-countryside-panglao" => ["Flights", "Lunches", "Travel insurance"],
        "coron-island-escapade" => ["Flights", "Personal expenses", "Snorkel rental"],
        "siargao-surf-lagoon" => ["Flights", "Surf lessons", "Insurance"],
        "davao-city-samal" => ["Flights", "Lunches", "Personal expenses"],
        "kuala-lumpur-genting" => ["International airfare", "Travel insurance", "Personal expenses"],
        "kota-kinabalu-kundasang" => ["Airfare", "Insurance", "Tips"],
        "bali-classic-fullboard" => ["Airfare", "Travel insurance", "Personal expenses"],
        "taipei-jiufen-explorer" => ["Airfare", "Insurance", "Meals not listed"],
        "pink-sand-zamboanga" => ["Hotel stay", "Personal expenses"],
        "coron-pukaway-reef" => ["Hotel stay", "Travel insurance"],
        "el-nido-tour-a" => ["Hotel stay", "Personal expenses"],
        _ => []
    };

    private static List<ItineraryDay> ItineraryFor(string slug) => slug switch
    {
        "puerto-princesa-free-easy" =>
        [
            D(1, "Arrival & city welcome", "Airport pickup", "Hotel check-in", "Irawan Eco Park"),
            D(2, "Underground River adventure", "Puerto Princesa Underground River", "Local seafood dinner"),
            D(3, "Free & easy", "Breakfast", "Souvenir shopping", "Airport drop-off")
        ],
        "bohol-countryside-panglao" =>
        [
            D(1, "Panglao arrival", "Airport transfer", "Beach time", "Welcome dinner"),
            D(2, "Countryside tour", "Chocolate Hills", "Tarsier sanctuary", "Loboc river cruise"),
            D(3, "Slow morning", "Breakfast", "Free time", "Departure")
        ],
        "coron-island-escapade" =>
        [
            D(1, "Welcome to Coron", "Airport pickup", "Town tour", "Sunset viewpoint"),
            D(2, "Island escapade", "Kayangan Lake", "Twin Lagoon", "Barracuda Lake"),
            D(3, "Departure", "Breakfast", "Souvenir stop", "Airport transfer")
        ],
        "siargao-surf-lagoon" =>
        [
            D(1, "Island arrival", "Transfer", "General Luna tour", "Cloud 9 sunset"),
            D(2, "Lagoon day", "Sugba Lagoon", "Naked Island", "Daku Island"),
            D(3, "Easy island morning", "Breakfast", "Free time", "Departure")
        ],
        "davao-city-samal" =>
        [
            D(1, "City discovery", "Arrival", "People’s Park", "Roxas night market"),
            D(2, "Samal escape", "Island hopping", "Beach resort", "Seafood lunch"),
            D(3, "Departure", "Breakfast", "Pasalubong shopping", "Transfer")
        ],
        "kuala-lumpur-genting" =>
        [
            D(1, "Kuala Lumpur welcome", "Airport transfer", "Petronas Towers", "Jalan Alor"),
            D(2, "Genting Highlands", "Cable car ride", "Highlands exploration", "Shopping"),
            D(3, "City highlights", "Batu Caves", "Central Market", "Departure")
        ],
        "kota-kinabalu-kundasang" =>
        [
            D(1, "Sabah arrival", "Transfer", "Waterfront walk", "Night market"),
            D(2, "Kundasang mountain day", "Desa Dairy Farm", "Viewpoint", "Local lunch"),
            D(3, "Island time", "Tunku Abdul Rahman Park", "Departure")
        ],
        "bali-classic-fullboard" =>
        [
            D(1, "Ubud arrival", "Transfer", "Ubud market", "Welcome dinner"),
            D(2, "Cultural Bali", "Tegallalang Rice Terraces", "Tirta Empul", "Kintamani"),
            D(3, "Temple trail", "Ulun Danu Temple", "Tanah Lot sunset"),
            D(4, "Beach day", "Nusa Dua", "Free afternoon", "Farewell dinner"),
            D(5, "Departure", "Breakfast", "Airport transfer")
        ],
        "taipei-jiufen-explorer" =>
        [
            D(1, "Taipei arrival", "Airport transfer", "Ximending walk", "Night market"),
            D(2, "Taipei icons", "Taipei 101", "Chiang Kai-shek Memorial Hall", "Shilin market"),
            D(3, "Jiufen & Shifen", "Old Street", "Waterfall", "Sky lantern experience"),
            D(4, "Departure", "Breakfast", "Free time", "Airport transfer")
        ],
        "pink-sand-zamboanga" => [D(1, "Pink island day", "Zamboanga city tour", "Sta. Cruz island", "Local lunch")],
        "coron-pukaway-reef" => [D(1, "Cave & reef adventure", "Pukaway Cave", "Reef snorkeling", "Hidden beach")],
        "el-nido-tour-a" => [D(1, "El Nido island hopping", "Big Lagoon", "Secret Lagoon", "Shimizu Island", "Seven Commandos")],
        _ => []
    };

    private static ItineraryDay D(int day, string title, params string[] activities) =>
        new() { Day = day, Title = title, Activities = activities.ToList() };

    private static Guid Id(int value) => Guid.Parse($"00000000-0000-0000-0000-{value:000000000000}");
}

using System.Data;
using System.Text.Json;
using Chaveler.Application;
using Chaveler.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Npgsql;

namespace Chaveler.Infrastructure;

public sealed class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options), IApplicationDbContext
{
    public DbSet<TourPackage> TourPackages => Set<TourPackage>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<BookingItem> BookingItems => Set<BookingItem>();
    public DbSet<VisaInquiry> VisaInquiries => Set<VisaInquiry>();
    public DbSet<VisaCountry> VisaCountries => Set<VisaCountry>();
    public DbSet<AdminUser> AdminUsers => Set<AdminUser>();
    public DbSet<WorkspaceSettings> WorkspaceSettings => Set<WorkspaceSettings>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(user => user.DisplayName).HasMaxLength(160).IsRequired();
            entity.Property(user => user.EmailConfirmationCodeHash).HasMaxLength(512);
        });

        modelBuilder.Entity<TourPackage>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.Slug).IsUnique();
            entity.Property(x => x.Slug).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Title).HasMaxLength(180).IsRequired();
            entity.Property(x => x.Destination).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Category).HasConversion<string>().HasMaxLength(32);
            entity.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
            entity.Property(x => x.OriginalPrice).HasPrecision(12, 2);
            entity.Property(x => x.PromoPrice).HasPrecision(12, 2);
            entity.Property(x => x.Highlights).HasJsonConversion();
            entity.Property(x => x.Inclusions).HasJsonConversion();
            entity.Property(x => x.Exclusions).HasJsonConversion();
            entity.Property(x => x.Itinerary).HasJsonConversion();
            entity.Property(x => x.DayByDayItinerary).HasJsonConversion();
            entity.Property(x => x.DepartureCity).HasMaxLength(120).HasDefaultValue("Manila (MNL)");
            entity.Property(x => x.MinPax).HasDefaultValue(1);
            entity.Property(x => x.MaxSlotsPerDate).HasDefaultValue(20);
            entity.Property(x => x.CutoffDaysBeforeTravel).HasDefaultValue(3);
            entity.Property(x => x.CancellationPolicy).HasMaxLength(2000).HasDefaultValue("");
            entity.Property(x => x.AllowDepositOption).HasDefaultValue(true);
            entity.Property(x => x.DepositPercent).HasDefaultValue(30);
        });

        modelBuilder.Entity<Booking>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.ReferenceCode).IsUnique();
            entity.Property(x => x.ReferenceCode).HasMaxLength(20).IsRequired();
            entity.Property(x => x.LeadTravelerName).HasMaxLength(160).IsRequired();
            entity.Property(x => x.LeadTravelerEmail).HasMaxLength(254).IsRequired();
            entity.Property(x => x.LeadTravelerPhone).HasMaxLength(40).IsRequired();
            entity.Property(x => x.PaymentMethod).HasConversion<string>().HasMaxLength(32);
            entity.Property(x => x.Status).HasConversion<string>().HasMaxLength(32);
            entity.Property(x => x.Subtotal).HasPrecision(12, 2);
            entity.Property(x => x.Discount).HasPrecision(12, 2);
            entity.Property(x => x.TotalAmount).HasPrecision(12, 2);
            entity.Property(x => x.AmountDueNow).HasPrecision(12, 2);
            entity.Property(x => x.PaidAmount).HasPrecision(12, 2);
            entity.Property(x => x.RemainingBalance).HasPrecision(12, 2);
            entity.Property(x => x.RefundableAmount).HasPrecision(12, 2);
            entity.Property(x => x.TravelerManifest).HasJsonConversion();
            entity.HasMany(x => x.Items).WithOne(x => x.Booking).HasForeignKey(x => x.BookingId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<BookingItem>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.AdultUnitPrice).HasPrecision(12, 2);
            entity.Property(x => x.ChildUnitPrice).HasPrecision(12, 2);
            entity.Property(x => x.PackageTitle).HasMaxLength(180);
            entity.Property(x => x.Destination).HasMaxLength(120);
            entity.HasOne(x => x.TourPackage).WithMany(x => x.BookingItems).HasForeignKey(x => x.TourPackageId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<VisaInquiry>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.TravelerName).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Email).HasMaxLength(254).IsRequired();
            entity.Property(x => x.Phone).HasMaxLength(40);
            entity.Property(x => x.Country).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Purpose).HasConversion<string>().HasMaxLength(32).HasDefaultValue(VisaPurpose.Tourism);
            entity.Property(x => x.Priority).HasConversion<string>().HasMaxLength(16);
            entity.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
            entity.Property(x => x.AssignedSpecialist).HasMaxLength(160);
            entity.Property(x => x.InternalNotes).HasMaxLength(4000);
        });

        modelBuilder.Entity<VisaCountry>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(48);
            entity.Property(x => x.Country).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Flag).HasMaxLength(8).IsRequired();
            entity.Property(x => x.ProcessingDays).HasMaxLength(40).IsRequired();
            entity.Property(x => x.Fee).HasPrecision(12, 2);
            entity.Property(x => x.Documents).HasJsonConversion();
            entity.Property(x => x.Tone).HasMaxLength(100).IsRequired();
        });

        modelBuilder.Entity<AdminUser>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.Email).IsUnique();
            entity.Property(x => x.Name).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Email).HasMaxLength(254).IsRequired();
            entity.Property(x => x.Role).HasConversion<string>().HasMaxLength(24);
            entity.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
        });

        modelBuilder.Entity<WorkspaceSettings>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.BusinessName).HasMaxLength(180).IsRequired();
            entity.Property(x => x.SupportEmail).HasMaxLength(254).IsRequired();
            entity.Property(x => x.TimeZone).HasMaxLength(80).IsRequired();
        });
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        foreach (var entry in ChangeTracker.Entries<AuditableEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity.CreatedAt == default) entry.Entity.CreatedAt = now;
                if (entry.Entity.UpdatedAt == default) entry.Entity.UpdatedAt = entry.Entity.CreatedAt;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
                entry.Property(x => x.CreatedAt).IsModified = false;
            }
        }
        return base.SaveChangesAsync(cancellationToken);
    }

    public async Task<T> ExecuteSerializableAsync<T>(
        Func<CancellationToken, Task<T>> action,
        CancellationToken cancellationToken)
    {
        if (!Database.IsRelational())
            return await action(cancellationToken);

        await using var transaction = await Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        try
        {
            var result = await action(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch (Exception ex) when (IsSerializationFailure(ex))
        {
            await transaction.RollbackAsync(cancellationToken);
            throw new ConflictException("Availability changed while confirming your booking. Please try again.");
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private static bool IsSerializationFailure(Exception exception)
    {
        for (var current = exception; current is not null; current = current.InnerException)
        {
            if (current is PostgresException pg && pg.SqlState == PostgresErrorCodes.SerializationFailure)
                return true;
        }
        return false;
    }
}

internal static class JsonPropertyBuilderExtensions
{
    public static PropertyBuilder<T> HasJsonConversion<T>(this PropertyBuilder<T> property) where T : class, new()
    {
        var converter = new ValueConverter<T, string>(
            value => JsonSerializer.Serialize(value, (JsonSerializerOptions?)null),
            value => JsonSerializer.Deserialize<T>(value, (JsonSerializerOptions?)null) ?? new T());
        var comparer = new ValueComparer<T>(
            (left, right) => JsonSerializer.Serialize(left, (JsonSerializerOptions?)null) == JsonSerializer.Serialize(right, (JsonSerializerOptions?)null),
            value => JsonSerializer.Serialize(value, (JsonSerializerOptions?)null).GetHashCode(),
            value => JsonSerializer.Deserialize<T>(JsonSerializer.Serialize(value, (JsonSerializerOptions?)null), (JsonSerializerOptions?)null) ?? new T());
        property.HasConversion(converter);
        property.Metadata.SetValueComparer(comparer);
        return property;
    }
}

using FluentValidation;
using Chaveler.Domain;

namespace Chaveler.Application;

public sealed class CreateBookingValidator : AbstractValidator<CreateBookingCommand>
{
    public CreateBookingValidator()
    {
        RuleFor(x => x.LeadTraveler).NotNull();
        RuleFor(x => x.LeadTraveler.Name).NotEmpty().MaximumLength(160);
        RuleFor(x => x.LeadTraveler.Email).NotEmpty().EmailAddress().MaximumLength(254);
        RuleFor(x => x.LeadTraveler.Phone).NotEmpty().MaximumLength(40);
        RuleFor(x => x.PaymentMethod).NotEmpty();
        RuleFor(x => x.Items).Cascade(CascadeMode.Stop).NotNull().NotEmpty().Must(items => items.Count <= 20);
        RuleForEach(x => x.Items).ChildRules(item =>
        {
            item.RuleFor(i => i.Package.Id).NotEmpty();
            item.RuleFor(i => i.Adults).InclusiveBetween(1, 20);
            item.RuleFor(i => i.Children).InclusiveBetween(0, 20);
            item.RuleFor(i => i.TravelDate).Must(date => date >= DateOnly.FromDateTime(DateTime.UtcNow.Date))
                .WithMessage("Travel date must be today or later.");
        });
        RuleFor(x => x.PromoCode).MaximumLength(40);
        RuleFor(x => x.SpecialRequests).MaximumLength(2000);
        RuleFor(x => x.PaymentPlan).Must(value => value is "Full Payment" or "Reservation Deposit")
            .WithMessage("Select Full Payment or Reservation Deposit.");
        RuleFor(x => x.TravelerManifest).Must(manifest => manifest is null || manifest.Count <= 40);
        RuleForEach(x => x.TravelerManifest!).ChildRules(guest =>
        {
            guest.RuleFor(person => person.Name).NotEmpty().MaximumLength(160);
            guest.RuleFor(person => person.Age).InclusiveBetween(0, 120).When(person => person.Age.HasValue);
        });
    }
}

public sealed class CreateVisaInquiryValidator : AbstractValidator<CreateVisaInquiryCommand>
{
    public CreateVisaInquiryValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(160);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(254);
        RuleFor(x => x.Phone).MaximumLength(40);
        RuleFor(x => x.Country)
            .NotEmpty()
            .MaximumLength(100)
            .Must(country => country is not null
                && (string.Equals(country.Trim(), "Japan", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(country.Trim(), "South Korea", StringComparison.OrdinalIgnoreCase)))
            .WithMessage("Visa assistance is currently available for Japan and South Korea only.");
        RuleFor(x => x.Purpose)
            .Must(purpose => string.IsNullOrWhiteSpace(purpose)
                || Enum.GetNames<VisaPurpose>().Any(name =>
                    string.Equals(
                        new string(name.Where(char.IsLetterOrDigit).ToArray()),
                        new string(purpose.Where(char.IsLetterOrDigit).ToArray()),
                        StringComparison.OrdinalIgnoreCase)))
            .WithMessage("Select a valid visa purpose.");
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.TravelDate).Must(date => date is null || date >= DateOnly.FromDateTime(DateTime.UtcNow.Date))
            .WithMessage("Travel date must be today or later.");
    }
}

public sealed class RequestBookingCancellationValidator : AbstractValidator<RequestBookingCancellationCommand>
{
    public RequestBookingCancellationValidator()
    {
        RuleFor(request => request.Reason).NotEmpty().MinimumLength(5).MaximumLength(1000);
        RuleFor(request => request.RequestType).Must(value => value is "Cancellation" or "Date Change");
    }
}

public sealed class PackageWriteModelValidator : AbstractValidator<PackageWriteModel>
{
    public PackageWriteModelValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(180);
        RuleFor(x => x.Destination).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Category).Must(IsPackageCategory).WithMessage("Category must be Domestic, International, or Activities.");
        RuleFor(x => x.Duration).NotEmpty().MaximumLength(60);
        RuleFor(x => x.Days).GreaterThan(0);
        RuleFor(x => x.Nights).GreaterThanOrEqualTo(0);
        RuleFor(x => x.OriginalPrice).GreaterThan(0);
        RuleFor(x => x.PromoPrice).GreaterThan(0).LessThanOrEqualTo(x => x.OriginalPrice);
        RuleFor(x => x.DiscountPercent).InclusiveBetween(0, 100);
        RuleFor(x => x.ImageUrl).MaximumLength(2048);
        RuleFor(x => x.Tag).MaximumLength(80);
        RuleFor(x => x.ShortDescription).MaximumLength(1000);
        RuleFor(x => x.Highlights).NotNull();
        RuleFor(x => x.Inclusions).NotNull();
        RuleFor(x => x.Exclusions).NotNull();
        RuleFor(x => x.Itinerary).NotNull();
        RuleFor(x => x.DepartureCity).NotEmpty().MaximumLength(120);
        RuleFor(x => x.MinPax).InclusiveBetween(1, 100);
        RuleFor(x => x.MaxSlotsPerDate).InclusiveBetween(1, 1000);
        RuleFor(x => x.MaxSlotsPerDate).GreaterThanOrEqualTo(x => x.MinPax);
        RuleFor(x => x.CutoffDaysBeforeTravel).InclusiveBetween(0, 365);
        RuleFor(x => x.DepositPercent).InclusiveBetween(1, 99);
        RuleFor(x => x.DayByDayItinerary).Must(days => days is null || days.Count <= 60);
        RuleForEach(x => x.DayByDayItinerary).ChildRules(day =>
        {
            day.RuleFor(item => item.DayNumber).GreaterThan(0);
            day.RuleFor(item => item.Title).NotEmpty().MaximumLength(180);
            day.RuleFor(item => item.Description).MaximumLength(2000);
        });
        RuleFor(x => x.CancellationPolicy).MaximumLength(2000);
        RuleFor(x => x.Status).Must(value => value is "Published" or "Draft");
    }

    private static bool IsPackageCategory(string value) =>
        value is "Domestic" or "International" or "Activities";
}

public sealed class InviteAdminUserValidator : AbstractValidator<InviteAdminUserCommand>
{
    public InviteAdminUserValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(160);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(254);
        RuleFor(x => x.Role).Must(value => value is "Administrator" or "Staff" or "Viewer");
    }
}

public sealed class CreateTourPackageValidator : AbstractValidator<CreateTourPackageCommand>
{
    public CreateTourPackageValidator() => RuleFor(x => x.Package).NotNull().SetValidator(new PackageWriteModelValidator());
}

public sealed class UpdateTourPackageValidator : AbstractValidator<UpdateTourPackageCommand>
{
    public UpdateTourPackageValidator() => RuleFor(x => x.Package).NotNull().SetValidator(new PackageWriteModelValidator());
}

public sealed class UpdateBookingStatusValidator : AbstractValidator<UpdateBookingStatusCommand>
{
    public UpdateBookingStatusValidator() => RuleFor(x => x.Status)
        .Must(value => value is "Confirmed" or "Pending Payment" or "Payment Submitted" or "Needs Review"
            or "Completed" or "Cancellation Requested" or "Date Change Requested" or "Cancelled");
}

public sealed class UpdateAdminUserRoleValidator : AbstractValidator<UpdateAdminUserRoleCommand>
{
    public UpdateAdminUserRoleValidator() => RuleFor(x => x.Role)
        .Must(value => value is "Administrator" or "Staff" or "Viewer");
}

public sealed class UpdateVisaInquiryValidator : AbstractValidator<UpdateVisaInquiryCommand>
{
    public UpdateVisaInquiryValidator()
    {
        RuleFor(x => x.Status).Must(value => value is null or "New" or "In Progress"
            or "Documents Reviewing" or "Lodged at Embassy" or "Approved" or "Completed");
        RuleFor(x => x.Priority).Must(value => value is null or "Normal" or "High");
        RuleFor(x => x.AssignedSpecialist).MaximumLength(160);
        RuleFor(x => x.InternalNotes).MaximumLength(4000);
        RuleFor(x => x.Status).Must((request, value) => !string.IsNullOrWhiteSpace(value)
            || !string.IsNullOrWhiteSpace(request.Priority) || request.AssignedSpecialist is not null
            || request.InternalNotes is not null || request.PassportReceived.HasValue
            || request.BankCertificateReceived.HasValue || request.ItrReceived.HasValue || request.PhotoReceived.HasValue)
            .WithMessage("At least one of status or priority must be supplied.");
    }
}

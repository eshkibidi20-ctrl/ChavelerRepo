using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Chaveler.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class TravelAgencyWorkflows : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AssignedSpecialist",
                table: "VisaInquiries",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "BankCertificateReceived",
                table: "VisaInquiries",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "InternalNotes",
                table: "VisaInquiries",
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ItrReceived",
                table: "VisaInquiries",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "PassportReceived",
                table: "VisaInquiries",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "PhotoReceived",
                table: "VisaInquiries",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "AllowDepositOption",
                table: "TourPackages",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "CancellationPolicy",
                table: "TourPackages",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "CutoffDaysBeforeTravel",
                table: "TourPackages",
                type: "integer",
                nullable: false,
                defaultValue: 3);

            migrationBuilder.AddColumn<string>(
                name: "DayByDayItinerary",
                table: "TourPackages",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "DepartureCity",
                table: "TourPackages",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                defaultValue: "Manila (MNL)");

            migrationBuilder.AddColumn<int>(
                name: "DepositPercent",
                table: "TourPackages",
                type: "integer",
                nullable: false,
                defaultValue: 30);

            migrationBuilder.AddColumn<int>(
                name: "MaxSlotsPerDate",
                table: "TourPackages",
                type: "integer",
                nullable: false,
                defaultValue: 20);

            migrationBuilder.AddColumn<int>(
                name: "MinPax",
                table: "TourPackages",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<decimal>(
                name: "AmountDueNow",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "CancellationReason",
                table: "Bookings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CoordinatorNotes",
                table: "Bookings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsDepositPayment",
                table: "Bookings",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<decimal>(
                name: "PaidAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "PaymentProofUrl",
                table: "Bookings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "RefundableAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "RemainingBalance",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "TransactionReference",
                table: "Bookings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TravelerManifest",
                table: "Bookings",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "VoucherCode",
                table: "Bookings",
                type: "text",
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE "Bookings"
                SET "AmountDueNow" = "TotalAmount",
                    "PaidAmount" = CASE WHEN "Status" IN ('Confirmed', 'Completed') THEN "TotalAmount" ELSE 0 END,
                    "RemainingBalance" = CASE WHEN "Status" IN ('Confirmed', 'Completed') THEN 0 ELSE "TotalAmount" END,
                    "VoucherCode" = CASE WHEN "Status" = 'Confirmed'
                        THEN 'VCH-' || upper(substr(md5("Id"::text), 1, 6))
                        ELSE "VoucherCode" END;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AssignedSpecialist",
                table: "VisaInquiries");

            migrationBuilder.DropColumn(
                name: "BankCertificateReceived",
                table: "VisaInquiries");

            migrationBuilder.DropColumn(
                name: "InternalNotes",
                table: "VisaInquiries");

            migrationBuilder.DropColumn(
                name: "ItrReceived",
                table: "VisaInquiries");

            migrationBuilder.DropColumn(
                name: "PassportReceived",
                table: "VisaInquiries");

            migrationBuilder.DropColumn(
                name: "PhotoReceived",
                table: "VisaInquiries");

            migrationBuilder.DropColumn(
                name: "AllowDepositOption",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "CancellationPolicy",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "CutoffDaysBeforeTravel",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "DayByDayItinerary",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "DepartureCity",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "DepositPercent",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "MaxSlotsPerDate",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "MinPax",
                table: "TourPackages");

            migrationBuilder.DropColumn(
                name: "AmountDueNow",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "CancellationReason",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "CoordinatorNotes",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "IsDepositPayment",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "PaidAmount",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "PaymentProofUrl",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "RefundableAmount",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "RemainingBalance",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "TransactionReference",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "TravelerManifest",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "VoucherCode",
                table: "Bookings");
        }
    }
}

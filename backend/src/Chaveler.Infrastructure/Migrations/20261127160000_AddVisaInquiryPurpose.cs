using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Chaveler.Infrastructure.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261127160000_AddVisaInquiryPurpose")]
public partial class AddVisaInquiryPurpose : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Purpose",
            table: "VisaInquiries",
            type: "character varying(32)",
            maxLength: 32,
            nullable: false,
            defaultValue: "Tourism");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Purpose",
            table: "VisaInquiries");
    }
}

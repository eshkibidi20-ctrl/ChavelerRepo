using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Chaveler.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class BookingChangeRequestType : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ChangeRequestType",
                table: "Bookings",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ChangeRequestType",
                table: "Bookings");
        }
    }
}

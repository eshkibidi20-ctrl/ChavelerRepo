using Chaveler.Infrastructure;
using Microsoft.AspNetCore.Identity;

namespace Chaveler.Api.Auth;

public static class IdentitySeeder
{
    private static readonly string[] Roles = ["Customer", "Administrator", "Staff", "Viewer"];

    public static async Task SeedAsync(IServiceProvider services, IConfiguration configuration)
    {
        await using var scope = services.CreateAsyncScope();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(nameof(IdentitySeeder));

        foreach (var role in Roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                var result = await roleManager.CreateAsync(new IdentityRole<Guid>(role));
                if (!result.Succeeded)
                    throw new InvalidOperationException($"Could not create the required '{role}' role.");
            }
        }

        var email = configuration["Auth:BootstrapAdmin:Email"]?.Trim();
        var password = configuration["Auth:BootstrapAdmin:Password"];
        if (string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(password))
            return;
        if (string.IsNullOrWhiteSpace(email))
            throw new InvalidOperationException("Set Auth:BootstrapAdmin:Email to provision the initial administrator.");
        if (string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning(
                "Bootstrap administrator {Email} was not provisioned because Auth:BootstrapAdmin:Password is not set.",
                email);
            return;
        }

        var administrator = await userManager.FindByEmailAsync(email);
        if (administrator is null)
        {
            administrator = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = email,
                Email = email,
                DisplayName = configuration["Auth:BootstrapAdmin:Name"] ?? "Chaveler Administrator",
                EmailConfirmed = true
            };
            var result = await userManager.CreateAsync(administrator, password);
            if (!result.Succeeded)
                throw new InvalidOperationException("Could not provision the bootstrap administrator. Check password policy and email configuration.");
        }

        if (!await userManager.IsInRoleAsync(administrator, "Administrator"))
        {
            var result = await userManager.AddToRoleAsync(administrator, "Administrator");
            if (!result.Succeeded)
                throw new InvalidOperationException("Could not assign the Administrator role to the bootstrap account.");
        }
    }
}

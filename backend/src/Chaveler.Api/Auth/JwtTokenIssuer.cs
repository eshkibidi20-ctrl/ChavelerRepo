using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Chaveler.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

namespace Chaveler.Api.Auth;

public sealed class JwtTokenIssuer(IConfiguration configuration, UserManager<ApplicationUser> users)
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(30);

    public async Task<AuthResponse> IssueAsync(ApplicationUser user)
    {
        var roles = await users.GetRolesAsync(user);
        var now = DateTimeOffset.UtcNow;
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email ?? ""),
            new(JwtRegisteredClaimNames.Name, user.DisplayName),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));

        var key = new SymmetricSecurityKey(System.Text.Encoding.UTF8.GetBytes(configuration["Auth:JwtSigningKey"]!));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: configuration["Auth:Issuer"],
            audience: configuration["Auth:Audience"],
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: now.Add(Lifetime).UtcDateTime,
            signingCredentials: credentials);
        var serialized = new JwtSecurityTokenHandler().WriteToken(token);
        return new AuthResponse(serialized, now.Add(Lifetime),
            new AuthUserDto(user.Id, user.DisplayName, user.Email ?? "", user.PhoneNumber, roles.ToArray()));
    }
}

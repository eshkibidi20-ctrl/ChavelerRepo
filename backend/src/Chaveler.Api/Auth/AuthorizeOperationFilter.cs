using Microsoft.AspNetCore.Authorization;
using Microsoft.OpenApi.Models;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace Chaveler.Api.Auth;

public sealed class AuthorizeOperationFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        var methodRequiresAuthorization = context.MethodInfo
            .GetCustomAttributes(true).OfType<IAuthorizeData>().Any();
        var controllerRequiresAuthorization = context.MethodInfo.DeclaringType?
            .GetCustomAttributes(true).OfType<IAuthorizeData>().Any() == true;
        if (!methodRequiresAuthorization && !controllerRequiresAuthorization)
            return;

        operation.Security ??= [];
        operation.Security.Add(new OpenApiSecurityRequirement
        {
            [new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            }] = Array.Empty<string>()
        });
        operation.Responses.TryAdd("401", new OpenApiResponse { Description = "Authentication is required." });
        operation.Responses.TryAdd("403", new OpenApiResponse { Description = "The account is not permitted to perform this operation." });
    }
}

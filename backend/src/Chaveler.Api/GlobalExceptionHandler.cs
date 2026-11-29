using Chaveler.Domain;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Chaveler.Api;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title) = exception switch
        {
            ValidationException => (StatusCodes.Status400BadRequest, "Validation failed"),
            DomainException => (StatusCodes.Status400BadRequest, "Invalid request"),
            NotFoundException => (StatusCodes.Status404NotFound, "Resource not found"),
            ConflictException => (StatusCodes.Status409Conflict, "Request conflict"),
            ServiceUnavailableException => (StatusCodes.Status503ServiceUnavailable, "Service temporarily unavailable"),
            DbUpdateException => (StatusCodes.Status409Conflict, "A data conflict occurred"),
            _ => (StatusCodes.Status500InternalServerError, "An unexpected error occurred")
        };
        if (status >= 500) logger.LogError(exception, "Unhandled request exception.");
        else logger.LogInformation(exception, "Request rejected with status {StatusCode}.", status);

        var details = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = exception switch
            {
                ValidationException validation => string.Join(" ", validation.Errors.Select(error => error.ErrorMessage).Distinct()),
                DomainException or NotFoundException or ConflictException => exception.Message,
                ServiceUnavailableException => "A required service is temporarily unavailable.",
                _ => "The request could not be completed."
            },
            Instance = context.Request.Path
        };
        details.Extensions["traceId"] = context.TraceIdentifier;
        if (exception is ValidationException validationException)
            details.Extensions["errors"] = validationException.Errors
                .GroupBy(error => string.Join(".", error.PropertyName.Split('.')
                    .Select(System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName)))
                .ToDictionary(group => group.Key, group => group.Select(error => error.ErrorMessage).Distinct().ToArray());

        context.Response.StatusCode = status;
        context.Response.ContentType = "application/problem+json";
        await System.Text.Json.JsonSerializer.SerializeAsync(
            context.Response.Body, details, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web),
            cancellationToken);
        return true;
    }
}

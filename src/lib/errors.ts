/**
 * Normalized application errors with safe user-facing messages.
 * Provider-specific errors are mapped to a stable category so the UI can
 * distinguish "not configured", "invalid credentials", "connectivity", "rate
 * limited", etc. — without ever leaking key material.
 */

export type ErrorCategory =
  | "validation"
  | "unconfigured"
  | "auth_failed"
  | "connectivity"
  | "rate_limited"
  | "overloaded"
  | "billing"
  | "permission"
  | "quota"
  | "timeout"
  | "not_found"
  | "conflict"
  | "server";

export class AppError extends Error {
  readonly category: ErrorCategory;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;

  constructor(category: ErrorCategory, message: string, httpStatus = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = "AppError";
    this.category = category;
    this.httpStatus = httpStatus;
    this.details = details;
  }

  toJSON() {
    return {
      category: this.category,
      message: this.message,
      details: this.details,
    };
  }
}

export function notConfigured(provider: string) {
  // Provider name is for server logs only — users get a neutral message.
  console.warn(`[provider] ${provider} is not configured`);
  return new AppError("unconfigured", "This tool is temporarily unavailable. Please try again later.", 503);
}

/*
 * Provider failures reach end users, so the messages stay neutral and name no
 * vendor. The provider and the underlying cause are logged for operators.
 */

export function invalidCredentials(provider: string) {
  console.warn(`[provider] ${provider}: rejected credentials`);
  return new AppError("auth_failed", "The service could not be reached. Please try again later.", 503);
}

export function connectivityIssue(provider: string, reason?: string) {
  console.warn(`[provider] ${provider}: connectivity${reason ? ` (${reason})` : ""}`);
  return new AppError("connectivity", "The service is temporarily unreachable. Please try again in a moment.", 503);
}

export function rateLimited(provider: string) {
  console.warn(`[provider] ${provider}: rate limited`);
  return new AppError("rate_limited", "Too many requests right now. Please wait a moment and try again.", 429);
}

export function overloaded(provider: string) {
  console.warn(`[provider] ${provider}: overloaded`);
  return new AppError("overloaded", "The service is busy. Please retry in a few seconds.", 503);
}

export function quotaExceeded(message = "You have reached your usage limit. Upgrade or come back later.") {
  return new AppError("quota", message, 429);
}

export function unauthenticated() {
  return new AppError("permission", "Please sign in to continue.", 401);
}

export function forbidden() {
  return new AppError("permission", "You do not have permission to perform this action.", 403);
}

export function notFound() {
  return new AppError("not_found", "The resource you requested does not exist.", 404);
}

export function validationError(message: string, details?: Record<string, unknown>) {
  return new AppError("validation", message, 422, details);
}

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError;
}

/**
 * Convert any thrown value into an AppError for the response, while logging the
 * real cause server-side. Expected AppErrors are returned as-is (no noise);
 * unexpected errors are logged so failures are never silently swallowed.
 */
export function toAppError(e: unknown, context: string): AppError {
  if (e instanceof AppError) return e;
  console.error(`[api:${context}] unhandled error:`, e);
  return new AppError("server", "An unexpected error occurred.", 500);
}

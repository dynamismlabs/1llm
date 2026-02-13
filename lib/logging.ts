/**
 * Log a non-critical error. Currently writes to stderr; will be wired to
 * Sentry once integrated.
 */
export function logError(error: unknown, context?: Record<string, unknown>): void {
  console.error("[logError]", error, context ?? "");
}

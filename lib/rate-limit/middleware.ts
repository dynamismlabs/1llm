// =============================================================================
// Rate Limit Middleware — helper for API route handlers
// =============================================================================

import { NextResponse } from "next/server";
import { checkRateLimit } from "./service";

/**
 * Check rate limits for the given user (and optionally a specific app).
 *
 * - If the request is within limits, returns `null` so the caller can
 *   continue processing normally.
 * - If the rate limit has been exceeded, returns a 429 NextResponse with
 *   a standard `Retry-After` header and an OpenRouter-compatible error body.
 */
export async function withRateLimit(
  userId: string,
  appId?: string
): Promise<NextResponse | null> {
  const { allowed, remaining, resetAt } = await checkRateLimit(userId, appId);

  if (allowed) {
    return null;
  }

  const now = Date.now();
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((resetAt.getTime() - now) / 1000)
  );

  return NextResponse.json(
    {
      error: {
        message: "Rate limit exceeded",
        type: "rate_limit",
        code: 429,
      },
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}

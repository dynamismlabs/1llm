// =============================================================================
// Rate Limiting Service — Upstash Redis sliding window rate limiter
// =============================================================================

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { db } from "@/lib/db";
import { userSettings, appRateLimits } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Redis client (HTTP-based, no persistent connections) — lazy initialization
// ---------------------------------------------------------------------------

let redisInstance: Redis | null = null;

function getRedis(): Redis | null {
  if (redisInstance) return redisInstance;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) return null;

  redisInstance = new Redis({ url, token });
  return redisInstance;
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_TOKENS_PER_MIN = 10000;
const DEFAULT_COST_PER_DAY = "50.00";

// ---------------------------------------------------------------------------
// getUserLimits
// ---------------------------------------------------------------------------

/**
 * Retrieve rate-limit settings for a user from the user_settings table.
 * Returns sensible defaults when no row exists yet.
 */
export async function getUserLimits(userId: string) {
  const [row] = await db
    .select({
      globalRateLimitTokensPerMin: userSettings.globalRateLimitTokensPerMin,
      globalRateLimitCostPerDay: userSettings.globalRateLimitCostPerDay,
      notifyUsageAlerts: userSettings.notifyUsageAlerts,
      notifyKeyExpiration: userSettings.notifyKeyExpiration,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));

  if (!row) {
    return {
      globalRateLimitTokensPerMin: DEFAULT_TOKENS_PER_MIN,
      globalRateLimitCostPerDay: DEFAULT_COST_PER_DAY,
      notifyUsageAlerts: true,
      notifyKeyExpiration: true,
    };
  }

  return row;
}

// ---------------------------------------------------------------------------
// updateUserLimits
// ---------------------------------------------------------------------------

/**
 * Upsert user-level rate-limit settings. Creates a row if one does not
 * already exist for the given userId; otherwise updates the existing row.
 */
export async function updateUserLimits(
  userId: string,
  limits: {
    globalRateLimitTokensPerMin?: number;
    globalRateLimitCostPerDay?: string;
    notifyUsageAlerts?: boolean;
    notifyKeyExpiration?: boolean;
  }
) {
  const now = new Date();

  await db
    .insert(userSettings)
    .values({
      userId,
      globalRateLimitTokensPerMin:
        limits.globalRateLimitTokensPerMin ?? DEFAULT_TOKENS_PER_MIN,
      globalRateLimitCostPerDay:
        limits.globalRateLimitCostPerDay ?? DEFAULT_COST_PER_DAY,
      notifyUsageAlerts: limits.notifyUsageAlerts ?? true,
      notifyKeyExpiration: limits.notifyKeyExpiration ?? true,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: {
        ...(limits.globalRateLimitTokensPerMin !== undefined && {
          globalRateLimitTokensPerMin: limits.globalRateLimitTokensPerMin,
        }),
        ...(limits.globalRateLimitCostPerDay !== undefined && {
          globalRateLimitCostPerDay: limits.globalRateLimitCostPerDay,
        }),
        ...(limits.notifyUsageAlerts !== undefined && {
          notifyUsageAlerts: limits.notifyUsageAlerts,
        }),
        ...(limits.notifyKeyExpiration !== undefined && {
          notifyKeyExpiration: limits.notifyKeyExpiration,
        }),
        updatedAt: now,
      },
    });
}

// ---------------------------------------------------------------------------
// getAppLimits
// ---------------------------------------------------------------------------

/**
 * Retrieve per-app rate-limit overrides for a specific user-app pair.
 * Returns null when no override row exists.
 */
export async function getAppLimits(userId: string, appId: string) {
  const [row] = await db
    .select({
      maxTokensPerMin: appRateLimits.maxTokensPerMin,
      maxCostPerDay: appRateLimits.maxCostPerDay,
    })
    .from(appRateLimits)
    .where(
      and(
        eq(appRateLimits.userId, userId),
        eq(appRateLimits.clientId, appId)
      )
    );

  return row ?? null;
}

// ---------------------------------------------------------------------------
// updateAppLimits
// ---------------------------------------------------------------------------

/**
 * Upsert per-app rate-limit overrides. Creates a row if one does not already
 * exist for the given user-app pair; otherwise updates the existing row.
 */
export async function updateAppLimits(
  userId: string,
  appId: string,
  limits: {
    maxTokensPerMin?: number;
    maxCostPerDay?: string;
  }
) {
  const now = new Date();

  await db
    .insert(appRateLimits)
    .values({
      userId,
      clientId: appId,
      maxTokensPerMin: limits.maxTokensPerMin ?? null,
      maxCostPerDay: limits.maxCostPerDay ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [appRateLimits.userId, appRateLimits.clientId],
      set: {
        ...(limits.maxTokensPerMin !== undefined && {
          maxTokensPerMin: limits.maxTokensPerMin,
        }),
        ...(limits.maxCostPerDay !== undefined && {
          maxCostPerDay: limits.maxCostPerDay,
        }),
        updatedAt: now,
      },
    });
}

// ---------------------------------------------------------------------------
// checkRateLimit
// ---------------------------------------------------------------------------

/**
 * Check whether a request from a given user (and optionally a specific app)
 * is within the configured rate limits.
 *
 * Uses Upstash Ratelimit with a sliding window algorithm. When an appId is
 * provided, both the global user limit and the per-app limit are enforced;
 * the stricter (lower) limit governs.
 *
 * If Redis is not configured, rate limiting is skipped and the request is
 * always allowed.
 *
 * @returns An object with `allowed`, `remaining`, and `resetAt`.
 */
export async function checkRateLimit(
  userId: string,
  appId?: string
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const redis = getRedis();

  // If Redis is not configured, skip rate limiting
  if (!redis) {
    return {
      allowed: true,
      remaining: Number.MAX_SAFE_INTEGER,
      resetAt: new Date(Date.now() + 60_000),
    };
  }

  // Fetch the user's global settings
  const userLimits = await getUserLimits(userId);
  const globalTokensPerMin = userLimits.globalRateLimitTokensPerMin;

  // Determine effective limit (global vs per-app — take the lower one)
  let effectiveTokensPerMin = globalTokensPerMin;

  if (appId) {
    const appLimitsRow = await getAppLimits(userId, appId);
    if (appLimitsRow?.maxTokensPerMin != null) {
      effectiveTokensPerMin = Math.min(
        effectiveTokensPerMin,
        appLimitsRow.maxTokensPerMin
      );
    }
  }

  // Build the rate limiter with a sliding window of 1 minute
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(effectiveTokensPerMin, "1 m"),
    prefix: "ratelimit",
  });

  // Use the appropriate key depending on scope
  const key = appId ? `${userId}:${appId}` : userId;

  const result = await limiter.limit(key);

  return {
    allowed: result.success,
    remaining: result.remaining,
    resetAt: new Date(result.reset),
  };
}

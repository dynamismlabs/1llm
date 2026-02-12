// =============================================================================
// Health Check Endpoint — GET /api/health
// =============================================================================
//
// Returns system health status including PostgreSQL and Redis connectivity.
// Does NOT require authentication. Does NOT expose sensitive data.
// =============================================================================

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { Redis } from "@upstash/redis";

// ---------------------------------------------------------------------------
// Component health check helpers
// ---------------------------------------------------------------------------

interface ComponentHealth {
  status: "up" | "down";
  latencyMs: number;
}

async function checkDatabase(): Promise<ComponentHealth> {
  const start = performance.now();
  try {
    await db.execute(sql`SELECT 1`);
    return {
      status: "up",
      latencyMs: Math.round(performance.now() - start),
    };
  } catch {
    return {
      status: "down",
      latencyMs: Math.round(performance.now() - start),
    };
  }
}

async function checkRedis(): Promise<ComponentHealth> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return { status: "down", latencyMs: 0 };
  }

  const start = performance.now();
  try {
    const redis = new Redis({ url, token });
    await redis.ping();
    return {
      status: "up",
      latencyMs: Math.round(performance.now() - start),
    };
  } catch {
    return {
      status: "down",
      latencyMs: Math.round(performance.now() - start),
    };
  }
}

// ---------------------------------------------------------------------------
// GET /api/health
// ---------------------------------------------------------------------------

export async function GET() {
  const [database, redis] = await Promise.all([
    checkDatabase(),
    checkRedis(),
  ]);

  const redisConfigured = !!(
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  );

  // Healthy if DB is up and (Redis not configured OR Redis is up)
  const isHealthy =
    database.status === "up" &&
    (!redisConfigured || redis.status === "up");

  const body = {
    status: isHealthy ? ("healthy" as const) : ("unhealthy" as const),
    timestamp: new Date().toISOString(),
    version: "1.0.0",
    components: {
      database,
      redis,
    },
  };

  return NextResponse.json(body, {
    status: isHealthy ? 200 : 503,
  });
}

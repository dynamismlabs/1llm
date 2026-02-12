// =============================================================================
// Environment Variable Validation — Zod-based runtime validation
// =============================================================================

import { z } from "zod";

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const envSchema = z.object({
  // Database
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required — provide a PostgreSQL connection string"),

  // Better Auth
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z
    .string()
    .url("BETTER_AUTH_URL must be a valid URL (e.g. http://localhost:3000)"),

  // Encryption
  ENCRYPTION_KEY_V1: z
    .string()
    .min(1, "ENCRYPTION_KEY_V1 is required — generate with: openssl rand -base64 32"),

  // Upstash Redis (optional — rate limiting degrades gracefully without these)
  UPSTASH_REDIS_REST_URL: z
    .string()
    .url("UPSTASH_REDIS_REST_URL must be a valid URL")
    .optional(),
  UPSTASH_REDIS_REST_TOKEN: z
    .string()
    .min(1, "UPSTASH_REDIS_REST_TOKEN is required")
    .optional(),

  // Google OAuth (optional — social login disabled without these)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // Stripe (optional — features degrade gracefully without these)
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),
  STRIPE_PRICE_ID: z.string().optional().default(""),
});

// ---------------------------------------------------------------------------
// Validate & Export
// ---------------------------------------------------------------------------

function validateEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `\n\nEnvironment validation failed:\n${formatted}\n\nCheck your .env file or environment variables.\n`
    );
  }

  return result.data;
}

export const env = validateEnv();

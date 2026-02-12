import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getUserLimits, updateUserLimits } from "@/lib/rate-limit/service";
import { updateSettingsSchema } from "@/lib/validations";

// ---------------------------------------------------------------------------
// GET /api/settings
// ---------------------------------------------------------------------------

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  // Fetch user info from Better Auth user table
  const [userRow] = await db
    .select({
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(eq(user.id, userId));

  // Fetch user settings (rate limits + notification prefs)
  const settings = await getUserLimits(userId);

  return NextResponse.json({
    account: {
      name: userRow?.name ?? "",
      email: userRow?.email ?? "",
    },
    rateLimits: {
      globalRateLimitTokensPerMin: settings.globalRateLimitTokensPerMin,
      globalRateLimitCostPerDay: Number(settings.globalRateLimitCostPerDay),
    },
    notifications: {
      notifyUsageAlerts: settings.notifyUsageAlerts,
      notifyKeyExpiration: settings.notifyKeyExpiration,
    },
  });
}

// ---------------------------------------------------------------------------
// PATCH /api/settings
// ---------------------------------------------------------------------------

export async function PATCH(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  const result = updateSettingsSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: result.error.issues },
      { status: 422 }
    );
  }

  const data = result.data;
  const userId = session.user.id;

  // --- Update account information (user table) ---
  if (data.name !== undefined || data.email !== undefined) {
    const updates: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (data.name !== undefined) {
      updates.name = data.name;
    }

    if (data.email !== undefined) {
      // Check for email uniqueness
      const [existingUser] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, data.email));

      if (existingUser && existingUser.id !== userId) {
        return NextResponse.json(
          { error: "Email is already in use by another account" },
          { status: 409 }
        );
      }

      updates.email = data.email;
    }

    await db.update(user).set(updates).where(eq(user.id, userId));
  }

  // --- Update rate limits and notification preferences (userSettings table) ---
  const hasSettingsUpdate =
    data.globalRateLimitTokensPerMin !== undefined ||
    data.globalRateLimitCostPerDay !== undefined ||
    data.notifyUsageAlerts !== undefined ||
    data.notifyKeyExpiration !== undefined;

  if (hasSettingsUpdate) {
    await updateUserLimits(userId, {
      ...(data.globalRateLimitTokensPerMin !== undefined && {
        globalRateLimitTokensPerMin: data.globalRateLimitTokensPerMin,
      }),
      ...(data.globalRateLimitCostPerDay !== undefined && {
        globalRateLimitCostPerDay: data.globalRateLimitCostPerDay.toFixed(2),
      }),
      ...(data.notifyUsageAlerts !== undefined && {
        notifyUsageAlerts: data.notifyUsageAlerts,
      }),
      ...(data.notifyKeyExpiration !== undefined && {
        notifyKeyExpiration: data.notifyKeyExpiration,
      }),
    });
  }

  // Fetch and return the updated state
  const [updatedUser] = await db
    .select({
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(eq(user.id, userId));

  const updatedSettings = await getUserLimits(userId);

  return NextResponse.json({
    account: {
      name: updatedUser?.name ?? "",
      email: updatedUser?.email ?? "",
    },
    rateLimits: {
      globalRateLimitTokensPerMin:
        updatedSettings.globalRateLimitTokensPerMin,
      globalRateLimitCostPerDay: Number(
        updatedSettings.globalRateLimitCostPerDay
      ),
    },
    notifications: {
      notifyUsageAlerts: updatedSettings.notifyUsageAlerts,
      notifyKeyExpiration: updatedSettings.notifyKeyExpiration,
    },
  });
}

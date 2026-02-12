import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  appKeyPermissions,
  providerKeys,
  usageLogs,
} from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

// =============================================================================
// GET /api/apps/[id] — App detail with key permissions and usage
// =============================================================================

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const userId = session.user.id;

  // Get client info via plugin
  let clientName = "Unknown App";
  let clientLogo: string | null = null;
  let clientDescription: string | null = null;

  try {
    const client = await auth.api.getOAuthClientPublic({
      query: { client_id: id },
    });
    if (client) {
      clientName = (client.name as string) ?? clientName;
      clientLogo = (client.icon as string | null) ?? null;
    }
  } catch {
    return NextResponse.json({ error: "App not found" }, { status: 404 });
  }

  // Check user has a consent record for this app
  let consents: Array<{
    id: string;
    clientId: string;
    scopes: string[];
    createdAt: Date;
  }>;
  try {
    consents = await auth.api.getOAuthConsents({
      headers: reqHeaders,
    });
  } catch {
    consents = [];
  }

  const consent = consents.find((c) => c.clientId === id);

  // Get user's provider keys
  const userKeys = await db
    .select()
    .from(providerKeys)
    .where(eq(providerKeys.userId, userId));

  // Get existing permissions for this app
  const existingPermissions = await db
    .select()
    .from(appKeyPermissions)
    .where(
      and(
        eq(appKeyPermissions.userId, userId),
        eq(appKeyPermissions.clientId, id),
      ),
    );

  // Build permissions list: one entry per user key, with enabled state
  const permissions = userKeys.map((key) => {
    const perm = existingPermissions.find(
      (p) => p.providerKeyId === key.id,
    );
    return {
      providerKeyId: key.id,
      provider: key.provider,
      keyNickname: key.nickname,
      keyStatus: key.status,
      enabled: perm?.enabled ?? false,
      isDefault: perm?.isDefault ?? false,
      permissionId: perm?.id ?? null,
    };
  });

  // Aggregate usage stats
  const [totalUsage] = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
      totalCost: sql<string>`coalesce(sum(${usageLogs.providerCost}), 0)::text`,
      requestCount: sql<number>`count(*)::int`,
    })
    .from(usageLogs)
    .where(
      and(eq(usageLogs.userId, userId), eq(usageLogs.clientId, id)),
    );

  // Usage by provider
  const usageByProvider = await db
    .select({
      provider: usageLogs.provider,
      totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
      totalCost: sql<string>`coalesce(sum(${usageLogs.providerCost}), 0)::text`,
    })
    .from(usageLogs)
    .where(
      and(eq(usageLogs.userId, userId), eq(usageLogs.clientId, id)),
    )
    .groupBy(usageLogs.provider);

  return NextResponse.json({
    id,
    name: clientName,
    description: clientDescription,
    logoUrl: clientLogo,
    connectedAt: consent?.createdAt ?? null,
    scopes: consent?.scopes ?? [],
    status: consent ? "active" : "revoked",
    permissions,
    usage: {
      totalTokens: totalUsage?.totalTokens ?? 0,
      totalCost: totalUsage?.totalCost ?? "0",
      requestCount: totalUsage?.requestCount ?? 0,
      byProvider: usageByProvider,
    },
  });
}

// =============================================================================
// DELETE /api/apps/[id] — Revoke app access
// =============================================================================

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const userId = session.user.id;

  // Find the consent record for this client
  let consents: Array<{ id: string; clientId: string }>;
  try {
    consents = await auth.api.getOAuthConsents({
      headers: reqHeaders,
    });
  } catch {
    consents = [];
  }

  const consent = consents.find((c) => c.clientId === id);

  // Delete consent via plugin API
  if (consent) {
    try {
      await auth.api.deleteOAuthConsent({
        headers: reqHeaders,
        body: { id: consent.id },
      });
    } catch {
      // Continue cleanup even if this fails
    }
  }

  // Delete key permissions for this user-client pair
  await db
    .delete(appKeyPermissions)
    .where(
      and(
        eq(appKeyPermissions.userId, userId),
        eq(appKeyPermissions.clientId, id),
      ),
    );

  return NextResponse.json({ success: true });
}

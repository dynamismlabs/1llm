import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { appKeyPermissions, providerKeys } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

// =============================================================================
// POST /api/apps/consent-keys — Save key selections during OAuth consent
// =============================================================================

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  let body: { clientId?: string; keyIds?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 422 });
  }

  if (!body.clientId || typeof body.clientId !== "string") {
    return NextResponse.json(
      { error: "clientId is required" },
      { status: 422 },
    );
  }

  if (!Array.isArray(body.keyIds) || body.keyIds.length === 0) {
    return NextResponse.json(
      { error: "keyIds must be a non-empty array" },
      { status: 422 },
    );
  }

  // Validate that all keys belong to the authenticated user
  const userKeys = await db
    .select({ id: providerKeys.id })
    .from(providerKeys)
    .where(eq(providerKeys.userId, userId));

  const userKeyIds = new Set(userKeys.map((k) => k.id));

  for (const keyId of body.keyIds) {
    if (!userKeyIds.has(keyId)) {
      return NextResponse.json(
        { error: `Key ${keyId} does not belong to you` },
        { status: 403 },
      );
    }
  }

  // Upsert permissions for each selected key
  for (const keyId of body.keyIds) {
    const [existing] = await db
      .select()
      .from(appKeyPermissions)
      .where(
        and(
          eq(appKeyPermissions.userId, userId),
          eq(appKeyPermissions.clientId, body.clientId),
          eq(appKeyPermissions.providerKeyId, keyId),
        ),
      )
      .limit(1);

    if (existing) {
      await db
        .update(appKeyPermissions)
        .set({ enabled: true, updatedAt: new Date() })
        .where(eq(appKeyPermissions.id, existing.id));
    } else {
      await db.insert(appKeyPermissions).values({
        userId,
        clientId: body.clientId,
        providerKeyId: keyId,
        enabled: true,
      });
    }
  }

  return NextResponse.json({ success: true });
}

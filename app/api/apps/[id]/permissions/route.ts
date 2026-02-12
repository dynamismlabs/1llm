import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { appKeyPermissions, providerKeys } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

// =============================================================================
// PATCH /api/apps/[id]/permissions — Toggle key permission / set default
// =============================================================================

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: clientId } = await params;
  const userId = session.user.id;

  let body: { providerKeyId?: string; enabled?: boolean; isDefault?: boolean };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  if (!body.providerKeyId || typeof body.providerKeyId !== "string") {
    return NextResponse.json(
      { error: "providerKeyId is required" },
      { status: 422 }
    );
  }

  if (typeof body.enabled !== "boolean") {
    return NextResponse.json(
      { error: "enabled must be a boolean" },
      { status: 422 }
    );
  }

  const wantsDefault = body.isDefault === true;

  // If setting as default, clear isDefault on other keys for the same provider
  if (wantsDefault && body.enabled) {
    // Look up the provider for this key
    const [pk] = await db
      .select({ provider: providerKeys.provider })
      .from(providerKeys)
      .where(eq(providerKeys.id, body.providerKeyId))
      .limit(1);

    if (pk) {
      // Find all permission rows for the same (userId, clientId, provider)
      const sameProviderPerms = await db
        .select({
          permId: appKeyPermissions.id,
          providerKeyId: appKeyPermissions.providerKeyId,
        })
        .from(appKeyPermissions)
        .innerJoin(providerKeys, eq(providerKeys.id, appKeyPermissions.providerKeyId))
        .where(
          and(
            eq(appKeyPermissions.userId, userId),
            eq(appKeyPermissions.clientId, clientId),
            eq(providerKeys.provider, pk.provider)
          )
        );

      // Clear isDefault on all of them
      for (const p of sameProviderPerms) {
        if (p.providerKeyId !== body.providerKeyId) {
          await db
            .update(appKeyPermissions)
            .set({ isDefault: false, updatedAt: new Date() })
            .where(eq(appKeyPermissions.id, p.permId));
        }
      }
    }
  }

  // Check if permission already exists
  const [existing] = await db
    .select()
    .from(appKeyPermissions)
    .where(
      and(
        eq(appKeyPermissions.userId, userId),
        eq(appKeyPermissions.clientId, clientId),
        eq(appKeyPermissions.providerKeyId, body.providerKeyId)
      )
    )
    .limit(1);

  // When disabling, also clear isDefault
  const isDefault = body.enabled ? wantsDefault : false;

  if (existing) {
    // Update existing permission
    const [updated] = await db
      .update(appKeyPermissions)
      .set({ enabled: body.enabled, isDefault, updatedAt: new Date() })
      .where(eq(appKeyPermissions.id, existing.id))
      .returning();

    return NextResponse.json(updated);
  } else {
    // Create new permission
    const [created] = await db
      .insert(appKeyPermissions)
      .values({
        userId,
        clientId,
        providerKeyId: body.providerKeyId,
        enabled: body.enabled,
        isDefault,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  }
}

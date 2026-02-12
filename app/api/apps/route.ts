import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { usageLogs } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

// =============================================================================
// GET /api/apps — List user's connected apps (via plugin consent records)
// =============================================================================

export async function GET() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  // Get all consents for this user via the plugin API
  let consents: Array<{
    id: string;
    clientId: string;
    userId: string | null | undefined;
    scopes: string[];
    createdAt: Date;
    updatedAt: Date;
  }>;
  try {
    consents = await auth.api.getOAuthConsents({
      headers: reqHeaders,
    });
  } catch {
    return NextResponse.json([]);
  }

  if (!consents || consents.length === 0) {
    return NextResponse.json([]);
  }

  // Build the list of connected apps
  const apps = await Promise.all(
    consents.map(async (consent) => {
      // Get client info
      let clientName = "Unknown App";
      let clientLogo: string | null = null;
      let clientDescription: string | null = null;

      try {
        const client = await auth.api.getOAuthClientPublic({
          query: { client_id: consent.clientId },
        });
        if (client) {
          clientName = (client.name as string) ?? clientName;
          clientLogo = (client.icon as string | null) ?? null;
        }
      } catch {
        // Client may have been deleted
      }

      // Aggregate total tokens from usage logs
      const [usage] = await db
        .select({
          totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
        })
        .from(usageLogs)
        .where(
          and(
            eq(usageLogs.userId, userId),
            eq(usageLogs.clientId, consent.clientId),
          ),
        );

      return {
        id: consent.clientId,
        name: clientName,
        description: clientDescription,
        logoUrl: clientLogo,
        scopes: consent.scopes ?? [],
        connectedAt: consent.createdAt,
        tokensUsed: usage?.totalTokens ?? 0,
        status: "active" as const,
      };
    }),
  );

  return NextResponse.json(apps);
}

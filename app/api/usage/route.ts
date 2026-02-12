import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getUsageSummary } from "@/lib/metering/service";
import { db } from "@/lib/db";
import { providerKeys, usageLogs } from "@/lib/db/schema";
import { eq, count, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const searchParams = request.nextUrl.searchParams;

  // Default to current month
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const defaultEnd = now;

  const startDate = searchParams.get("startDate")
    ? new Date(searchParams.get("startDate")!)
    : defaultStart;
  const endDate = searchParams.get("endDate")
    ? new Date(searchParams.get("endDate")!)
    : defaultEnd;

  // Validate dates
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return NextResponse.json(
      { error: "Invalid date format" },
      { status: 422 }
    );
  }

  const summary = await getUsageSummary(userId, startDate, endDate);

  // Count provider keys for this user
  const [keyCountResult] = await db
    .select({ count: count() })
    .from(providerKeys)
    .where(eq(providerKeys.userId, userId));

  // Count distinct apps (clientIds) from usage_logs
  const [appCountResult] = await db
    .select({
      count: sql<number>`count(distinct ${usageLogs.clientId})::int`,
    })
    .from(usageLogs)
    .where(eq(usageLogs.userId, userId));

  return NextResponse.json({
    summary,
    keyCount: keyCountResult.count,
    appCount: appCountResult.count,
  });
}

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAppStats } from "@/lib/developers/service";

// =============================================================================
// GET /api/developers/apps/[id]/stats — get app stats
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

  const stats = await getAppStats(reqHeaders, id);

  if (!stats) {
    return NextResponse.json({ error: "App not found" }, { status: 404 });
  }

  return NextResponse.json(stats);
}

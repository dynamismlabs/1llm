import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { verifyKeyStatus } from "@/lib/vault/service";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const status = await verifyKeyStatus(id, session.user.id);
    return NextResponse.json({ status });
  } catch (error) {
    if (error instanceof Error && error.message === "Key not found or access denied") {
      return NextResponse.json({ error: "Key not found" }, { status: 404 });
    }
    throw error;
  }
}

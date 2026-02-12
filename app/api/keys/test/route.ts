import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { verifyKey } from "@/lib/vault/providers";

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { provider?: string; key?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  if (!body.provider || typeof body.provider !== "string") {
    return NextResponse.json(
      { error: "Provider is required" },
      { status: 422 }
    );
  }

  if (!body.key || typeof body.key !== "string" || body.key.trim() === "") {
    return NextResponse.json(
      { error: "API key is required" },
      { status: 422 }
    );
  }

  const valid = await verifyKey(body.provider, body.key.trim());

  return NextResponse.json({ valid });
}

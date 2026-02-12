import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { generateKey, listKeys } from "@/lib/api-keys/service";

export async function GET() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const keys = await listKeys(session.user.id);

  return NextResponse.json(keys);
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { name?: string; expiresAt?: string; providerKeyIds?: string[] };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return NextResponse.json(
      { error: "Name is required and must be a non-empty string" },
      { status: 422 }
    );
  }

  const providerKeyIds = Array.isArray(body.providerKeyIds) ? body.providerKeyIds : undefined;

  const result = await generateKey(
    session.user.id,
    body.name.trim(),
    body.expiresAt ? new Date(body.expiresAt) : undefined,
    providerKeyIds
  );

  return NextResponse.json(result, { status: 201 });
}

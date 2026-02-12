import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getKeys, storeKey } from "@/lib/vault/service";
import { detectProvider } from "@/lib/vault/providers";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const keys = await getKeys(session.user.id);
  return NextResponse.json(keys);
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { nickname?: string; key?: string; provider?: string; expiresAt?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  if (!body.nickname || typeof body.nickname !== "string" || body.nickname.trim() === "") {
    return NextResponse.json(
      { error: "Nickname is required and must be a non-empty string" },
      { status: 422 }
    );
  }

  if (!body.key || typeof body.key !== "string" || body.key.trim() === "") {
    return NextResponse.json(
      { error: "API key is required and must be a non-empty string" },
      { status: 422 }
    );
  }

  let provider = body.provider;

  if (!provider) {
    const detected = detectProvider(body.key);
    if (!detected) {
      return NextResponse.json(
        { error: "Unable to auto-detect provider. Please specify a provider." },
        { status: 422 }
      );
    }
    provider = detected;
  }

  const created = await storeKey(
    session.user.id,
    provider,
    body.nickname.trim(),
    body.key,
    body.expiresAt ? new Date(body.expiresAt) : undefined
  );

  return NextResponse.json(created, { status: 201 });
}

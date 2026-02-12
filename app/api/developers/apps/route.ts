import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { registerApp, listApps } from "@/lib/developers/service";

// =============================================================================
// GET /api/developers/apps — list developer's apps
// =============================================================================

export async function GET() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apps = await listApps(reqHeaders);

  return NextResponse.json(apps);
}

// =============================================================================
// POST /api/developers/apps — register a new app
// =============================================================================

export async function POST(request: NextRequest) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    name?: string;
    description?: string;
    redirectUris?: string[];
    logoUrl?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 },
    );
  }

  // Validate name
  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return NextResponse.json(
      { error: "Name is required and must be a non-empty string" },
      { status: 422 },
    );
  }

  // Validate redirectUris
  if (
    !body.redirectUris ||
    !Array.isArray(body.redirectUris) ||
    body.redirectUris.length === 0
  ) {
    return NextResponse.json(
      { error: "At least one redirect URI is required" },
      { status: 422 },
    );
  }

  // Validate each URI is a valid URL
  for (const uri of body.redirectUris) {
    if (typeof uri !== "string") {
      return NextResponse.json(
        { error: "Each redirect URI must be a string" },
        { status: 422 },
      );
    }
    try {
      new URL(uri);
    } catch {
      return NextResponse.json(
        { error: `Invalid redirect URI: ${uri}` },
        { status: 422 },
      );
    }
  }

  // Optional fields validation
  if (body.logoUrl !== undefined && body.logoUrl !== null && body.logoUrl !== "") {
    try {
      new URL(body.logoUrl);
    } catch {
      return NextResponse.json(
        { error: "Invalid logo URL" },
        { status: 422 },
      );
    }
  }

  const result = await registerApp(reqHeaders, {
    name: body.name.trim(),
    description: body.description?.trim(),
    redirectUris: body.redirectUris,
    logoUrl: body.logoUrl || undefined,
  });

  return NextResponse.json(result, { status: 201 });
}

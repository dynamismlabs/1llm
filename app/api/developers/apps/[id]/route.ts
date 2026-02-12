import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getApp, updateApp, deleteApp } from "@/lib/developers/service";

// =============================================================================
// GET /api/developers/apps/[id] — get app detail with stats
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

  const app = await getApp(reqHeaders, id);

  if (!app) {
    return NextResponse.json({ error: "App not found" }, { status: 404 });
  }

  return NextResponse.json(app);
}

// =============================================================================
// PATCH /api/developers/apps/[id] — update app
// =============================================================================

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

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

  // Validate name if provided
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim() === "") {
      return NextResponse.json(
        { error: "Name must be a non-empty string" },
        { status: 422 },
      );
    }
  }

  // Validate redirectUris if provided
  if (body.redirectUris !== undefined) {
    if (!Array.isArray(body.redirectUris) || body.redirectUris.length === 0) {
      return NextResponse.json(
        { error: "At least one redirect URI is required" },
        { status: 422 },
      );
    }
    for (const uri of body.redirectUris) {
      try {
        new URL(uri);
      } catch {
        return NextResponse.json(
          { error: `Invalid redirect URI: ${uri}` },
          { status: 422 },
        );
      }
    }
  }

  // Validate logoUrl if provided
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

  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name.trim();
  if (body.description !== undefined) updates.description = body.description;
  if (body.redirectUris !== undefined) updates.redirectUris = body.redirectUris;
  if (body.logoUrl !== undefined) updates.logoUrl = body.logoUrl;

  const updated = await updateApp(reqHeaders, id, updates);

  if (!updated) {
    return NextResponse.json({ error: "App not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}

// =============================================================================
// DELETE /api/developers/apps/[id] — delete app + cascade
// =============================================================================

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const deleted = await deleteApp(reqHeaders, id);

  if (!deleted) {
    return NextResponse.json({ error: "App not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

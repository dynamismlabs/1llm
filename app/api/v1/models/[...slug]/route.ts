import { NextRequest, NextResponse } from "next/server";
import { resolveAuth, AuthError } from "@/lib/proxy/auth";
import { getModelInfo } from "@/lib/proxy/models";

// =============================================================================
// GET /api/v1/models/[...slug]
// =============================================================================
//
// Returns details for a specific model identified by its composite ID.
// The slug segments are joined to reconstruct the model ID, e.g.:
//   /api/v1/models/openai/gpt-4o  ->  slug = ["openai", "gpt-4o"]  ->  "openai/gpt-4o"
// =============================================================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    // -------------------------------------------------------------------------
    // 1. Authenticate
    // -------------------------------------------------------------------------
    const authHeader = request.headers.get("authorization");
    await resolveAuth(authHeader);

    // -------------------------------------------------------------------------
    // 2. Reconstruct model ID from slug segments
    // -------------------------------------------------------------------------
    const { slug } = await params;
    const modelId = slug.join("/");

    // -------------------------------------------------------------------------
    // 3. Look up model info
    // -------------------------------------------------------------------------
    const modelInfo = getModelInfo(modelId);

    if (!modelInfo) {
      return NextResponse.json(
        {
          error: {
            message: `Model "${modelId}" not found`,
            type: "not_found",
            code: 404,
          },
        },
        { status: 404 }
      );
    }

    // -------------------------------------------------------------------------
    // 4. Return OpenRouter-compatible model detail
    // -------------------------------------------------------------------------
    const timestamp = Math.floor(Date.now() / 1000);

    return NextResponse.json({
      id: modelInfo.id,
      object: "model" as const,
      created: timestamp,
      owned_by: modelInfo.provider,
      name: modelInfo.name,
      context_length: modelInfo.contextLength,
      pricing: modelInfo.pricing,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        {
          error: {
            message: error.message,
            type: "auth_error",
            code: error.statusCode,
          },
        },
        { status: error.statusCode }
      );
    }

    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      {
        error: {
          message,
          type: "internal_error",
          code: 500,
        },
      },
      { status: 500 }
    );
  }
}

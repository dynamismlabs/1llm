import { NextRequest, NextResponse } from "next/server";
import { resolveAuth, AuthError } from "@/lib/proxy/auth";
import { getModelsForUser } from "@/lib/proxy/service";

// =============================================================================
// GET /api/v1/models
// =============================================================================
//
// Returns the list of models available to the authenticated user based on
// which provider keys they have stored. The response format is compatible
// with the OpenAI / OpenRouter models endpoint.
// =============================================================================

export async function GET(request: NextRequest) {
  try {
    // -------------------------------------------------------------------------
    // 1. Authenticate
    // -------------------------------------------------------------------------
    const authHeader = request.headers.get("authorization");
    const authContext = await resolveAuth(authHeader);

    // -------------------------------------------------------------------------
    // 2. Fetch available models for this user
    // -------------------------------------------------------------------------
    const models = await getModelsForUser(authContext.userId);

    // -------------------------------------------------------------------------
    // 3. Return OpenRouter-compatible response
    // -------------------------------------------------------------------------
    const timestamp = Math.floor(Date.now() / 1000);

    return NextResponse.json({
      data: models.map((m) => ({
        id: m.id,
        object: "model" as const,
        created: timestamp,
        owned_by: m.provider,
        name: m.name,
        context_length: m.contextLength,
        pricing: m.pricing,
      })),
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

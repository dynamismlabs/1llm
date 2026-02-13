import { oauthProviderResourceClient } from "@better-auth/oauth-provider/resource-client";
import { auth } from "@/lib/auth";
import { validateKey } from "@/lib/api-keys/service";
import type { AuthContext } from "@/lib/types/oauth";

// =============================================================================
// Auth Error
// =============================================================================

export class AuthError extends Error {
  constructor(
    message: string,
    public statusCode: number = 401,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

// =============================================================================
// Resource client for token verification
// =============================================================================

const resourceClient = oauthProviderResourceClient(auth);

// =============================================================================
// Public API
// =============================================================================

/**
 * Resolve the authentication context from an Authorization header value.
 *
 * Supports two auth methods:
 * 1. 1LLM API keys: Bearer tokens starting with "1llm_sk_" — hash-verify against api_keys table
 * 2. OAuth JWT access tokens: all other Bearer tokens — verify via plugin's JWT verification
 */
export async function resolveAuth(
  authHeader: string | null,
): Promise<AuthContext> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthError("Missing or invalid Authorization header", 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AuthError("Empty bearer token", 401);
  }

  // Route based on token format
  if (token.startsWith("1llm_sk_")) {
    return resolveApiKey(token);
  }

  return resolveOAuthToken(token);
}

// =============================================================================
// Internal Resolvers
// =============================================================================

async function resolveApiKey(token: string): Promise<AuthContext> {
  const result = await validateKey(token);
  if (!result) {
    throw new AuthError("Invalid or expired API key", 401);
  }

  return {
    userId: result.userId,
    authMethod: "api_key",
    apiKeyId: result.apiKeyId,
  };
}

async function resolveOAuthToken(token: string): Promise<AuthContext> {
  try {
    const baseUrl = process.env.BETTER_AUTH_URL || "http://localhost:3000";
    const payload = await resourceClient.getActions().verifyAccessToken(token, {
      jwksUrl: `${baseUrl}/api/auth/jwks`,
      verifyOptions: {
        audience: baseUrl,
        issuer: `${baseUrl}/api/auth`,
      },
    });

    const userId = payload.sub as string;
    const clientId = payload.client_id as string | undefined;
    const providerScopes = (payload.provider_scopes as string[] | undefined) ?? [];

    return {
      userId,
      authMethod: "oauth",
      clientId,
      scopes: providerScopes,
    };
  } catch (error) {
    console.error("[resolveOAuthToken] token verification failed:", error);
    console.error("[resolveOAuthToken] token prefix:", token.substring(0, 20));
    throw new AuthError("Invalid access token", 401);
  }
}

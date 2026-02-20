// =============================================================================
// Proxy Service — Main chat completion handler
// =============================================================================
//
// Orchestrates the full lifecycle of an LLM proxy request:
//
//   1. Parse & normalise the incoming request body
//   2. Verify auth context & key permissions
//   3. Locate and decrypt the user's provider key
//   4. Enforce rate limits
//   5. Forward the request to the upstream provider via Vercel AI SDK
//   6. Return streaming (SSE) or non-streaming (JSON) response
//   7. Record usage asynchronously
// =============================================================================

import crypto from "node:crypto";
import {
  generateText,
  streamText,
  type ModelMessage,
  type TextPart,
  type ImagePart,
  type ToolCallPart,
  type ToolResultPart,
} from "ai";
import type { AuthContext } from "@/lib/types/oauth";
import {
  parseModelId,
  createProviderForRequest,
  getAvailableModels,
  getModelInfo,
} from "./models";
import {
  normalizeRequest,
  formatNonStreamingResponse,
  convertToolsToAISDK,
  convertToolChoiceToAISDK,
} from "./format";
import { createSSEStream } from "./streaming";
import { getKeys, decryptKey, markKeyVerified } from "@/lib/vault/service";
import { checkRateLimit } from "@/lib/rate-limit/service";
import { recordUsage } from "@/lib/metering/service";
import { logError } from "@/lib/logging";
import { db } from "@/lib/db";
import { providerKeys, appKeyPermissions, apiKeyProviderKeys } from "@/lib/db/schema";
import { eq, and, or, isNull, gt } from "drizzle-orm";

// =============================================================================
// Error Types
// =============================================================================

/**
 * A structured proxy error that maps to an OpenRouter/OpenAI-compatible
 * error response envelope:
 *
 * ```json
 * { "error": { "message": "...", "type": "...", "code": 400 } }
 * ```
 */
export class ProxyError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public errorType: string = "proxy_error"
  ) {
    super(message);
    this.name = "ProxyError";
  }

  /** Serialise to the wire format expected by OpenRouter-compatible clients. */
  toJSON() {
    return {
      error: {
        message: this.message,
        type: this.errorType,
        code: this.statusCode,
      },
    };
  }
}

// =============================================================================
// Return Types
// =============================================================================

export interface StreamingResult {
  stream: ReadableStream<Uint8Array>;
  /** Resolves when usage information is available (after the stream ends). */
  usagePromise: Promise<{
    promptTokens: number;
    completionTokens: number;
  }>;
}

export interface NonStreamingResult {
  response: ReturnType<typeof formatNonStreamingResponse>;
  usage: {
    promptTokens: number;
    completionTokens: number;
  };
}

// =============================================================================
// Message Format Conversion (OpenAI/OpenRouter → AI SDK)
// =============================================================================

/**
 * Extract plain text from an OpenAI/OpenRouter content field.
 * Handles both `"string"` and `[{type:"text", text:"..."}]` formats.
 */
function extractTextContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((part: any) => part?.type === "text")
      .map((part: any) => part.text)
      .join("");
  }
  return String(content ?? "");
}

/**
 * Convert OpenAI/OpenRouter user message content to AI SDK format.
 * Passes through strings as-is; maps `image_url` parts to AI SDK `image` parts.
 */
function convertUserContent(
  content: unknown
): string | Array<TextPart | ImagePart> {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return String(content ?? "");

  return content.map((part: any): TextPart | ImagePart => {
    switch (part.type) {
      case "text":
        return { type: "text" as const, text: part.text };
      case "image_url":
        return { type: "image" as const, image: part.image_url?.url ?? part.image_url };
      default:
        return { type: "text" as const, text: "" };
    }
  });
}

// =============================================================================
// handleChatCompletion
// =============================================================================

/**
 * Process an incoming chat completion request against the authenticated
 * user's stored provider keys.
 *
 * @param body        - The raw request body in OpenAI/OpenRouter format.
 * @param authContext  - The resolved authentication context (from `resolveAuth`).
 * @returns Either a `StreamingResult` or a `NonStreamingResult` depending on
 *          the `stream` field of the request body.
 *
 * @throws ProxyError for all expected failure modes (bad model ID, missing
 *         key, rate limit exceeded, provider errors, etc.).
 */
export async function handleChatCompletion(
  body: Record<string, unknown>,
  authContext: AuthContext
): Promise<StreamingResult | NonStreamingResult> {
  const startTime = Date.now();

  // -------------------------------------------------------------------------
  // 1. Normalise the request
  // -------------------------------------------------------------------------
  const normalized = normalizeRequest(body);

  if (!normalized.model) {
    throw new ProxyError("Missing required field: model", 400, "invalid_request");
  }

  // -------------------------------------------------------------------------
  // 2. Parse the model identifier
  // -------------------------------------------------------------------------
  let provider: string;
  let model: string;
  try {
    ({ provider, model } = parseModelId(normalized.model));
  } catch {
    throw new ProxyError(
      `Invalid model ID "${normalized.model}": expected format "provider/model"`,
      400,
      "invalid_request"
    );
  }

  // -------------------------------------------------------------------------
  // 3. Check permissions
  // -------------------------------------------------------------------------
  if (authContext.authMethod === "oauth") {
    checkOAuthPermissions(authContext, provider);
  }
  // API key auth grants access to all of the user's keys — no extra check.

  // -------------------------------------------------------------------------
  // 4. Find and decrypt the user's key for this provider
  // -------------------------------------------------------------------------
  const { keyId, decryptedKey } = await resolveProviderKey(
    authContext,
    provider
  );

  // -------------------------------------------------------------------------
  // 5. Enforce rate limits
  // -------------------------------------------------------------------------
  const rateLimitResult = await checkRateLimit(
    authContext.userId,
    authContext.clientId
  );

  if (!rateLimitResult.allowed) {
    throw new ProxyError("Rate limit exceeded", 429, "rate_limit");
  }

  // -------------------------------------------------------------------------
  // 6. Prepare the AI SDK call
  // -------------------------------------------------------------------------
  const aiProvider = createProviderForRequest(provider, decryptedKey);
  const requestId = `chatcmpl-${crypto.randomUUID()}`;

  // Extract system/developer messages and build a single system prompt string.
  // AI SDK expects system messages as a separate `system` parameter, not in
  // the messages array.
  const systemMessages = normalized.messages.filter(
    (msg) => msg.role === "system" || msg.role === "developer"
  );
  const systemPrompt =
    systemMessages.length > 0
      ? systemMessages.map((msg) => extractTextContent(msg.content)).join("\n\n")
      : undefined;

  // Convert non-system messages from OpenAI/OpenRouter format to AI SDK format.
  const messages: ModelMessage[] = normalized.messages
    .filter((msg) => msg.role !== "system" && msg.role !== "developer")
    .map((msg): ModelMessage => {
      if (msg.role === "assistant") {
        const content: Array<TextPart | ToolCallPart> = [];
        const textContent = extractTextContent(msg.content);
        if (textContent) {
          content.push({ type: "text" as const, text: textContent });
        }
        if (Array.isArray((msg as any).tool_calls)) {
          for (const tc of (msg as any).tool_calls) {
            content.push({
              type: "tool-call" as const,
              toolCallId: tc.id,
              toolName: tc.function?.name,
              input: JSON.parse(tc.function?.arguments ?? "{}"),
            });
          }
        }
        return {
          role: "assistant" as const,
          content: content.length > 0 ? content : textContent,
        };
      }

      if (msg.role === "tool") {
        const toolResult: ToolResultPart = {
          type: "tool-result" as const,
          toolCallId: (msg as any).tool_call_id as string,
          toolName: "",
          output: {
            type: "text" as const,
            value: extractTextContent(msg.content),
          },
        };
        return {
          role: "tool" as const,
          content: [toolResult],
        };
      }

      // User messages — handle multimodal content (text + images)
      return {
        role: "user" as const,
        content: convertUserContent(msg.content),
      };
    });

  // Common parameters shared between generateText and streamText
  const commonParams = {
    model: aiProvider(model),
    ...(systemPrompt && { system: systemPrompt }),
    messages,
    ...(normalized.maxTokens !== undefined && {
      maxTokens: normalized.maxTokens,
    }),
    ...(normalized.temperature !== undefined && {
      temperature: normalized.temperature,
    }),
    ...(normalized.topP !== undefined && { topP: normalized.topP }),
    ...(normalized.frequencyPenalty !== undefined && {
      frequencyPenalty: normalized.frequencyPenalty,
    }),
    ...(normalized.presencePenalty !== undefined && {
      presencePenalty: normalized.presencePenalty,
    }),
    ...(normalized.stop !== undefined && {
      stopSequences: Array.isArray(normalized.stop)
        ? normalized.stop
        : [normalized.stop],
    }),
    ...(normalized.tools && {
      tools: convertToolsToAISDK(normalized.tools),
    }),
    ...(normalized.tools && normalized.toolChoice && {
      toolChoice: convertToolChoiceToAISDK(normalized.toolChoice),
    }),
    maxSteps: 1, // Prevent AI SDK from auto-executing multi-step tool loops
  };

  // -------------------------------------------------------------------------
  // 7. Streaming path
  // -------------------------------------------------------------------------
  if (normalized.stream) {
    const result = streamText(commonParams);

    const sseStream = createSSEStream(result.fullStream, normalized.model, requestId);

    // Build a promise that resolves with usage once the stream completes
    const usagePromise = Promise.resolve(result.usage).then((usage) => {
      const promptTokens = usage?.inputTokens ?? 0;
      const completionTokens = usage?.outputTokens ?? 0;

      // Fire-and-forget usage recording
      recordUsageEvent({
        authContext,
        requestId,
        provider,
        model: normalized.model,
        keyId,
        promptTokens,
        completionTokens,
        latencyMs: Date.now() - startTime,
        status: "success",
      }).catch((e) => logError(e, { op: "recordUsage", requestId, keyId }));

      // Fire-and-forget key verification
      markKeyVerified(keyId).catch((e) => logError(e, { op: "markKeyVerified", keyId }));

      return { promptTokens, completionTokens };
    });

    return { stream: sseStream, usagePromise };
  }

  // -------------------------------------------------------------------------
  // 8. Non-streaming path
  // -------------------------------------------------------------------------
  try {
    const result = await generateText(commonParams);

    const promptTokens = result.usage?.inputTokens ?? 0;
    const completionTokens = result.usage?.outputTokens ?? 0;
    const latencyMs = Date.now() - startTime;

    // Map AI SDK toolCalls to the shape expected by formatNonStreamingResponse
    const toolCalls = result.toolCalls?.map((tc: any) => ({
      toolCallId: tc.toolCallId,
      toolName: tc.toolName,
      args: tc.input,
    }));

    const response = formatNonStreamingResponse(
      {
        text: result.text,
        finishReason: result.finishReason,
        usage: { promptTokens, completionTokens },
        ...(toolCalls && toolCalls.length > 0 && { toolCalls }),
      },
      normalized.model,
      requestId
    );

    // Fire-and-forget usage recording
    recordUsageEvent({
      authContext,
      requestId,
      provider,
      model: normalized.model,
      keyId,
      promptTokens,
      completionTokens,
      latencyMs,
      status: "success",
    }).catch((e) => logError(e, { op: "recordUsage", requestId, keyId }));

    // Fire-and-forget key verification
    markKeyVerified(keyId).catch((e) => logError(e, { op: "markKeyVerified", keyId }));

    return {
      response,
      usage: { promptTokens, completionTokens },
    };
  } catch (error) {
    // Record the failed attempt
    recordUsageEvent({
      authContext,
      requestId,
      provider,
      model: normalized.model,
      keyId,
      promptTokens: 0,
      completionTokens: 0,
      latencyMs: Date.now() - startTime,
      status: "error",
      errorMessage:
        error instanceof Error ? error.message : "Unknown provider error",
    }).catch((e) => logError(e, { op: "recordUsage", requestId, keyId }));

    if (error instanceof ProxyError) throw error;

    throw new ProxyError(
      error instanceof Error ? error.message : "Provider request failed",
      502,
      "provider_error"
    );
  }
}

// =============================================================================
// getModelsForUser
// =============================================================================

/**
 * Return the list of models available to a given user based on which
 * provider keys they have stored.
 */
export async function getModelsForUser(userId: string) {
  const keys = await getKeys(userId);
  const uniqueProviders = [...new Set(keys.map((k) => k.provider))];
  return getAvailableModels(uniqueProviders);
}

// =============================================================================
// Internal Helpers
// =============================================================================

/**
 * Verify that an OAuth-authenticated client has permission to use the
 * requested provider.
 *
 * Accepted scope patterns:
 *   - `provider:*`          — access to all providers
 *   - `provider:{name}`     — access to a specific provider (e.g. "provider:openai")
 *   - `key:{keyId}`         — access to a specific key
 *
 * @throws ProxyError (403) if the required scope is missing.
 */
function checkOAuthPermissions(
  authContext: AuthContext,
  provider: string
): void {
  const scopes = authContext.scopes ?? [];

  const hasWildcard = scopes.includes("provider:*");
  const hasProviderScope = scopes.includes(`provider:${provider}`);
  const hasAnyKeyScope = scopes.some((s) => s.startsWith("key:"));

  if (!hasWildcard && !hasProviderScope && !hasAnyKeyScope) {
    throw new ProxyError(
      `Insufficient scope: access to provider "${provider}" is not permitted`,
      403,
      "insufficient_scope"
    );
  }
}

/**
 * Locate the user's stored key for the requested provider, respecting
 * OAuth key-level scoping when applicable.
 *
 * For OAuth clients with `key:{id}` scopes, only explicitly permitted keys
 * are considered. For API-key auth and OAuth clients without key scopes,
 * any matching provider key owned by the user is acceptable.
 *
 * @throws ProxyError (404) when no suitable key exists.
 */
async function resolveProviderKey(
  authContext: AuthContext,
  provider: string
): Promise<{ keyId: string; decryptedKey: string }> {
  const { userId } = authContext;

  // Check if the OAuth context has key-level scopes
  const keyScopes =
    authContext.authMethod === "oauth"
      ? (authContext.scopes ?? [])
          .filter((s) => s.startsWith("key:"))
          .map((s) => s.slice(4)) // strip "key:" prefix
      : [];

  let matchedKeyId: string | undefined;

  if (authContext.authMethod === "oauth" && keyScopes.length > 0) {
    // OAuth with key scopes — look up from appKeyPermissions
    const rows = await db
      .select({
        providerKeyId: appKeyPermissions.providerKeyId,
        isDefault: appKeyPermissions.isDefault,
      })
      .from(appKeyPermissions)
      .innerJoin(providerKeys, eq(providerKeys.id, appKeyPermissions.providerKeyId))
      .where(
        and(
          eq(appKeyPermissions.userId, userId),
          eq(appKeyPermissions.clientId, authContext.clientId!),
          eq(appKeyPermissions.enabled, true),
          eq(providerKeys.provider, provider)
        )
      );

    // Further filter by the key scopes if present
    const permittedKeyIds = new Set(keyScopes);
    const eligible = rows.filter(
      (r) => permittedKeyIds.has(r.providerKeyId)
    );

    if (eligible.length > 0) {
      // Prefer the default key if one is marked
      const defaultRow = eligible.find((r) => r.isDefault);
      matchedKeyId = defaultRow?.providerKeyId ?? eligible[0].providerKeyId;
    }
  } else if (authContext.authMethod === "oauth" && authContext.clientId) {
    // OAuth without key scopes — look up enabled app key permissions for
    // this client, or fall back to any key for the provider.
    const permissionRows = await db
      .select({
        providerKeyId: appKeyPermissions.providerKeyId,
        isDefault: appKeyPermissions.isDefault,
      })
      .from(appKeyPermissions)
      .innerJoin(providerKeys, eq(providerKeys.id, appKeyPermissions.providerKeyId))
      .where(
        and(
          eq(appKeyPermissions.userId, userId),
          eq(appKeyPermissions.clientId, authContext.clientId),
          eq(appKeyPermissions.enabled, true),
          eq(providerKeys.provider, provider)
        )
      );

    if (permissionRows.length > 0) {
      // Prefer the default key if one is marked
      const defaultRow = permissionRows.find((r) => r.isDefault);
      matchedKeyId = defaultRow?.providerKeyId ?? permissionRows[0].providerKeyId;
    } else {
      // Fallback: use any key the user has for this provider
      matchedKeyId = await findAnyProviderKey(userId, provider);
    }
  } else {
    // API-key auth — check for bound provider keys first, then fall back
    if (authContext.apiKeyId) {
      matchedKeyId = await findBoundProviderKey(authContext.apiKeyId, provider);
    }
    if (!matchedKeyId) {
      matchedKeyId = await findAnyProviderKey(userId, provider);
    }
  }

  if (!matchedKeyId) {
    throw new ProxyError(
      `No API key found for provider "${provider}". Please add a key in your dashboard.`,
      404,
      "key_not_found"
    );
  }

  // Decrypt the key
  try {
    const rawKey = await decryptKey(matchedKeyId, userId);
    return { keyId: matchedKeyId, decryptedKey: rawKey };
  } catch {
    throw new ProxyError(
      "Failed to decrypt provider key",
      500,
      "internal_error"
    );
  }
}

/**
 * Find any provider key belonging to the user for a given provider slug.
 */
async function findAnyProviderKey(
  userId: string,
  provider: string
): Promise<string | undefined> {
  const [row] = await db
    .select({ id: providerKeys.id })
    .from(providerKeys)
    .where(
      and(
        eq(providerKeys.userId, userId),
        eq(providerKeys.provider, provider),
        or(isNull(providerKeys.expiresAt), gt(providerKeys.expiresAt, new Date()))
      )
    )
    .limit(1);

  return row?.id;
}

/**
 * Find a provider key bound to a specific API key for a given provider.
 * Returns undefined if no binding exists (caller should fall back).
 */
async function findBoundProviderKey(
  apiKeyId: string,
  provider: string
): Promise<string | undefined> {
  const [row] = await db
    .select({ providerKeyId: apiKeyProviderKeys.providerKeyId })
    .from(apiKeyProviderKeys)
    .innerJoin(providerKeys, eq(providerKeys.id, apiKeyProviderKeys.providerKeyId))
    .where(
      and(
        eq(apiKeyProviderKeys.apiKeyId, apiKeyId),
        eq(providerKeys.provider, provider),
        or(isNull(providerKeys.expiresAt), gt(providerKeys.expiresAt, new Date()))
      )
    )
    .limit(1);

  return row?.providerKeyId;
}

/**
 * Record a usage event asynchronously. This is a thin wrapper around
 * `recordUsage` that assembles the `UsageEvent` from proxy context.
 */
async function recordUsageEvent(params: {
  authContext: AuthContext;
  requestId: string;
  provider: string;
  model: string;
  keyId: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  status: "success" | "error" | "rate_limited";
  errorMessage?: string;
}): Promise<void> {
  const totalTokens = params.promptTokens + params.completionTokens;

  // Estimate provider cost from the model registry pricing
  const modelInfo = getModelInfo(params.model);
  let providerCost = 0;
  if (modelInfo) {
    providerCost =
      (params.promptTokens / 1_000_000) * modelInfo.pricing.prompt +
      (params.completionTokens / 1_000_000) * modelInfo.pricing.completion;
  }

  await recordUsage({
    userId: params.authContext.userId,
    clientId: params.authContext.clientId,
    apiKeyId: params.authContext.apiKeyId,
    providerKeyId: params.keyId,
    requestId: params.requestId,
    provider: params.provider,
    model: params.model,
    inputTokens: params.promptTokens,
    outputTokens: params.completionTokens,
    totalTokens,
    providerCost,
    latencyMs: params.latencyMs,
    status: params.status,
    errorMessage: params.errorMessage,
  });
}

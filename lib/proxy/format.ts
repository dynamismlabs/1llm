// =============================================================================
// Request / Response format normalisation
// =============================================================================
//
// Converts between the OpenRouter-compatible wire format and the internal
// representation used by the Vercel AI SDK proxy layer.
// =============================================================================

/**
 * Normalised internal request shape.  Fields map 1-to-1 to the AI SDK
 * `generateText` / `streamText` options wherever possible.
 */
export interface NormalizedRequest {
  model: string;
  messages: Array<{ role: string; content: unknown; [key: string]: unknown }>;
  stream: boolean;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string | string[];
  n?: number;
}

/**
 * Take a raw request body (from the client, in OpenRouter / OpenAI format)
 * and return a consistently-shaped `NormalizedRequest`.
 *
 * Handles the ambiguity between `max_tokens` and `max_completion_tokens`
 * that different clients may send.
 */
export function normalizeRequest(body: Record<string, unknown>): NormalizedRequest {
  const maxTokens =
    (body.max_tokens as number | undefined) ??
    (body.max_completion_tokens as number | undefined);

  return {
    model: body.model as string,
    messages: (body.messages ?? []) as NormalizedRequest["messages"],
    stream: body.stream === true,
    ...(body.temperature !== undefined && {
      temperature: body.temperature as number,
    }),
    ...(maxTokens !== undefined && { maxTokens }),
    ...(body.top_p !== undefined && { topP: body.top_p as number }),
    ...(body.frequency_penalty !== undefined && {
      frequencyPenalty: body.frequency_penalty as number,
    }),
    ...(body.presence_penalty !== undefined && {
      presencePenalty: body.presence_penalty as number,
    }),
    ...(body.stop !== undefined && {
      stop: body.stop as string | string[],
    }),
    ...(body.n !== undefined && { n: body.n as number }),
  };
}

// =============================================================================
// Non-streaming response
// =============================================================================

/**
 * Shape an AI SDK `generateText` result into the OpenRouter / OpenAI
 * `chat.completion` response envelope.
 */
export function formatNonStreamingResponse(
  result: {
    text?: string;
    finishReason?: string;
    usage?: { promptTokens?: number; completionTokens?: number };
  },
  model: string,
  requestId: string
) {
  const promptTokens = result.usage?.promptTokens ?? 0;
  const completionTokens = result.usage?.completionTokens ?? 0;

  return {
    id: requestId,
    object: "chat.completion" as const,
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: {
          role: "assistant" as const,
          content: result.text ?? "",
        },
        finish_reason: result.finishReason ?? "stop",
      },
    ],
    usage: {
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: promptTokens + completionTokens,
    },
  };
}

// =============================================================================
// Streaming chunk
// =============================================================================

/**
 * Shape a single streaming chunk into the OpenRouter / OpenAI
 * `chat.completion.chunk` SSE payload.
 *
 * `chunk.isFirst` should be `true` for the very first chunk in the stream so
 * the `role` field is included in the delta.  `chunk.isLast` should be `true`
 * for the final chunk so `finish_reason` is populated.
 */
export function formatStreamChunk(
  chunk: {
    text?: string;
    isFirst?: boolean;
    isLast?: boolean;
    finishReason?: string;
  },
  model: string,
  requestId: string
) {
  return {
    id: requestId,
    object: "chat.completion.chunk" as const,
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        delta: {
          content: chunk.text ?? "",
          ...(chunk.isFirst ? { role: "assistant" as const } : {}),
        },
        finish_reason: chunk.isLast
          ? chunk.finishReason ?? "stop"
          : null,
      },
    ],
  };
}

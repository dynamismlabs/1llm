// =============================================================================
// Request / Response format normalisation
// =============================================================================
//
// Converts between the OpenRouter-compatible wire format and the internal
// representation used by the Vercel AI SDK proxy layer.
// =============================================================================

import { tool as aiTool, jsonSchema } from "ai";
import type { ToolSet } from "ai";

// =============================================================================
// Tool-related types (OpenAI wire format)
// =============================================================================

export type OpenAITool = {
  type: "function";
  function: { name: string; description?: string; parameters?: object };
};

export type OpenAIToolChoice =
  | "auto"
  | "required"
  | "none"
  | { type: "function"; function: { name: string } };

export type OpenAIToolCallDelta = {
  index: number;
  id?: string;
  type?: "function";
  function?: { name?: string; arguments?: string };
};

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
  tools?: OpenAITool[];
  toolChoice?: OpenAIToolChoice;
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
    ...(Array.isArray(body.tools) && body.tools.length > 0 && {
      tools: body.tools as OpenAITool[],
    }),
    ...(body.tool_choice !== undefined && {
      toolChoice: body.tool_choice as OpenAIToolChoice,
    }),
  };
}

// =============================================================================
// Tool conversion helpers
// =============================================================================

/**
 * Convert an array of OpenAI-format tool definitions to the AI SDK `ToolSet`
 * format (an object map keyed by tool name).
 *
 * No `execute` function is provided because we're a proxy — the client is
 * responsible for executing tool calls and sending results back.
 */
export function convertToolsToAISDK(tools: OpenAITool[]): ToolSet {
  const result: ToolSet = {};
  for (const t of tools) {
    result[t.function.name] = aiTool({
      description: t.function.description,
      inputSchema: jsonSchema(
        (t.function.parameters as any) ?? { type: "object" }
      ),
    });
  }
  return result;
}

/**
 * Convert an OpenAI-format `tool_choice` value to the AI SDK equivalent.
 *
 * - `"auto"` / `"required"` / `"none"` pass through as-is.
 * - `{ type: "function", function: { name } }` maps to `{ type: "tool", toolName: name }`.
 */
export function convertToolChoiceToAISDK(
  choice: OpenAIToolChoice
): "auto" | "required" | "none" | { type: "tool"; toolName: string } {
  if (typeof choice === "string") return choice;
  return { type: "tool", toolName: choice.function.name };
}

// =============================================================================
// Finish reason mapping
// =============================================================================

const FINISH_REASON_MAP: Record<string, string> = {
  "tool-calls": "tool_calls",
  "content-filter": "content_filter",
};

/**
 * Map AI SDK finish reasons to OpenAI wire-format finish reasons.
 * Passes through unknown reasons unchanged.
 */
export function mapFinishReason(reason: string | undefined): string {
  if (!reason) return "stop";
  return FINISH_REASON_MAP[reason] ?? reason;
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
    toolCalls?: Array<{ toolCallId: string; toolName: string; args: unknown }>;
  },
  model: string,
  requestId: string
) {
  const promptTokens = result.usage?.promptTokens ?? 0;
  const completionTokens = result.usage?.completionTokens ?? 0;

  const hasToolCalls = result.toolCalls && result.toolCalls.length > 0;

  const message: Record<string, unknown> = {
    role: "assistant" as const,
    content: hasToolCalls ? (result.text || null) : (result.text ?? ""),
  };

  if (hasToolCalls) {
    message.tool_calls = result.toolCalls!.map((tc) => ({
      id: tc.toolCallId,
      type: "function" as const,
      function: {
        name: tc.toolName,
        arguments: typeof tc.args === "string" ? tc.args : JSON.stringify(tc.args),
      },
    }));
  }

  return {
    id: requestId,
    object: "chat.completion" as const,
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message,
        finish_reason: mapFinishReason(result.finishReason),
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
    toolCalls?: OpenAIToolCallDelta[];
    isFirst?: boolean;
    isLast?: boolean;
    finishReason?: string;
  },
  model: string,
  requestId: string
) {
  const delta: Record<string, unknown> = {};

  if (chunk.isFirst) {
    delta.role = "assistant" as const;
  }

  // Only include content when there's actual text
  if (chunk.text) {
    delta.content = chunk.text;
  }

  if (chunk.toolCalls && chunk.toolCalls.length > 0) {
    delta.tool_calls = chunk.toolCalls;
  }

  return {
    id: requestId,
    object: "chat.completion.chunk" as const,
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        delta,
        finish_reason: chunk.isLast
          ? mapFinishReason(chunk.finishReason)
          : null,
      },
    ],
  };
}

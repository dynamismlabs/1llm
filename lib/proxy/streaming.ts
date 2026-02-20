// =============================================================================
// SSE Stream Transformation
// =============================================================================
//
// Converts an AI SDK fullStream into an OpenAI-compatible Server-Sent Events
// stream. Each chunk is formatted as:
//
//   data: {"id":"chatcmpl-...","object":"chat.completion.chunk",...}\n\n
//
// The stream terminates with:
//
//   data: [DONE]\n\n
// =============================================================================

import { formatStreamChunk } from "./format";

/**
 * Create an SSE ReadableStream from an AI SDK `fullStream`.
 *
 * The returned stream emits `Uint8Array` chunks suitable for direct use as
 * the body of an HTTP `Response`. Each logical chunk is formatted as an
 * OpenAI-compatible SSE `data:` line followed by two newlines.
 *
 * Handles the `TextStreamPart` discriminated union from `fullStream`:
 * - `text-delta`: Emit text content chunk
 * - `tool-call-streaming-start`: Emit initial tool call delta with id, type, function.name
 * - `tool-call-delta`: Emit incremental function.arguments delta
 * - `finish`: Capture finishReason for the final chunk
 *
 * @param aiStream - A `ReadableStream` from the AI SDK `fullStream`.
 * @param model    - The composite model identifier (e.g. "openai/gpt-4o")
 *                   included in every SSE payload.
 * @param requestId - A unique request identifier (e.g. "chatcmpl-<uuid>")
 *                    included in every SSE payload.
 */
export function createSSEStream(
  aiStream: ReadableStream<unknown>,
  model: string,
  requestId: string
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let isFirst = true;
  // Track tool call index by toolCallId (OpenAI uses index-based addressing)
  const toolCallIndexMap = new Map<string, number>();
  let nextToolCallIndex = 0;
  let finishReason: string | undefined;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = aiStream.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const event = value as Record<string, unknown>;
          const eventType = event?.type as string | undefined;

          if (eventType === "text-delta") {
            const text = event.textDelta as string;
            if (text) {
              const chunk = formatStreamChunk(
                { text, isFirst, isLast: false },
                model,
                requestId
              );
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)
              );
              isFirst = false;
            }
          } else if (eventType === "tool-input-start") {
            const toolCallId = event.id as string;
            const toolName = event.toolName as string;

            // Assign an index for this tool call
            const index = nextToolCallIndex++;
            toolCallIndexMap.set(toolCallId, index);

            const chunk = formatStreamChunk(
              {
                isFirst,
                isLast: false,
                toolCalls: [
                  {
                    index,
                    id: toolCallId,
                    type: "function",
                    function: { name: toolName, arguments: "" },
                  },
                ],
              },
              model,
              requestId
            );
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)
            );
            isFirst = false;
          } else if (eventType === "tool-input-delta") {
            const toolCallId = event.id as string;
            const argsTextDelta = event.delta as string;
            const index = toolCallIndexMap.get(toolCallId) ?? 0;

            if (argsTextDelta) {
              const chunk = formatStreamChunk(
                {
                  isFirst: false,
                  isLast: false,
                  toolCalls: [
                    {
                      index,
                      function: { arguments: argsTextDelta },
                    },
                  ],
                },
                model,
                requestId
              );
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)
              );
            }
          } else if (eventType === "finish") {
            finishReason = event.finishReason as string | undefined;
          }
          // All other event types (tool-call, step-finish, etc.) are ignored
        }

        // Emit the final chunk with the captured finish_reason
        const finalChunk = formatStreamChunk(
          { isFirst: false, isLast: true, finishReason },
          model,
          requestId
        );
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(finalChunk)}\n\n`)
        );

        // Emit the [DONE] sentinel to signal stream termination
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (error) {
        // Surface errors to the consumer so they can handle them
        controller.error(error);
      } finally {
        reader.releaseLock();
      }
    },
  });
}

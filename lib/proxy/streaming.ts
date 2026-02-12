// =============================================================================
// SSE Stream Transformation
// =============================================================================
//
// Converts an AI SDK stream into an OpenAI-compatible Server-Sent Events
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
 * Create an SSE ReadableStream from an AI SDK text stream.
 *
 * The returned stream emits `Uint8Array` chunks suitable for direct use as
 * the body of an HTTP `Response`. Each logical chunk is formatted as an
 * OpenAI-compatible SSE `data:` line followed by two newlines.
 *
 * @param aiStream - A `ReadableStream` from the AI SDK (e.g. `textStream`
 *                   from `streamText`). Chunks may be plain strings (from
 *                   `textStream`) or structured objects (from `fullStream`).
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

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = aiStream.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // The AI SDK textStream yields plain strings.
          // The fullStream yields objects with a textDelta or text property.
          const text =
            typeof value === "string"
              ? value
              : (value as Record<string, unknown>)?.textDelta ??
                (value as Record<string, unknown>)?.text ??
                "";

          if (text) {
            const chunk = formatStreamChunk(
              { text: text as string, isFirst, isLast: false },
              model,
              requestId
            );
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)
            );
            isFirst = false;
          }
        }

        // Emit the final chunk with a finish_reason of "stop"
        const finalChunk = formatStreamChunk(
          { text: "", isFirst: false, isLast: true, finishReason: "stop" },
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

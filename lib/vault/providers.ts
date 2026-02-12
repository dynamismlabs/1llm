// =============================================================================
// Provider Detection and Key Verification
// =============================================================================

/**
 * All LLM providers supported by 1LLM.
 */
export const SUPPORTED_PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "groq",
  "mistral",
  "perplexity",
  "together",
  "cohere",
] as const;

export type SupportedProvider = (typeof SUPPORTED_PROVIDERS)[number];

/**
 * Auto-detect the LLM provider based on the API key prefix.
 *
 * Known prefix patterns:
 *   sk-ant-  → anthropic
 *   sk-      → openai  (but NOT sk-ant-)
 *   gsk_     → groq
 *   AIza     → google
 *
 * Returns null if the provider cannot be determined from the prefix.
 */
export function detectProvider(keyPrefix: string): SupportedProvider | null {
  if (keyPrefix.startsWith("sk-ant-")) {
    return "anthropic";
  }
  if (keyPrefix.startsWith("sk-")) {
    return "openai";
  }
  if (keyPrefix.startsWith("gsk_")) {
    return "groq";
  }
  if (keyPrefix.startsWith("AIza")) {
    return "google";
  }
  return null;
}

/**
 * Verify that an API key is valid by making a lightweight test request
 * to the provider's API. Returns true if the key is accepted (2xx status),
 * false otherwise.
 *
 * This function is intended for server-side use only.
 */
export async function verifyKey(
  provider: string,
  rawKey: string
): Promise<boolean> {
  try {
    let response: Response;

    switch (provider) {
      case "openai": {
        response = await fetch("https://api.openai.com/v1/models", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${rawKey}`,
          },
        });
        break;
      }

      case "anthropic": {
        response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": rawKey,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-3-haiku-20240307",
            max_tokens: 1,
            messages: [{ role: "user", content: "hi" }],
          }),
        });
        break;
      }

      case "google": {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(rawKey)}`,
          { method: "GET" }
        );
        break;
      }

      case "groq": {
        response = await fetch(
          "https://api.groq.com/openai/v1/models",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${rawKey}`,
            },
          }
        );
        break;
      }

      default: {
        // For providers without a known verification endpoint we cannot
        // confirm validity. Return false to leave the key in "pending" state.
        return false;
      }
    }

    return response.ok; // true for any 2xx status
  } catch {
    // Network errors, DNS failures, timeouts, etc.
    return false;
  }
}

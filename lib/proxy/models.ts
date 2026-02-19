import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createMistral } from '@ai-sdk/mistral';

// =============================================================================
// Model ID Parsing
// =============================================================================

/**
 * Parse a composite model ID like "openai/gpt-4o" into its provider and model
 * components.
 *
 * @throws Error if the modelId does not contain a "/" separator.
 */
export function parseModelId(modelId: string): {
  provider: string;
  model: string;
} {
  const slashIndex = modelId.indexOf('/');
  if (slashIndex === -1) {
    throw new Error(`Invalid model ID "${modelId}": expected format "provider/model"`);
  }
  return {
    provider: modelId.slice(0, slashIndex),
    model: modelId.slice(slashIndex + 1),
  };
}

// =============================================================================
// Provider Map — factory functions keyed by provider name
// =============================================================================

/**
 * Each factory accepts a runtime API key and returns a provider instance from
 * the Vercel AI SDK. Providers that expose an OpenAI-compatible API (Groq,
 * Perplexity, Together) use `createOpenAI` with a custom `baseURL`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PROVIDER_MAP: Record<string, (key: string) => any> = {
  openai: (key) => createOpenAI({ apiKey: key }),
  anthropic: (key) => createAnthropic({ apiKey: key }),
  google: (key) => createGoogleGenerativeAI({ apiKey: key }),
  groq: (key) =>
    createOpenAI({
      apiKey: key,
      baseURL: 'https://api.groq.com/openai/v1',
    }),
  mistral: (key) => createMistral({ apiKey: key }),
  perplexity: (key) =>
    createOpenAI({
      apiKey: key,
      baseURL: 'https://api.perplexity.ai',
    }),
  together: (key) =>
    createOpenAI({
      apiKey: key,
      baseURL: 'https://api.together.xyz/v1',
    }),
};

// =============================================================================
// Provider Instantiation
// =============================================================================

/**
 * Create a provider instance for a given provider name using the supplied
 * decrypted API key.
 *
 * @throws Error if the provider is not in PROVIDER_MAP.
 */
export function createProviderForRequest(providerName: string, decryptedKey: string) {
  const factory = PROVIDER_MAP[providerName];
  if (!factory) {
    throw new Error(`Unsupported provider: ${providerName}`);
  }
  return factory(decryptedKey);
}

// =============================================================================
// Model Registry
// =============================================================================

export interface ModelInfo {
  /** Composite ID — e.g. "openai/gpt-4o" */
  id: string;
  /** Human-readable display name */
  name: string;
  /** Provider slug — e.g. "openai" */
  provider: string;
  /** Provider-specific model identifier — e.g. "gpt-4o" */
  modelId: string;
  /** Maximum context window in tokens */
  contextLength: number;
  /** Pricing per 1 000 000 tokens (USD) */
  pricing: { prompt: number; completion: number };
}

/**
 * Static registry of well-known models with approximate pricing.
 * Pricing is in USD per 1M tokens and may lag behind provider changes.
 */
export const MODEL_REGISTRY: ModelInfo[] = [
  // ---------------------------------------------------------------------------
  // OpenAI
  // ---------------------------------------------------------------------------
  {
    id: 'openai/gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    modelId: 'gpt-4o',
    contextLength: 128_000,
    pricing: { prompt: 2.5, completion: 10 },
  },
  {
    id: 'openai/gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'openai',
    modelId: 'gpt-4o-mini',
    contextLength: 128_000,
    pricing: { prompt: 0.15, completion: 0.6 },
  },
  {
    id: 'openai/gpt-4-turbo',
    name: 'GPT-4 Turbo',
    provider: 'openai',
    modelId: 'gpt-4-turbo',
    contextLength: 128_000,
    pricing: { prompt: 10, completion: 30 },
  },
  {
    id: 'openai/o1',
    name: 'o1',
    provider: 'openai',
    modelId: 'o1',
    contextLength: 200_000,
    pricing: { prompt: 15, completion: 60 },
  },
  {
    id: 'openai/o3-mini',
    name: 'o3-mini',
    provider: 'openai',
    modelId: 'o3-mini',
    contextLength: 200_000,
    pricing: { prompt: 1.1, completion: 4.4 },
  },

  // ---------------------------------------------------------------------------
  // Anthropic
  // ---------------------------------------------------------------------------
  {
    id: 'anthropic/claude-sonnet-4-5-20250514',
    name: 'Claude Sonnet 4.5',
    provider: 'anthropic',
    modelId: 'claude-sonnet-4-5-20250514',
    contextLength: 200_000,
    pricing: { prompt: 3, completion: 15 },
  },
  {
    id: 'anthropic/claude-3-5-haiku-20241022',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    modelId: 'claude-3-5-haiku-20241022',
    contextLength: 200_000,
    pricing: { prompt: 0.8, completion: 4 },
  },
  {
    id: 'anthropic/claude-3-opus-20240229',
    name: 'Claude 3 Opus',
    provider: 'anthropic',
    modelId: 'claude-3-opus-20240229',
    contextLength: 200_000,
    pricing: { prompt: 15, completion: 75 },
  },

  // ---------------------------------------------------------------------------
  // Google
  // ---------------------------------------------------------------------------
  {
    id: 'google/gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    provider: 'google',
    modelId: 'gemini-2.0-flash',
    contextLength: 1_048_576,
    pricing: { prompt: 0.1, completion: 0.4 },
  },
  {
    id: 'google/gemini-1.5-pro',
    name: 'Gemini 1.5 Pro',
    provider: 'google',
    modelId: 'gemini-1.5-pro',
    contextLength: 2_097_152,
    pricing: { prompt: 1.25, completion: 5 },
  },
  {
    id: 'google/gemini-1.5-flash',
    name: 'Gemini 1.5 Flash',
    provider: 'google',
    modelId: 'gemini-1.5-flash',
    contextLength: 1_048_576,
    pricing: { prompt: 0.075, completion: 0.3 },
  },

  // ---------------------------------------------------------------------------
  // Groq (OpenAI-compatible)
  // ---------------------------------------------------------------------------
  {
    id: 'groq/openai/gpt-oss-120b',
    name: 'GPT-OSS 120B',
    provider: 'groq',
    modelId: 'openai/gpt-oss-120b',
    contextLength: 131_072,
    pricing: { prompt: 0.15, completion: 0.6 },
  },
  {
    id: 'groq/openai/gpt-oss-20b',
    name: 'GPT-OSS 20B',
    provider: 'groq',
    modelId: 'openai/gpt-oss-20b',
    contextLength: 131_072,
    pricing: { prompt: 0.075, completion: 0.3 },
  },
  {
    id: 'groq/moonshotai/kimi-k2-instruct-0905',
    name: 'Kimi K2 0905',
    provider: 'groq',
    modelId: 'moonshotai/kimi-k2-instruct-0905',
    contextLength: 262_144,
    pricing: { prompt: 1, completion: 3 },
  },
  {
    id: 'groq/llama-3.3-70b-versatile',
    name: 'Llama 3.3 70B Versatile',
    provider: 'groq',
    modelId: 'llama-3.3-70b-versatile',
    contextLength: 131_072,
    pricing: { prompt: 0.59, completion: 0.79 },
  },
  {
    id: 'groq/llama-3.1-8b-instant',
    name: 'Llama 3.1 8B Instant',
    provider: 'groq',
    modelId: 'llama-3.1-8b-instant',
    contextLength: 131_072,
    pricing: { prompt: 0.05, completion: 0.08 },
  },

  // ---------------------------------------------------------------------------
  // Mistral
  // ---------------------------------------------------------------------------
  {
    id: 'mistral/mistral-large-latest',
    name: 'Mistral Large',
    provider: 'mistral',
    modelId: 'mistral-large-latest',
    contextLength: 128_000,
    pricing: { prompt: 2, completion: 6 },
  },
  {
    id: 'mistral/mistral-small-latest',
    name: 'Mistral Small',
    provider: 'mistral',
    modelId: 'mistral-small-latest',
    contextLength: 128_000,
    pricing: { prompt: 0.1, completion: 0.3 },
  },
  {
    id: 'mistral/codestral-latest',
    name: 'Codestral',
    provider: 'mistral',
    modelId: 'codestral-latest',
    contextLength: 256_000,
    pricing: { prompt: 0.3, completion: 0.9 },
  },
];

// =============================================================================
// Model Queries
// =============================================================================

/**
 * Return the subset of models whose provider the user has a stored key for.
 *
 * @param userProviders - Array of provider slugs the user has configured
 *                        (e.g. ["openai", "anthropic"]).
 */
export function getAvailableModels(userProviders: string[]): ModelInfo[] {
  const providerSet = new Set(userProviders);
  return MODEL_REGISTRY.filter((m) => providerSet.has(m.provider));
}

/**
 * Look up a single model by its composite ID (e.g. "openai/gpt-4o").
 */
export function getModelInfo(modelId: string): ModelInfo | undefined {
  return MODEL_REGISTRY.find((m) => m.id === modelId);
}

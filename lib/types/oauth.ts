export type AuthMethod = "oauth" | "api_key";

export interface AuthContext {
  userId: string;
  authMethod: AuthMethod;
  clientId?: string;
  scopes?: string[];
  apiKeyId?: string;
}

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

// =============================================================================
// OAuth 2.1 / OIDC Scope Definitions
// =============================================================================

export const OIDC_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
] as const;

export const PROVIDER_SCOPES = [
  "provider:openai",
  "provider:anthropic",
  "provider:google",
  "provider:groq",
  "provider:mistral",
  "provider:perplexity",
  "provider:together",
  "provider:cohere",
  "provider:*",
] as const;

export type ProviderScope = (typeof PROVIDER_SCOPES)[number];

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
 * Converts a scope string to a human-readable description for the consent screen.
 */
export function scopeToHumanReadable(scope: string): string {
  if (scope === "openid") return "Verify your identity";
  if (scope === "profile") return "Access your profile information";
  if (scope === "email") return "Access your email address";
  if (scope === "offline_access") return "Stay connected (refresh tokens)";
  if (scope === "provider:*") return "Access to all your provider keys";
  if (scope.startsWith("provider:")) {
    const provider = scope.split(":")[1];
    return `Access your ${provider.charAt(0).toUpperCase() + provider.slice(1)} keys`;
  }
  return scope;
}

import { generateAlphanumeric } from "@/lib/api-keys/utils";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { oauthProvider } from "@better-auth/oauth-provider";
import { db } from "@/lib/db";
import { PROVIDER_SCOPES, OIDC_SCOPES } from "@/lib/oauth/scopes";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  advanced: {
    database: {
      generateId: false,
    },
  },
  plugins: [
    nextCookies(),
    jwt(),
    oauthProvider({
      loginPage: "/login",
      consentPage: "/oauth/consent",
      silenceWarnings: {
        oauthAuthServerConfig: true,
        openidConfig: true,
      },
      generateClientSecret: () => generateAlphanumeric(64),
      validAudiences: [process.env.BETTER_AUTH_URL || "http://localhost:3000"],
      accessTokenExpiresIn: 3600, // 1 hour
      refreshTokenExpiresIn: 2592000, // 30 days
      scopes: [...OIDC_SCOPES, ...PROVIDER_SCOPES],
      customAccessTokenClaims: async ({ scopes }) => {
        // Include provider scopes in the JWT so the proxy can read them
        const providerScopes = scopes.filter(
          (s) => s.startsWith("provider:"),
        );
        return {
          provider_scopes: providerScopes,
        };
      },
      customIdTokenClaims: async ({ user }) => {
        return {
          email_verified: user.emailVerified ?? false,
        };
      },
      customUserInfoClaims: async ({ user }) => {
        return {
          email_verified: user.emailVerified ?? false,
        };
      },
    }),
  ],
});

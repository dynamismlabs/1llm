// =============================================================================
// Developer Portal Service — manage OAuth client applications via plugin API
// =============================================================================

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { appKeyPermissions, appRateLimits, usageLogs } from "@/lib/db/schema";
import { eq, count, sql } from "drizzle-orm";

// =============================================================================
// Register a new OAuth app
// =============================================================================

export async function registerApp(
  requestHeaders: Headers,
  data: {
    name: string;
    description?: string;
    redirectUris: string[];
    logoUrl?: string;
  },
) {
  const result = await auth.api.createOAuthClient({
    headers: requestHeaders,
    body: {
      redirect_uris: data.redirectUris,
      client_name: data.name,
      logo_uri: data.logoUrl,
    },
  });

  return {
    id: result.client_id,
    name: result.client_name ?? data.name,
    description: data.description ?? null,
    logoUrl: result.logo_uri ?? null,
    redirectUris: result.redirect_uris,
    isActive: !result.disabled,
    createdAt: new Date(),
    updatedAt: new Date(),
    clientSecret: result.client_secret,
  };
}

// =============================================================================
// List all apps for a developer (with stats)
// =============================================================================

export async function listApps(requestHeaders: Headers) {
  const clients = await auth.api.getOAuthClients({
    headers: requestHeaders,
  });

  if (!clients) return [];

  const results = await Promise.all(
    clients.map(async (client) => {
      const clientId = client.client_id;
      const [tokenUsageResult] = await db
        .select({
          totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)`,
        })
        .from(usageLogs)
        .where(eq(usageLogs.clientId, clientId));

      return {
        id: clientId,
        name: (client.client_name as string) ?? "Unnamed App",
        description: null as string | null,
        logoUrl: (client.logo_uri as string | null) ?? null,
        redirectUris: client.redirect_uris,
        isActive: !client.disabled,
        createdAt: new Date(),
        updatedAt: new Date(),
        connectedUsers: 0,
        totalTokens: Number(tokenUsageResult?.totalTokens ?? 0),
      };
    }),
  );

  return results;
}

// =============================================================================
// Get a single app (with stats)
// =============================================================================

export async function getApp(requestHeaders: Headers, appId: string) {
  let client: Awaited<ReturnType<typeof auth.api.getOAuthClient>> | null = null;
  try {
    client = await auth.api.getOAuthClient({
      headers: requestHeaders,
      query: { client_id: appId },
    });
  } catch {
    return null;
  }

  if (!client) return null;

  const clientId = client.client_id;

  const [tokenUsageResult] = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)`,
    })
    .from(usageLogs)
    .where(eq(usageLogs.clientId, clientId));

  return {
    id: clientId,
    name: (client.client_name as string) ?? "Unnamed App",
    description: null as string | null,
    logoUrl: (client.logo_uri as string | null) ?? null,
    redirectUris: client.redirect_uris,
    isActive: !client.disabled,
    createdAt: new Date(),
    updatedAt: new Date(),
    connectedUsers: 0,
    totalTokens: Number(tokenUsageResult?.totalTokens ?? 0),
  };
}

// =============================================================================
// Update an app
// =============================================================================

export async function updateApp(
  requestHeaders: Headers,
  appId: string,
  updates: {
    name?: string;
    description?: string;
    redirectUris?: string[];
    logoUrl?: string;
  },
) {
  try {
    const result = await auth.api.updateOAuthClient({
      headers: requestHeaders,
      body: {
        client_id: appId,
        update: {
          ...(updates.name !== undefined && { client_name: updates.name }),
          ...(updates.redirectUris !== undefined && {
            redirect_uris: updates.redirectUris,
          }),
          ...(updates.logoUrl !== undefined && { logo_uri: updates.logoUrl }),
        },
      },
    });

    return {
      id: result.client_id,
      name: (result.client_name as string) ?? updates.name ?? "Unnamed App",
      description: updates.description ?? null,
      logoUrl: (result.logo_uri as string | null) ?? null,
      redirectUris: result.redirect_uris,
      isActive: !result.disabled,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch {
    return null;
  }
}

// =============================================================================
// Delete an app (cascade: delete permissions + rate limits, then plugin client)
// =============================================================================

export async function deleteApp(requestHeaders: Headers, appId: string) {
  try {
    // Delete all appKeyPermissions for this client
    await db
      .delete(appKeyPermissions)
      .where(eq(appKeyPermissions.clientId, appId));

    // Delete all rate limit overrides for this client
    await db
      .delete(appRateLimits)
      .where(eq(appRateLimits.clientId, appId));

    // Delete the client via plugin API
    await auth.api.deleteOAuthClient({
      headers: requestHeaders,
      body: { client_id: appId },
    });

    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Get stats for an app
// =============================================================================

export async function getAppStats(requestHeaders: Headers, appId: string) {
  // Verify ownership by fetching the client
  try {
    await auth.api.getOAuthClient({
      headers: requestHeaders,
      query: { client_id: appId },
    });
  } catch {
    return null;
  }

  // Sum total tokens from usage_logs
  const [tokenUsageResult] = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)`,
    })
    .from(usageLogs)
    .where(eq(usageLogs.clientId, appId));

  // Count total requests
  const [requestCountResult] = await db
    .select({ value: count() })
    .from(usageLogs)
    .where(eq(usageLogs.clientId, appId));

  return {
    connectedUsers: 0,
    totalTokens: Number(tokenUsageResult?.totalTokens ?? 0),
    totalRequests: Number(requestCountResult?.value ?? 0),
  };
}

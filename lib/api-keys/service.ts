import crypto from "node:crypto";
import { db } from "@/lib/db";
import { apiKeys, apiKeyProviderKeys, providerKeys } from "@/lib/db/schema";
import { eq, and, isNull, inArray } from "drizzle-orm";
import { generateAlphanumeric } from "./utils";

export async function generateKey(
  userId: string,
  name: string,
  expiresAt?: Date,
  providerKeyIds?: string[]
) {
  const rawKey = `1llm_sk_${generateAlphanumeric(64)}`;

  const keyPrefix = rawKey.slice(0, 16);

  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

  const [inserted] = await db
    .insert(apiKeys)
    .values({
      userId,
      name,
      keyHash,
      keyPrefix,
      expiresAt: expiresAt ?? null,
    })
    .returning({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      createdAt: apiKeys.createdAt,
    });

  // Bind specific provider keys if requested
  if (providerKeyIds && providerKeyIds.length > 0) {
    // Validate the provided IDs belong to the user
    const validKeys = await db
      .select({ id: providerKeys.id })
      .from(providerKeys)
      .where(
        and(
          eq(providerKeys.userId, userId),
          inArray(providerKeys.id, providerKeyIds)
        )
      );

    const validIds = validKeys.map((k) => k.id);

    if (validIds.length > 0) {
      await db.insert(apiKeyProviderKeys).values(
        validIds.map((providerKeyId) => ({
          apiKeyId: inserted.id,
          providerKeyId,
        }))
      );
    }
  }

  return {
    id: inserted.id,
    name: inserted.name,
    keyPrefix: inserted.keyPrefix,
    rawKey,
    createdAt: inserted.createdAt,
  };
}

export async function listKeys(userId: string) {
  const keys = await db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      lastUsedAt: apiKeys.lastUsedAt,
      expiresAt: apiKeys.expiresAt,
      revokedAt: apiKeys.revokedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId));

  if (keys.length === 0) return keys;

  // Fetch bound provider keys for all API keys
  const keyIds = keys.map((k) => k.id);
  const bindings = await db
    .select({
      apiKeyId: apiKeyProviderKeys.apiKeyId,
      providerKeyId: apiKeyProviderKeys.providerKeyId,
      provider: providerKeys.provider,
      nickname: providerKeys.nickname,
    })
    .from(apiKeyProviderKeys)
    .innerJoin(providerKeys, eq(providerKeys.id, apiKeyProviderKeys.providerKeyId))
    .where(inArray(apiKeyProviderKeys.apiKeyId, keyIds));

  // Group by apiKeyId
  const bindingsByApiKey = new Map<string, { providerKeyId: string; provider: string; nickname: string }[]>();
  for (const b of bindings) {
    const list = bindingsByApiKey.get(b.apiKeyId) ?? [];
    list.push({ providerKeyId: b.providerKeyId, provider: b.provider, nickname: b.nickname });
    bindingsByApiKey.set(b.apiKeyId, list);
  }

  return keys.map((key) => ({
    ...key,
    providerKeys: bindingsByApiKey.get(key.id) ?? [],
  }));
}

export async function validateKey(rawKey: string) {
  if (!rawKey.startsWith("1llm_sk_")) {
    return null;
  }

  const keyPrefix = rawKey.slice(0, 16);

  const candidates = await db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.keyPrefix, keyPrefix), isNull(apiKeys.revokedAt)));

  const incomingHash = crypto
    .createHash("sha256")
    .update(rawKey)
    .digest("hex");

  const incomingBuffer = Buffer.from(incomingHash, "hex");

  let matchedKey: (typeof candidates)[number] | null = null;

  for (const candidate of candidates) {
    const storedBuffer = Buffer.from(candidate.keyHash, "hex");

    if (
      incomingBuffer.length === storedBuffer.length &&
      crypto.timingSafeEqual(incomingBuffer, storedBuffer)
    ) {
      matchedKey = candidate;
      break;
    }
  }

  if (!matchedKey) {
    return null;
  }

  if (matchedKey.expiresAt && matchedKey.expiresAt < new Date()) {
    return null;
  }

  await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, matchedKey.id));

  return {
    userId: matchedKey.userId,
    apiKeyId: matchedKey.id,
  };
}

export async function revokeKey(keyId: string, userId: string) {
  const [key] = await db
    .select({ id: apiKeys.id })
    .from(apiKeys)
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.userId, userId)));

  if (!key) {
    throw new Error("Key not found");
  }

  await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(eq(apiKeys.id, keyId));

  return true;
}

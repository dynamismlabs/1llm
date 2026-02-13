// =============================================================================
// Key Vault Service — CRUD operations for encrypted provider API keys
// =============================================================================

import { db } from "@/lib/db";
import { providerKeys, appKeyPermissions } from "@/lib/db/schema";
import {
  encrypt,
  decrypt,
  CURRENT_KEY_VERSION,
} from "@/lib/vault/encryption";
import {
  detectProvider,
  verifyKey as verifyProviderKey,
} from "@/lib/vault/providers";
import { eq, and, sql } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** The safe, public-facing shape of a provider key (no secrets). */
export interface ProviderKeyInfo {
  id: string;
  provider: string;
  nickname: string;
  status: string;
  lastVerifiedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  keyHint: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Derive a short, safe hint from the provider name. Because we never store
 * the raw key prefix in the database, we use the provider name itself as the
 * hint (e.g. "openai", "anthropic"). This avoids leaking any part of the
 * actual key material.
 */
function keyHintForProvider(provider: string): string {
  return provider;
}

/**
 * Project a database row into a safe ProviderKeyInfo, stripping all
 * encrypted fields.
 */
function toKeyInfo(row: {
  id: string;
  provider: string;
  nickname: string;
  status: string;
  lastVerifiedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): ProviderKeyInfo {
  return {
    id: row.id,
    provider: row.provider,
    nickname: row.nickname,
    status: row.status,
    lastVerifiedAt: row.lastVerifiedAt,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    keyHint: keyHintForProvider(row.provider),
  };
}

// ---------------------------------------------------------------------------
// markKeyVerified
// ---------------------------------------------------------------------------

/**
 * Conditionally flip a key's status to "verified" (e.g. after a successful
 * provider call). No-ops if the key is already verified, avoiding unnecessary
 * writes.
 */
export async function markKeyVerified(keyId: string): Promise<void> {
  const now = new Date();
  await db
    .update(providerKeys)
    .set({ status: "verified", lastVerifiedAt: now, updatedAt: now })
    .where(
      and(
        eq(providerKeys.id, keyId),
        sql`${providerKeys.status} != 'verified'`
      )
    );
}

// ---------------------------------------------------------------------------
// storeKey
// ---------------------------------------------------------------------------

/**
 * Encrypt and store a new provider API key for a user.
 *
 * @returns The inserted record (without encrypted fields).
 */
export async function storeKey(
  userId: string,
  provider: string,
  nickname: string,
  rawKey: string,
  expiresAt?: Date
): Promise<ProviderKeyInfo> {
  const { ciphertext, iv, authTag, keyVersion } = encrypt(rawKey);

  const [inserted] = await db
    .insert(providerKeys)
    .values({
      userId,
      provider,
      nickname,
      encryptedKey: ciphertext,
      iv,
      authTag,
      keyVersion,
      status: "pending",
      expiresAt: expiresAt ?? null,
    })
    .returning({
      id: providerKeys.id,
      provider: providerKeys.provider,
      nickname: providerKeys.nickname,
      status: providerKeys.status,
      lastVerifiedAt: providerKeys.lastVerifiedAt,
      expiresAt: providerKeys.expiresAt,
      createdAt: providerKeys.createdAt,
      updatedAt: providerKeys.updatedAt,
    });

  return toKeyInfo(inserted);
}

// ---------------------------------------------------------------------------
// getKeys
// ---------------------------------------------------------------------------

/**
 * Retrieve all provider keys belonging to a user. Encrypted fields are
 * never included in the response.
 */
export async function getKeys(userId: string): Promise<ProviderKeyInfo[]> {
  const rows = await db
    .select({
      id: providerKeys.id,
      provider: providerKeys.provider,
      nickname: providerKeys.nickname,
      status: providerKeys.status,
      lastVerifiedAt: providerKeys.lastVerifiedAt,
      expiresAt: providerKeys.expiresAt,
      createdAt: providerKeys.createdAt,
      updatedAt: providerKeys.updatedAt,
    })
    .from(providerKeys)
    .where(eq(providerKeys.userId, userId));

  return rows.map(toKeyInfo);
}

// ---------------------------------------------------------------------------
// decryptKey (SERVER-ONLY — never expose to client)
// ---------------------------------------------------------------------------

/**
 * Decrypt a provider key for server-side proxy use. Ownership is strictly
 * verified before decryption.
 *
 * @throws Error if the key does not exist or does not belong to the user.
 * @returns The raw plaintext API key.
 */
export async function decryptKey(
  keyId: string,
  userId: string
): Promise<string> {
  const [row] = await db
    .select({
      encryptedKey: providerKeys.encryptedKey,
      iv: providerKeys.iv,
      authTag: providerKeys.authTag,
      keyVersion: providerKeys.keyVersion,
    })
    .from(providerKeys)
    .where(and(eq(providerKeys.id, keyId), eq(providerKeys.userId, userId)));

  if (!row) {
    throw new Error("Key not found or access denied");
  }

  return decrypt(row.encryptedKey, row.iv, row.authTag, row.keyVersion);
}

// ---------------------------------------------------------------------------
// deleteKey
// ---------------------------------------------------------------------------

/**
 * Delete a provider key and its associated app-key permissions. Ownership is
 * verified before any mutation.
 *
 * @returns true if the key was deleted, false if it was not found or not owned.
 */
export async function deleteKey(
  keyId: string,
  userId: string
): Promise<boolean> {
  // Verify ownership
  const [existing] = await db
    .select({ id: providerKeys.id })
    .from(providerKeys)
    .where(and(eq(providerKeys.id, keyId), eq(providerKeys.userId, userId)));

  if (!existing) {
    return false;
  }

  // Cascade: remove permission rows that reference this key
  await db
    .delete(appKeyPermissions)
    .where(eq(appKeyPermissions.providerKeyId, keyId));

  // Delete the key itself
  await db.delete(providerKeys).where(eq(providerKeys.id, keyId));

  return true;
}

// ---------------------------------------------------------------------------
// verifyKeyStatus
// ---------------------------------------------------------------------------

/**
 * Decrypt the key, call the provider's verification endpoint, and update
 * the key's status in the database.
 *
 * @returns The new status string ("verified" or "invalid").
 */
export async function verifyKeyStatus(
  keyId: string,
  userId: string
): Promise<string> {
  // Fetch the full row (we need provider + encrypted data)
  const [row] = await db
    .select({
      provider: providerKeys.provider,
      encryptedKey: providerKeys.encryptedKey,
      iv: providerKeys.iv,
      authTag: providerKeys.authTag,
      keyVersion: providerKeys.keyVersion,
    })
    .from(providerKeys)
    .where(and(eq(providerKeys.id, keyId), eq(providerKeys.userId, userId)));

  if (!row) {
    throw new Error("Key not found or access denied");
  }

  const rawKey = decrypt(row.encryptedKey, row.iv, row.authTag, row.keyVersion);
  const isValid = await verifyProviderKey(row.provider, rawKey);
  const newStatus = isValid ? "verified" : "invalid";
  const now = new Date();

  await db
    .update(providerKeys)
    .set({
      status: newStatus,
      lastVerifiedAt: now,
      updatedAt: now,
    })
    .where(eq(providerKeys.id, keyId));

  return newStatus;
}

// ---------------------------------------------------------------------------
// updateKey
// ---------------------------------------------------------------------------

/**
 * Update a provider key's nickname and/or raw key material. When a new raw
 * key is provided it will be re-encrypted with the current key version.
 *
 * @returns The updated record (without encrypted fields).
 */
export async function updateKey(
  keyId: string,
  userId: string,
  updates: { nickname?: string; rawKey?: string; expiresAt?: Date | null }
): Promise<ProviderKeyInfo> {
  // Verify ownership
  const [existing] = await db
    .select({ id: providerKeys.id })
    .from(providerKeys)
    .where(and(eq(providerKeys.id, keyId), eq(providerKeys.userId, userId)));

  if (!existing) {
    throw new Error("Key not found or access denied");
  }

  // Build the set of columns to update
  const updateFields: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (updates.nickname !== undefined) {
    updateFields.nickname = updates.nickname;
  }

  if (updates.rawKey !== undefined) {
    const { ciphertext, iv, authTag, keyVersion } = encrypt(updates.rawKey);
    updateFields.encryptedKey = ciphertext;
    updateFields.iv = iv;
    updateFields.authTag = authTag;
    updateFields.keyVersion = keyVersion;
    // Reset status since the key material changed
    updateFields.status = "pending";
  }

  if (updates.expiresAt !== undefined) {
    updateFields.expiresAt = updates.expiresAt;
  }

  const [updated] = await db
    .update(providerKeys)
    .set(updateFields)
    .where(eq(providerKeys.id, keyId))
    .returning({
      id: providerKeys.id,
      provider: providerKeys.provider,
      nickname: providerKeys.nickname,
      status: providerKeys.status,
      lastVerifiedAt: providerKeys.lastVerifiedAt,
      expiresAt: providerKeys.expiresAt,
      createdAt: providerKeys.createdAt,
      updatedAt: providerKeys.updatedAt,
    });

  return toKeyInfo(updated);
}

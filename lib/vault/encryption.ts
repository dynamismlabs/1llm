import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96-bit nonce for GCM

export const CURRENT_KEY_VERSION = parseInt(
  process.env.CURRENT_ENCRYPTION_KEY_VERSION || "1",
  10
);

function getMasterKey(version: number): Buffer {
  const key = process.env[`ENCRYPTION_KEY_V${version}`];
  if (!key) {
    throw new Error(
      `Missing encryption key for version ${version}. Set ENCRYPTION_KEY_V${version} environment variable.`
    );
  }
  const buf = Buffer.from(key, "base64");
  if (buf.length !== 32) {
    throw new Error(
      `Encryption key version ${version} must be exactly 32 bytes (256 bits). Got ${buf.length} bytes.`
    );
  }
  return buf;
}

export interface EncryptedData {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: number;
}

export function encrypt(
  plaintext: string,
  keyVersion: number = CURRENT_KEY_VERSION
): EncryptedData {
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getMasterKey(keyVersion);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyVersion,
  };
}

export function decrypt(
  ciphertext: string,
  iv: string,
  authTag: string,
  keyVersion: number
): string {
  const key = getMasterKey(keyVersion);
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(authTag, "base64"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

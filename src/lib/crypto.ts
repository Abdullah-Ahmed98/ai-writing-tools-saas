/**
 * AES-256-GCM encryption for provider secrets at rest.
 * The master key comes from the ENCRYPTION_KEY environment variable and is
 * never persisted in the database or returned to the browser.
 *
 * Storage format: base64(iv | ciphertext | authTag)
 */

import { randomBytes, createCipheriv, createDecipheriv, createHash } from "crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

function masterKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY ?? "";
  if (!raw || raw.length < 16) {
    throw new Error(
      "ENCRYPTION_KEY environment variable is missing or too short. The admin API-settings center cannot encrypt credentials until it is set. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }
  return createHash("sha256").update(raw).digest();
}

export function encryptSecret(plaintext: string): string {
  const key = masterKey();
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, enc, tag]).toString("base64");
}

export function decryptSecret(payload: string): string {
  const key = masterKey();
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(buf.length - TAG_LEN);
  const body = buf.subarray(IV_LEN, buf.length - TAG_LEN);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

/** Short fingerprint (first 8 hex chars of sha256) — safe to display for identification. */
export function fingerprint(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex").slice(0, 8);
}

export function maskKey(plaintext: string): string {
  if (plaintext.length <= 8) return "••••";
  return `${plaintext.slice(0, 4)}…${plaintext.slice(-4)}`;
}

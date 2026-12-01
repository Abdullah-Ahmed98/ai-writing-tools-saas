/**
 * Crypto self-check — run: npm test (node --test, no framework).
 */
process.env.ENCRYPTION_KEY = "test_master_key_0123456789abcdef";

import { test } from "node:test";
import assert from "node:assert/strict";
import { encryptSecret, decryptSecret, fingerprint, maskKey } from "./crypto.ts";

test("encryptSecret/decryptSecret roundtrip", () => {
  const secret = JSON.stringify({ apiKey: "sk-ant-test-1234567890" });
  const enc = encryptSecret(secret);
  assert.notEqual(enc, secret);
  assert.ok(!enc.includes("sk-ant"), "ciphertext must not contain plaintext");
  assert.equal(decryptSecret(enc), secret);
});

test("same plaintext encrypts to different ciphertexts (random IV)", () => {
  assert.notEqual(encryptSecret("same"), encryptSecret("same"));
});

test("wrong key fails to decrypt (GCM auth)", () => {
  const enc = encryptSecret("secret-value");
  process.env.ENCRYPTION_KEY = "a_different_master_key_xyz";
  assert.throws(() => decryptSecret(enc));
  process.env.ENCRYPTION_KEY = "test_master_key_0123456789abcdef";
});

test("fingerprint is short stable hash", () => {
  const fp = fingerprint("abc");
  assert.equal(fp.length, 8);
  assert.equal(fp, fingerprint("abc"));
});

test("maskKey never exposes full key", () => {
  const masked = maskKey("sk-ant-api03-verysecretkey");
  assert.ok(masked.includes("…"));
  assert.ok(!masked.includes("verysecretkey"));
  assert.equal(maskKey("short"), "••••");
});

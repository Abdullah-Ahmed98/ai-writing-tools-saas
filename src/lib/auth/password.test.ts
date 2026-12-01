/**
 * Password hashing self-check — run: npm test (node --test, no framework).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "./password.ts";

test("hashPassword produces scrypt format and verifies", async () => {
  const h = await hashPassword("correct horse battery staple");
  assert.ok(h.startsWith("scrypt:"));
  assert.equal(h.split(":").length, 3);
  assert.equal(await verifyPassword("correct horse battery staple", h), true);
});

test("wrong password fails", async () => {
  const h = await hashPassword("password123");
  assert.equal(await verifyPassword("password124", h), false);
});

test("malformed stored hash fails closed", async () => {
  assert.equal(await verifyPassword("x", "not-a-valid-hash"), false);
  assert.equal(await verifyPassword("x", ""), false);
});

test("hashes are salted (unique per call)", async () => {
  const a = await hashPassword("same-password");
  const b = await hashPassword("same-password");
  assert.notEqual(a, b);
});

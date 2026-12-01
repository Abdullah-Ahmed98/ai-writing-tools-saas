import { db } from "@/lib/db";
import { createHash, randomBytes } from "crypto";

export async function createEmailVerificationToken(userId: string): Promise<string> {
  const q = db();
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  const tokenId = randomBytes(16).toString("hex");

  // Invalidate previous tokens
  await q(`DELETE FROM app.email_verification_tokens WHERE user_id = $1`, [userId]);

  await q(
    `INSERT INTO app.email_verification_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [tokenId, userId, tokenHash, expiresAt.toISOString()],
  );

  return token;
}

export async function verifyEmailToken(token: string): Promise<string | null> {
  const q = db();
  const tokenHash = createHash("sha256").update(token).digest("hex");

  const res = await q<{ user_id: string; expires_at: string }>(
    `SELECT user_id, expires_at FROM app.email_verification_tokens WHERE token_hash = $1`,
    [tokenHash],
  );

  const row = res.rows[0];
  if (!row) return null;

  if (new Date(row.expires_at) < new Date()) {
    await q(`DELETE FROM app.email_verification_tokens WHERE token_hash = $1`, [tokenHash]);
    return null;
  }

  // Set email verified
  await q(`UPDATE app.users SET email_verified = now(), status = 'active' WHERE id = $1`, [row.user_id]);
  await q(`DELETE FROM app.email_verification_tokens WHERE user_id = $1`, [row.user_id]);

  return row.user_id;
}

export async function createPasswordResetToken(userId: string): Promise<string> {
  const q = db();
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  const tokenId = randomBytes(16).toString("hex");

  await q(`DELETE FROM app.password_reset_tokens WHERE user_id = $1`, [userId]);

  await q(
    `INSERT INTO app.password_reset_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [tokenId, userId, tokenHash, expiresAt.toISOString()],
  );

  return token;
}

export async function verifyPasswordResetToken(token: string): Promise<string | null> {
  const q = db();
  const tokenHash = createHash("sha256").update(token).digest("hex");

  const res = await q<{ user_id: string; expires_at: string }>(
    `SELECT user_id, expires_at FROM app.password_reset_tokens WHERE token_hash = $1`,
    [tokenHash],
  );

  const row = res.rows[0];
  if (!row) return null;

  if (new Date(row.expires_at) < new Date()) {
    await q(`DELETE FROM app.password_reset_tokens WHERE token_hash = $1`, [tokenHash]);
    return null;
  }

  return row.user_id;
}

export async function consumePasswordResetToken(token: string): Promise<string | null> {
  const userId = await verifyPasswordResetToken(token);
  if (!userId) return null;

  const q = db();
  await q(`DELETE FROM app.password_reset_tokens WHERE user_id = $1`, [userId]);
  // Invalidate all existing sessions for this user on password reset
  await q(`DELETE FROM app.sessions WHERE user_id = $1`, [userId]);

  return userId;
}

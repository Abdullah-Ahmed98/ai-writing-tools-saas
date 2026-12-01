import { db } from "@/lib/db";

/**
 * Failed-login lockout, layered on the existing rate_limits table.
 * Only wrong passwords count — a successful sign-in clears the row — so a
 * shared office IP can never lock out an account it does not own.
 */

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

/** True while the key has used up its failures inside the current window. */
export async function isLocked(key: string): Promise<boolean> {
  const r = await db()<{ count: number; reset_at: string }>(
    `SELECT count, reset_at::text FROM app.rate_limits WHERE key = $1`,
    [key],
  );
  const row = r.rows[0];
  return Boolean(row && row.count >= MAX_FAILURES && new Date(row.reset_at) > new Date());
}

/** Records a wrong password. Returns true when this attempt trips the lock. */
export async function recordFailure(key: string): Promise<boolean> {
  const resetAt = new Date(Date.now() + WINDOW_MS).toISOString();
  const r = await db()<{ count: number }>(
    `INSERT INTO app.rate_limits (key, count, window_start, reset_at)
     VALUES ($1, 1, now(), $2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.reset_at <= now() THEN now() ELSE rate_limits.window_start END,
       reset_at = CASE WHEN rate_limits.reset_at <= now() THEN $2 ELSE rate_limits.reset_at END
     RETURNING count`,
    [key, resetAt],
  );
  return (r.rows[0]?.count ?? 1) >= MAX_FAILURES;
}

export async function clearFailures(key: string): Promise<void> {
  await db()(`DELETE FROM app.rate_limits WHERE key = $1`, [key]);
}

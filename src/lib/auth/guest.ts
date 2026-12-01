/**
 * Guest usage — signed "guest:<id>" identity so anonymous visitors can use the
 * tools within a small daily quota without an account. The cookie value is
 * HMAC-signed with SESSION_SECRET (same mechanism as session tokens), so a
 * tampered cookie cannot rotate the guest identity to reset its quota.
 *
 * Rows are stored per-response (Set-Cookie must happen there), while quota
 * checks happen before the provider call.
 */

import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getLimits } from "@/lib/providers/config-service";
import { AppError } from "@/lib/errors";

export const GUEST_COOKIE_NAME = "ww_guest";
const TTL_DAYS = 30;

function sign(id: string): string {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "").update(`guest:${id}`).digest("hex");
}

export function makeGuestToken(): string {
  const id = randomBytes(16).toString("hex");
  return `${id}.${sign(id)}`;
}

/** Build a token for a specific guest id (used when the id is chosen first). */
export function guestTokenForId(id: string): string {
  return `${id}.${sign(id)}`;
}

/** Parse + verify the guest cookie. Returns just the raw id, or null. */
function parseGuestToken(token: string | undefined): string | null {
  if (!token) return null;
  const [id, sig] = token.split(".");
  if (!id || !sig || id.length !== 32) return null;
  const expected = sign(id);
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return id;
}

export interface GuestIdentity {
  /** "guest:<id>" — the daily_usage key. */
  usageKey: string;
  /** Raw id (for cookie). */
  id: string;
}

/** Read the guest identity from the request, or null if absent/invalid. */
export function getGuest(req: NextRequest): GuestIdentity | null {
  const id = parseGuestToken(req.cookies.get(GUEST_COOKIE_NAME)?.value);
  return id ? { usageKey: `guest:${id}`, id } : null;
}

/** Build the Set-Cookie header value for a specific guest identity. */
export function guestCookieHeader(id: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const maxAge = TTL_DAYS * 24 * 60 * 60;
  return `${GUEST_COOKIE_NAME}=${guestTokenForId(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

/**
 * Check + increment the daily quota for a guest. Throws a quotaExceeded-style
 * AppError when the limit is reached — caller passes the limit message.
 */
export async function checkGuestQuota(
  usageKey: string,
  tool: "write" | "rephrase",
  limit: number,
  message: string,
): Promise<void> {
  const q = db();
  const dayKey = new Date().toISOString().slice(0, 10);
  const usedRes = await q<{ c: number }>(
    `SELECT COALESCE(SUM(count),0)::int AS c FROM app.daily_usage WHERE user_id = $1 AND day = $2::date AND tool = $3`,
    [usageKey, dayKey, tool],
  );
  if ((usedRes.rows[0]?.c ?? 0) >= limit) throw new AppError("quota", message, 429);
  await q(
    `INSERT INTO app.daily_usage (user_id, day, tool, count, credits)
     VALUES ($1, $2::date, $3, 1, 0)
     ON CONFLICT (user_id, day, tool) DO UPDATE SET count = daily_usage.count + 1`,
    [usageKey, dayKey, tool],
  );
}

export async function guestLimit(tool: "write" | "rephrase"): Promise<number> {
  const limits = await getLimits();
  return limits[`guest_${tool}s_per_day`] ?? 3;
}

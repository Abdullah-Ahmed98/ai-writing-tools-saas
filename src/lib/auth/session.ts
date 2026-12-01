/**
 * Session management — server-signed tokens persisted to the DB.
 * Cookie name: __session. Token = <id>.<sig> where sig = HMAC-SHA256(id, SESSION_SECRET).
 */

import { createHmac, randomBytes } from "crypto";
import { db } from "@/lib/db";

const COOKIE_NAME = "__session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sessionSecret(): string {
  const s = process.env.SESSION_SECRET ?? "";
  if (!s || s === "CHANGE_ME_64_HEX") throw new Error("SESSION_SECRET is not configured. Set it in .env (64 hex chars).");
  return s;
}

function sign(id: string): string {
  return createHmac("sha256", sessionSecret()).update(id).digest("hex");
}

export interface SessionUser {
  id: string;
  email: string;
  role: "user" | "admin";
  email_verified: boolean;
  provider: string;
  full_name?: string | null;
  avatar_url?: string | null;
}

export function issueSession(userId: string, sessionId: string, csrfToken: string, expiresAt: Date) {
  const q = db();
  return q(
    `INSERT INTO app.sessions (id, user_id, csrf_token, expires_at) VALUES ($1,$2,$3,$4)
     ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, csrf_token = EXCLUDED.csrf_token, expires_at = EXCLUDED.expires_at`,
    [sessionId, userId, csrfToken, expiresAt.toISOString()],
  );
}

export function newSessionToken(userId: string) {
  const id = randomBytes(32).toString("hex");
  const csrf = randomBytes(16).toString("hex");
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  return { token: `${id}.${sign(id)}`, id, csrf, expires };
}

export function parseSessionCookie(cookieHeader: string | undefined): string | null {
  const raw = (cookieHeader ?? "").split("; ").find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!raw) return null;
  const token = decodeURIComponent(raw.split("=").slice(1).join("="));
  const [id, sig] = token.split(".");
  if (!id || !sig || id.length !== 64) return null;
  if (sig !== sign(id)) return null;
  return id;
}

export async function getSessionUser(cookieHeader: string | null): Promise<SessionUser | null> {
  const sessionId = parseSessionCookie(cookieHeader ?? undefined);
  if (!sessionId) return null;
  const q = db();
  const res = await q(
    `SELECT u.id, u.email, u.role, u.email_verified, u.provider, u.full_name, u.avatar_url
     FROM app.sessions s JOIN app.users u ON u.id = s.user_id
     WHERE s.id = $1 AND s.expires_at > now()`,
    [sessionId],
  );
  const row = res.rows[0] as SessionUser | undefined;
  return row ? { ...row, email_verified: Boolean(row.email_verified) } : null;
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

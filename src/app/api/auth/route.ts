import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, validationError, rateLimited, toAppError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { newSessionToken, SESSION_COOKIE_NAME, sessionCookieOptions } from "@/lib/auth/session";
import { createEmailVerificationToken } from "@/lib/auth/tokens";
import { emailProblem, passwordProblem } from "@/lib/auth/email-rules";
import { clearFailures, isLocked, recordFailure } from "@/lib/auth/lockout";
import { domainAcceptsMail } from "@/lib/auth/email-dns";
import { randomUUID } from "crypto";
import { setSessionCookieHeader } from "@/lib/auth/cookie";

export const dynamic = "force-dynamic";

function setSessionCookie(res: Response, name: string, value: string, opts: Record<string, unknown>) {
  const secure = opts.secure === true;
  const cookie = `${name}=${value}; HttpOnly; Path=/; SameSite=Lax; ${opts.maxAge ? `Max-Age=${opts.maxAge};` : ""} ${secure ? "Secure;" : ""}`;
  res.headers.set("Set-Cookie", cookie);
  return res;
}

async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const q = db();
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const r = await q<{ key: string; count: number; reset_at: string }>(
    `INSERT INTO app.rate_limits (key, count, window_start, reset_at)
     VALUES ($1, 1, now(), $2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.reset_at <= now() THEN now() ELSE rate_limits.window_start END,
       reset_at = CASE WHEN rate_limits.reset_at <= now() THEN $2 ELSE rate_limits.reset_at END
     RETURNING key, count, reset_at::text`,
    [key, resetAt.toISOString()],
  );
  const row = r.rows[0];
  return !row || row.count <= limit;
}

function rateLimitWindowMinutes(): number {
  return Number(process.env.RATE_LIMIT_LOGIN_PER_15MIN ?? "10") || 10;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action: string = body.action ?? "login";

    if (action === "login") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      if (!email || !password) throw validationError("Email and password are required.");

      const allowed = await checkRateLimit(`login:${email}`, rateLimitWindowMinutes(), 15 * 60 * 1000);
      if (!allowed) throw rateLimited("auth");

      const q = db();
      const res = await q<{ id: string; email: string; password_hash: string; role: "user" | "admin"; status: string; provider: string }>(
        `SELECT id, email, password_hash, role, status, provider FROM app.users WHERE email = $1`,
        [email],
      );
      const user = res.rows[0];

      // Lockout is keyed on the account so an attacker cannot brute-force a
      // real address by spreading attempts across IPs.
      const lockKey = `login_fail:${email}`;
      if (await isLocked(lockKey)) {
        throw new AppError("rate_limited", "Too many failed attempts. Try again in 15 minutes.", 429);
      }

      if (!user || !(await verifyPassword(password, user.password_hash))) {
        const nowLocked = await recordFailure(lockKey);
        throw new AppError(
          "auth_failed",
          nowLocked
            ? "Too many failed attempts. Try again in 15 minutes."
            : "Invalid email or password.",
          nowLocked ? 429 : 401,
        );
      }
      await clearFailures(lockKey);
      if (user.status !== "active") {
        throw new AppError("auth_failed", "Account not active. Please verify your email first.", 403);
      }

      const { token, id, csrf, expires } = newSessionToken(user.id);
      await q(
        `INSERT INTO app.sessions (id, user_id, csrf_token, expires_at) VALUES ($1,$2,$3,$4)`,
        [id, user.id, csrf, expires.toISOString()],
      );

      const resObj = Response.json({ ok: true, user: { id: user.id, email: user.email, role: user.role }, csrf });
      return setSessionCookie(resObj, SESSION_COOKIE_NAME, token, sessionCookieOptions());
    }

    if (action === "register") {
      const fullName = String(body.fullName ?? "").trim();
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      const phone = String(body.phone ?? "").trim() || null;

      if (!fullName) throw validationError("Full name is required.");
      const problem = emailProblem(email);
      if (problem) throw validationError(problem);
      const pwProblem = passwordProblem(password);
      if (pwProblem) throw validationError(pwProblem);
      // A password equal to the local part of the address is trivially guessable.
      if (password.toLowerCase().includes(email.split("@")[0])) {
        throw validationError("Password must not contain your email address.");
      }

      // Per-address AND per-IP: bots rotate addresses, so the address limit
      // alone would let one host create unlimited accounts.
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      const [emailOk, ipOk] = await Promise.all([
        checkRateLimit(`register:${email}`, 5, 15 * 60 * 1000),
        checkRateLimit(`register_ip:${ip}`, 10, 60 * 60 * 1000),
      ]);
      if (!emailOk || !ipOk) throw rateLimited("auth");

      // The domain must actually be able to receive mail. If DNS itself is
      // unreachable we let the signup through — the verification email is the
      // real gate, and failing closed here would lock out every new user.
      if (!(await domainAcceptsMail(email.split("@")[1]))) {
        throw validationError("That email domain cannot receive mail. Please check the address.");
      }

      const q = db();
      const existing = await q(`SELECT 1 FROM app.users WHERE email = $1`, [email]);
      if (existing.rows.length > 0) throw new AppError("conflict", "An account with that email already exists.", 409);

      const hash = await hashPassword(password);
      const id = randomUUID();
      await q(
        `INSERT INTO app.users (id, email, full_name, phone, password_hash, role, provider, status, email_verified)
         VALUES ($1,$2,$3,$4,$5,'user','email','pending_verification',NULL)`,
        [id, email, fullName, phone, hash],
      );

      // Create email verification token
      const token = await createEmailVerificationToken(id);
      const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/verify-email?token=${encodeURIComponent(token)}`;

      await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ($1,$2,$3::jsonb)`, [
        "user_registered", email, JSON.stringify({ method: "email", id }),
      ]);

      const { token: sessToken, id: sid, csrf, expires } = newSessionToken(id);
      await q(
        `INSERT INTO app.sessions (id, user_id, csrf_token, expires_at) VALUES ($1,$2,$3,$4)`,
        [sid, id, csrf, expires.toISOString()],
      );

      const resObj = Response.json({
        ok: true,
        user: { id, email, role: "user" as const },
        emailVerified: false,
        verifyUrl,
        csrf,
      });
      return setSessionCookie(resObj, SESSION_COOKIE_NAME, sessToken, sessionCookieOptions());
    }

    throw validationError("Unknown auth action.");
  } catch (e) {
    const appErr = toAppError(e, "auth");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

export async function DELETE(req: NextRequest) {
  const cookie = req.headers.get("cookie") ?? undefined;
  const q = db();
  const raw = (cookie ?? "").split("; ").find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (raw) {
    const sid = decodeURIComponent(raw.split("=").slice(1).join("=")).split(".")[0];
    if (sid) await q(`DELETE FROM app.sessions WHERE id = $1`, [sid]);
  }
  const res = Response.json({ ok: true });
  return setSessionCookie(res, SESSION_COOKIE_NAME, "", { ...sessionCookieOptions(), maxAge: 0 });
}

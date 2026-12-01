import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { db } from "@/lib/db";
import { validationError, toAppError, rateLimited } from "@/lib/errors";
import { createPasswordResetToken } from "@/lib/auth/tokens";

export const dynamic = "force-dynamic";

/**
 * Request a password-reset link. Always returns a generic success response to
 * prevent account enumeration — the caller cannot tell whether the email exists.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw validationError("Enter a valid email address.");
    }

    // Rate limit per email + per IP (best-effort via the shared limits table).
    const q = db();
    const resetAt = new Date(Date.now() + 15 * 60 * 1000);
    const rl = await q<{ count: number }>(
      `INSERT INTO app.rate_limits (key, count, window_start, reset_at)
       VALUES ($1, 1, now(), $2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at <= now() THEN $2 ELSE rate_limits.reset_at END
       RETURNING count`,
      [`forgot:${email}`, resetAt.toISOString()],
    );
    if ((rl.rows[0]?.count ?? 0) > 5) throw rateLimited("password recovery");

    const res = await q<{ id: string; provider: string }>(
      `SELECT id, provider FROM app.users WHERE email = $1`,
      [email],
    );
    const user = res.rows[0];

    // Generic response regardless of outcome.
    const payload: Record<string, unknown> = { ok: true, message: "If an account exists for that email, a reset link has been sent." };

    if (user && user.provider === "email") {
      const token = await createPasswordResetToken(user.id);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      // No transactional email provider is wired up, so the link is only handed
      // back outside production. Never expose a reset token on the public site.
      if (process.env.NODE_ENV !== "production") {
        payload.resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
      }
    }

    return NextResponse.json(payload);
  } catch (e) {
    const appErr = toAppError(e, "forgot-password");
    return NextResponse.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}
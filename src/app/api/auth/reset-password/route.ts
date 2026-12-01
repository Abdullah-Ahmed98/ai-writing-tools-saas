import { NextRequest, NextResponse } from "next/server";
import { consumePasswordResetToken } from "@/lib/auth/tokens";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import { AppError, validationError, toAppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

function strongEnough(password: string): boolean {
  return password.length >= 8 && /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token ?? "");
    const password = String(body.password ?? "");

    if (!token) throw validationError("Reset token is required.");
    if (!password) throw validationError("Password is required.");
    if (!strongEnough(password)) {
      throw validationError("Password must be at least 8 characters and include uppercase, lowercase, and a number.");
    }

    // Single-use: consume the token (also revokes all existing sessions).
    const userId = await consumePasswordResetToken(token);
    if (!userId) throw new AppError("conflict", "This reset link is invalid or has already been used.", 410);

    const hash = await hashPassword(password);
    const q = db();
    await q(
      `UPDATE app.users SET password_hash = $2, provider = 'email', updated_at = now() WHERE id = $1`,
      [userId, hash],
    );
    await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ('password_reset', $1, '{}'::jsonb)`, [userId]);

    return NextResponse.json({ ok: true });
  } catch (e) {
    const appErr = toAppError(e, "reset-password");
    return NextResponse.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { db } from "@/lib/db";
import { AppError, validationError, toAppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token ?? "");
    if (!token) throw validationError("Verification token is required.");

    const q = db();
    const tokenHash = createHash("sha256").update(token).digest("hex");

    const res = await q<{ id: string; user_id: string; expires_at: string }>(
      `SELECT id, user_id, expires_at FROM app.email_verification_tokens WHERE token_hash = $1`,
      [tokenHash],
    );
    const row = res.rows[0];
    if (!row) throw new AppError("not_found", "Invalid verification token.", 400);

    if (new Date(row.expires_at) < new Date()) {
      await q(`DELETE FROM app.email_verification_tokens WHERE id = $1`, [row.id]);
      throw new AppError("conflict", "This verification link has expired. Request a new one.", 410);
    }

    await q(`UPDATE app.users SET email_verified = now(), status = 'active', updated_at = now() WHERE id = $1`, [row.user_id]);
    await q(`DELETE FROM app.email_verification_tokens WHERE user_id = $1`, [row.user_id]);
    await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ('email_verified', $1, '{}'::jsonb)`, [row.user_id]);

    return NextResponse.json({ ok: true, emailVerified: true });
  } catch (e) {
    const appErr = toAppError(e, "verify-email");
    return NextResponse.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}
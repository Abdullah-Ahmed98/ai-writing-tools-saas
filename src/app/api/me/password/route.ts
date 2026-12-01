import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { toAppError, unauthenticated, validationError, forbidden } from "@/lib/errors";

export const dynamic = "force-dynamic";

function strongEnough(password: string): boolean {
  return password.length >= 8 && /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password);
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    if (!user) throw unauthenticated();

    const body = await req.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword) throw validationError("Current password is required.");
    if (!strongEnough(newPassword)) {
      throw validationError("New password must be at least 8 characters and include uppercase, lowercase, and a number.");
    }

    const q = db();
    const res = await q<{ password_hash: string | null }>(`SELECT password_hash FROM app.users WHERE id = $1`, [user.id]);
    const hash = res.rows[0]?.password_hash;
    if (!hash) throw forbidden(); // Google-only account

    if (!(await verifyPassword(currentPassword, hash))) {
      throw validationError("Current password is incorrect.");
    }

    const newHash = await hashPassword(newPassword);
    await q(`UPDATE app.users SET password_hash = $2, updated_at = now() WHERE id = $1`, [user.id, newHash]);

    // Revoke all other sessions, keep the current one.
    await q(
      `DELETE FROM app.sessions WHERE user_id = $1 AND id != COALESCE((SELECT id FROM app.sessions WHERE user_id = $1 ORDER BY expires_at DESC LIMIT 1), '')`,
      [user.id],
    );
    await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ('password_changed', $1, '{}'::jsonb)`, [user.id]);

    return Response.json({ ok: true });
  } catch (e) {
    const appErr = toAppError(e, "password-change");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

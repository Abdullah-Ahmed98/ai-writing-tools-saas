import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { toAppError, unauthenticated, validationError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    if (!user) throw unauthenticated();

    const q = db();
    const res = await q(
      `SELECT id, email, email_verified::text AS email_verified, full_name, phone, avatar_url, provider, role, status, created_at::text AS created_at
       FROM app.users WHERE id = $1`,
      [user.id],
    );
    const row = res.rows[0];
    if (!row) throw unauthenticated();

    return Response.json({ profile: row });
  } catch (e) {
    const appErr = toAppError(e, "profile");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    if (!user) throw unauthenticated();

    const body = await req.json().catch(() => ({}));
    const fullName = String(body.fullName ?? "").trim();
    const phoneRaw = body.phone === null || body.phone === undefined ? null : String(body.phone).trim();
    const phone = phoneRaw ? phoneRaw : null;

    if (!fullName) throw validationError("Full name is required.");
    if (phone && !/^\+?[\d\s().-]{7,}$/.test(phone)) throw validationError("Enter a valid phone number.");

    const q = db();
    await q(`UPDATE app.users SET full_name = $2, phone = $3, updated_at = now() WHERE id = $1`, [user.id, fullName, phone]);
    await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ('profile_updated', $1, '{}'::jsonb)`, [user.id]);

    return Response.json({ ok: true });
  } catch (e) {
    const appErr = toAppError(e, "profile");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

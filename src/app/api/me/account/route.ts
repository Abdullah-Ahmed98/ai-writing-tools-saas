import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { toAppError, unauthenticated, forbidden } from "@/lib/errors";
import { setSessionCookieHeader } from "@/lib/auth/cookie";

export const dynamic = "force-dynamic";

/** Delete the authenticated user's account and all associated personal data. */
export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    if (!user) throw unauthenticated();
    if (user.role === "admin") {
      throw forbidden();
    }

    const q = db();
    // FK ON DELETE CASCADE removes sessions, tokens, jobs, and scans.
    // usage_events has no FK, so clear it explicitly.
    await q(`DELETE FROM app.usage_events WHERE user_id = $1`, [user.id]);
    await q(`DELETE FROM app.daily_usage WHERE user_id = $1`, [user.id]);
    await q(`DELETE FROM app.users WHERE id = $1`, [user.id]);
    await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ('account_deleted', $1, '{}'::jsonb)`, [user.id]);

    const res = Response.json({ ok: true });
    res.headers.set("Set-Cookie", setSessionCookieHeader(SESSION_COOKIE_NAME, "", { maxAge: 0, secure: process.env.NODE_ENV === "production" }));
    return res;
  } catch (e) {
    const appErr = toAppError(e, "account-delete");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

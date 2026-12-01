import { NextRequest } from "next/server";
import { submitScan, getScan } from "@/lib/services/plagiarism";
import { AppError, toAppError } from "@/lib/errors";
import { getSessionUser } from "@/lib/auth/session";
import { getGuest, guestTokenForId, GUEST_COOKIE_NAME } from "@/lib/auth/guest";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));

    const body = await req.json().catch(() => ({}));

    const text = String(body.text ?? "");
    const idempotencyKey = String(body.idempotencyKey ?? "");
    if (!text.trim()) throw new AppError("validation", "Text is required.", 422);
    if (!idempotencyKey) throw new AppError("validation", "idempotencyKey is required.", 422);

    let responseInit: ResponseInit | undefined;
    let scanUserId = user?.id ?? null;
    if (!user) {
      // Guest scans: reuse signed guest cookie id, else issue one (first visit).
      const guest = getGuest(req);
      if (guest) {
        scanUserId = guest.usageKey;
      } else {
        const id = randomUUID().replace(/-/g, "");
        scanUserId = `guest:${id}`;
        responseInit = {
          headers: {
            "Set-Cookie": `${GUEST_COOKIE_NAME}=${guestTokenForId(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
          },
        };
      }
    }

    const scan = await submitScan({
      text: text.trim(),
      userId: scanUserId,
      idempotencyKey,
    });

    return Response.json(
      { ok: true, scanId: scan.id, status: scan.status, similarity: scan.similarity ?? null, submittedAt: scan.submittedAt },
      responseInit,
    );
  } catch (e) {
    const appErr = toAppError(e, "scan");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    const guest = user ? null : getGuest(req);
    if (!user && !guest) throw new AppError("auth_failed", "Please sign in to continue.", 401);

    const scanId = req.nextUrl.searchParams.get("id");
    if (!scanId) throw new AppError("validation", "Scan ID is required.", 422);

    const scan = await getScan(scanId, user?.id ?? guest!.usageKey);
    return Response.json({ ok: true, ...scan });
  } catch (e) {
    const appErr = toAppError(e, "scan");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { runRephrase } from "@/lib/services/rephrasing";
import { AppError, toAppError } from "@/lib/errors";
import { getSessionUser } from "@/lib/auth/session";
import { getGuest, guestCookieHeader, guestLimit, checkGuestQuota } from "@/lib/auth/guest";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

/** Signed-in use is free and uncapped; we still record counts for statistics. */
async function recordUsage(userId: string): Promise<void> {
  const q = db();
  const dayKey = new Date().toISOString().slice(0, 10);

  await q(
    `INSERT INTO app.daily_usage (user_id, day, tool, count, credits)
     VALUES ($1, $2::date, 'rephrase', 1, 0)
     ON CONFLICT (user_id, day, tool) DO UPDATE SET count = daily_usage.count + 1`,
    [userId, dayKey],
  );
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));

    const body = await req.json().catch(() => ({}));

    const text = String(body.text ?? "");
    if (!text.trim()) throw new AppError("validation", "Text is required.", 422);

    let responseInit: ResponseInit | undefined;
    let guestToCharge: string | null = null;
    if (user) {
      await recordUsage(user.id);
    } else {
      // Guest mode: small quota, cookie-signed identity, no sign-in required.
      const guest = getGuest(req);
      if (guest) {
        await checkGuestQuota(guest.usageKey, "rephrase", await guestLimit("rephrase"), "You have used all your free rephrases for today. Create a free account for unlimited use.");
      } else {
        const id = randomUUID().replace(/-/g, "");
        guestToCharge = `guest:${id}`;
        responseInit = { headers: { "Set-Cookie": guestCookieHeader(id) } };
        await checkGuestQuota(guestToCharge, "rephrase", await guestLimit("rephrase"), "Free rephrase limit reached.");
      }
    }

    const result = await runRephrase({
      text: text.trim(),
      mode: body.mode ?? "standard",
      tone: body.tone || undefined,
      language: body.language || undefined,
      audience: body.audience || undefined,
    });

    const jobId = randomUUID();
    const q = db();
    // Guests have no row in app.users — these tables carry a FK, so store NULL.
    const actorId = user?.id ?? null;
    await q(
      `INSERT INTO app.rephrase_jobs (id, user_id, input_text, options, output_text, model, status)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6,'completed')`,
      [jobId, actorId, text, JSON.stringify({ mode: body.mode, tone: body.tone }), result.text, result.model],
    );

    await q(
      `INSERT INTO app.usage_events (user_id, tool, ref_id, input_tokens, output_tokens)
       VALUES ($1, 'rephrase', $2, $3, $4)`,
      [actorId, jobId, result.usage.input_tokens, result.usage.output_tokens],
    );

    return Response.json(
      { ok: true, jobId, text: result.text, model: result.model, wordCount: result.wordCount, charCount: result.charCount, usage: result.usage },
      responseInit,
    );
  } catch (e) {
    const appErr = toAppError(e, "rephrase");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

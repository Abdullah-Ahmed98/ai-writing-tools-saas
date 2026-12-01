import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { runWrite } from "@/lib/services/writing";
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
     VALUES ($1, $2::date, 'write', 1, 0)
     ON CONFLICT (user_id, day, tool) DO UPDATE SET count = daily_usage.count + 1`,
    [userId, dayKey],
  );
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));

    const body = await req.json().catch(() => ({}));

    const messages = Array.isArray(body.messages)
      ? (body.messages as { role: string; content: string }[])
          .filter((m) => m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant"))
          .slice(-20)
      : undefined;
    const topic = String(body.topic ?? messages?.at(-1)?.content ?? "");
    if (!topic.trim()) throw new AppError("validation", "Topic is required.", 422);

    let responseInit: ResponseInit | undefined;
    let guestToCharge: string | null = null;
    if (user) {
      await recordUsage(user.id);
    } else {
      // Guest mode: small quota, cookie-signed identity, no sign-in required.
      const guest = getGuest(req);
      if (guest) {
        await checkGuestQuota(guest.usageKey, "write", await guestLimit("write"), "You have used all your free generations for today. Create a free account for unlimited use.");
      } else {
        // First visit: issue the cookie and charge the new identity.
        const id = randomUUID().replace(/-/g, "");
        guestToCharge = `guest:${id}`;
        responseInit = { headers: { "Set-Cookie": guestCookieHeader(id) } };
        await checkGuestQuota(guestToCharge, "write", await guestLimit("write"), "Free generation limit reached.");
      }
    }

    const options = {
      topic: topic.trim(),
      messages: messages as { role: "user" | "assistant"; content: string }[] | undefined,
      contentType: body.contentType ?? "general",
      audience: body.audience || undefined,
      tone: body.tone || undefined,
      lengthRange: body.lengthRange,
      keywords: body.keywords,
      language: body.language || undefined,
      structure: body.structure || undefined,
    };

    let usage: { input_tokens: number; output_tokens: number } | undefined;
    const result = await runWrite(options, (u) => {
      usage = u;
    });

    const jobId = randomUUID();
    const q = db();
    // Guests have no row in app.users — these tables carry a FK, so store NULL.
    const actorId = user?.id ?? null;
    await q(
      `INSERT INTO app.writing_jobs (id, user_id, prompt_text, options, result_markdown, model, status)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6,'completed')`,
      [jobId, actorId, options.topic, JSON.stringify({ ...options }), result.markdown, result.model],
    );
    await q(
      `INSERT INTO app.usage_events (user_id, tool, ref_id, input_tokens, output_tokens)
       VALUES ($1, 'write', $2, $3, $4)`,
      [actorId, jobId, usage?.input_tokens ?? 0, usage?.output_tokens ?? 0],
    );

    return Response.json(
      { ok: true, jobId, markdown: result.markdown, model: result.model, wordCount: result.wordCount, charCount: result.charCount, usage },
      responseInit,
    );
  } catch (e) {
    const appErr = toAppError(e, "write");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

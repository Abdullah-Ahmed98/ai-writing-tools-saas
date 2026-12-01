import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, unauthenticated, toAppError } from "@/lib/errors";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    if (!user) throw unauthenticated();

    const cursor = req.nextUrl.searchParams.get("cursor");
    const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") ?? "25") || 25, 100);
    const q = db();

    const writesRes = await q<{ id: string; topic: string; created_at: string; result: string }>(
      `SELECT id, prompt_text AS topic, created_at::text AS created_at, result_markdown AS result
       FROM app.writing_jobs WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [user.id, limit],
    );

    const rephraseRes = await q<{ id: string; input: string; created_at: string; result: string }>(
      `SELECT id, input_text AS input, created_at::text AS created_at, output_text AS result
       FROM app.rephrase_jobs WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [user.id, limit],
    );

    const scansRes = await q<{ id: string; status: string; similarity: number | null; created_at: string; report: unknown }>(
      `SELECT id, status, similarity, submitted_at::text AS created_at, report_json AS report
       FROM app.plagiarism_scans WHERE user_id = $1 ORDER BY submitted_at DESC LIMIT $2`,
      [user.id, limit],
    );

    return Response.json({
      ok: true,
      writes: writesRes.rows,
      rephrases: rephraseRes.rows,
      scans: scansRes.rows,
      cursor,
      limit,
    });
  } catch (e) {
    const appErr = toAppError(e, "history");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req.headers.get("cookie"));
    if (!user) throw unauthenticated();

    const q = db();
    await q(`DELETE FROM app.writing_jobs WHERE user_id = $1`, [user.id]);
    await q(`DELETE FROM app.rephrase_jobs WHERE user_id = $1`, [user.id]);
    await q(`DELETE FROM app.plagiarism_scans WHERE user_id = $1`, [user.id]);
    return Response.json({ ok: true });
  } catch (e) {
    const appErr = toAppError(e, "history");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

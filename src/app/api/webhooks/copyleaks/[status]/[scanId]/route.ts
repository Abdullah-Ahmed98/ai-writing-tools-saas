/**
 * Copyleaks webhook receiver.
 *
 * Copyleaks calls back on the URL we set at submit time:
 *   {NEXT_PUBLIC_APP_URL}/api/webhooks/copyleaks/{status}/{scanId}
 * where {status} is one of: completed | error | creditsChecked | indexed.
 *
 * Integrity: Copyleaks documents no HMAC signature. We verify the
 * `developerPayload` secret we set at submit time and echoed back on every
 * webhook. Delivery is at-least-once, so handling must be idempotent.
 */

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parseCompletedWebhook, parseErrorWebhook, verifyWebhookPayload } from "@/lib/providers/copyleaks";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ status: string; scanId: string }>;
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { status, scanId } = await ctx.params;

  const payload = await req.json().catch(() => null);
  if (!payload) return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });

  // Reject anything that cannot prove it came from our submission.
  if (!verifyWebhookPayload(payload)) {
    console.warn(`[webhook:copyleaks] rejected ${status}/${scanId}: bad developerPayload`);
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const q = db();

  try {
    if (status === "completed") {
      const result = parseCompletedWebhook(payload);
      // Idempotent: only the first delivery transitions the row. Delivery is
      // at-least-once, so duplicates must be harmless.
      await q(
        `UPDATE app.plagiarism_scans
            SET status='completed', similarity=$2, report_json=$3::jsonb, completed_at=now()
          WHERE id=$1 AND status <> 'completed'`,
        [scanId, result.similarity ?? null, JSON.stringify(result)],
      );
      return Response.json({ ok: true });
    }

    if (status === "error") {
      const msg = parseErrorWebhook(payload);
      await q(
        `UPDATE app.plagiarism_scans SET status='failed', error=$2 WHERE id=$1 AND status NOT IN ('completed','failed')`,
        [scanId, msg],
      );
      return Response.json({ ok: true });
    }

    // creditsChecked / indexed — informational only; scan keeps processing.
    return Response.json({ ok: true, ignored: status });
  } catch (e) {
    console.error(`[webhook:copyleaks] ${status}/${scanId} failed:`, e);
    // Non-2xx makes Copyleaks retry.
    return Response.json({ ok: false }, { status: 500 });
  }
}

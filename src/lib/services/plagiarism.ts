/**
 * Plagiarism service — orchestrates the active plagiarism provider, persists
 * scan state, enforces idempotency, and applies per-user daily scan limits.
 *
 * Completion is webhook-driven: submitScan() returns "processing" and the
 * Copyleaks `completed` webhook (see /api/webhooks/copyleaks/[status]/[scanId])
 * transitions the row to "completed". There is no result-polling endpoint.
 */

import { randomUUID } from "crypto";
import {
  submitCopyleaksScan,
  isMockScanId,
  copyleaksSandboxMode,
} from "@/lib/providers/copyleaks";
import { submitQuetextScan, fetchQuetextResult } from "@/lib/providers/quetext";
import { getLimits, getProviderConfig, getProviderSetting } from "@/lib/providers/config-service";
import { AppError, notConfigured, quotaExceeded, validationError } from "@/lib/errors";
import { db, type Db } from "@/lib/db";

export interface SubmitScanInput {
  text: string;
  userId: string | null; // null = guest
  idempotencyKey: string;
}

export interface ScanRecord {
  id: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  isMock: boolean;
  similarity?: number | null;
  report?: unknown;
  error?: string | null;
  providerScanId?: string | null;
  submittedAt: string;
  completedAt?: string | null;
}

interface ScanRow {
  id: string;
  status: ScanRecord["status"];
  similarity: number | null;
  report: unknown;
  error: string | null;
  provider: string;
  providerScanId: string | null;
  providerMode: string;
  submittedAt: string;
  completedAt: string | null;
}

const SELECT_COLS = `id, status, similarity, report_json AS "report", error,
  provider, provider_scan_id AS "providerScanId", provider_mode AS "providerMode",
  submitted_at::text AS "submittedAt", completed_at::text AS "completedAt"`;

type PlagiarismProvider = "quetext" | "copyleaks";

/**
 * Which plagiarism backend to use. An explicit setting wins; otherwise prefer
 * whichever provider is actually enabled.
 */
async function activePlagiarismProvider(): Promise<PlagiarismProvider> {
  const explicit = await getProviderSetting<string>("plagiarism_provider");
  if (explicit === "quetext" || explicit === "copyleaks") return explicit;
  const [qt, cl] = await Promise.all([getProviderConfig("quetext"), getProviderConfig("copyleaks")]);
  if (qt?.enabled) return "quetext";
  return cl?.enabled ? "copyleaks" : "quetext";
}

/** Map a DB row to the client shape — never spread raw columns. */
function toRecord(r: ScanRow): ScanRecord {
  return {
    id: r.id,
    status: r.status,
    isMock: r.providerMode === "mock" || isMockScanId(r.providerScanId ?? ""),
    similarity: r.similarity,
    report: r.report,
    error: r.error,
    providerScanId: r.providerScanId,
    submittedAt: r.submittedAt,
    completedAt: r.completedAt,
  };
}

export async function submitScan(input: SubmitScanInput): Promise<ScanRecord> {
  const q: Db = db();
  const limits = await getLimits();
  // Signed-in scans are free and uncapped; guests keep a small daily allowance.
  const dailyLimit = input.userId ? Infinity : (limits["guest_scans_per_day"] ?? 1);

  const dayKey = new Date().toISOString().slice(0, 10);

  // --- Idempotency FIRST: a retry of the same submission must return the
  // existing scan rather than burning quota or paying for a duplicate scan.
  const existing = await q<ScanRow>(
    `SELECT ${SELECT_COLS} FROM app.plagiarism_scans
      WHERE user_id IS NOT DISTINCT FROM $1 AND idempotency_key = $2`,
    [input.userId, input.idempotencyKey],
  );
  if (existing.rows.length > 0) return toRecord(existing.rows[0]);

  // --- Per-user / guest daily scan limit -----------------------------------
  const countRes = await q<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM app.daily_usage WHERE user_id = $1 AND day = $2::date AND tool = 'scan'`,
    [input.userId ?? "guest", dayKey],
  );
  if ((countRes.rows[0]?.c ?? 0) >= dailyLimit) {
    throw quotaExceeded(
      input.userId
        ? "You have reached your daily scan limit."
        : "You have reached the guest scan limit. Sign in for more scans.",
    );
  }

  // --- Validate text length -------------------------------------------------
  const words = input.text.trim().split(/\s+/).filter(Boolean).length;
  const maxWords = limits["max_input_words"] ?? 5000;
  if (words > maxWords) throw validationError(`Text exceeds ${maxWords}-word limit for scanning.`);

  // A scan without a connected provider is not a scan. Refuse rather than
  // returning invented similarity numbers as if they were real.
  const provider = await activePlagiarismProvider();
  const cfg = await getProviderConfig(provider);
  if (!cfg?.enabled) throw notConfigured(provider);

  const scanId = randomUUID();
  await q(
    `INSERT INTO app.plagiarism_scans (id, user_id, idempotency_key, provider, provider_mode, status)
     VALUES ($1, $2, $3, $4, 'real', 'pending')`,
    [scanId, input.userId, input.idempotencyKey, provider],
  );

  try {
    const sub =
      provider === "quetext"
        ? await submitQuetextScan(scanId, input.text)
        : await submitCopyleaksScan(scanId, input.text, {
            mock: false,
            sandbox: await copyleaksSandboxMode(),
          });

    await q(`UPDATE app.plagiarism_scans SET status='processing', provider_scan_id=$2 WHERE id=$1`, [
      scanId,
      sub.providerScanId,
    ]);
    await q(
      `INSERT INTO app.daily_usage (user_id, day, tool, count, credits)
       VALUES ($1, $2::date, 'scan', 1, 0)
       ON CONFLICT (user_id, day, tool) DO UPDATE SET count = daily_usage.count + 1`,
      [input.userId ?? "guest", dayKey],
    );

    return {
      id: scanId,
      status: "processing",
      isMock: false,
      providerScanId: sub.providerScanId,
      submittedAt: new Date().toISOString(),
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Submission failed";
    await q(`UPDATE app.plagiarism_scans SET status='failed', error=$2 WHERE id=$1`, [scanId, msg]);
    throw e;
  }
}

/**
 * Read the current state of a scan.
 *
 * Copyleaks pushes completion by webhook → pure DB read. Quetext has no
 * webhooks, so an in-flight Quetext scan is polled here and the row is
 * updated on completion. Polling a finished row is still a plain DB read.
 */
export async function getScan(scanId: string, userId: string | null): Promise<ScanRecord> {
  const q: Db = db();
  const res = await q<ScanRow>(
    `SELECT ${SELECT_COLS} FROM app.plagiarism_scans
      WHERE id = $1 AND user_id IS NOT DISTINCT FROM $2`,
    [scanId, userId],
  );
  const row = res.rows[0];
  if (!row) throw new AppError("not_found", "Scan not found or you do not have access to it.", 404);

  if (row.status !== "processing" || row.provider !== "quetext" || !row.providerScanId) {
    return toRecord(row);
  }

  try {
    const poll = await fetchQuetextResult(row.providerScanId);
    if (!poll.done) return toRecord(row);

    const r = poll.result;
    await q(
      `UPDATE app.plagiarism_scans
          SET status='completed', similarity=$2, report_json=$3::jsonb, completed_at=now()
        WHERE id=$1`,
      [row.id, r.similarity ?? null, JSON.stringify(r)],
    );
    return {
      ...toRecord(row),
      status: "completed",
      similarity: r.similarity ?? null,
      report: r,
      completedAt: new Date().toISOString(),
    };
  } catch (e) {
    // A transient provider/network error must not fail the poll — the client
    // simply retries. Hard provider errors are recorded once.
    if (e instanceof AppError && e.category !== "connectivity") {
      const msg = e.message;
      await q(`UPDATE app.plagiarism_scans SET status='failed', error=$2 WHERE id=$1`, [row.id, msg]);
      return { ...toRecord(row), status: "failed", error: msg };
    }
    return toRecord(row);
  }
}

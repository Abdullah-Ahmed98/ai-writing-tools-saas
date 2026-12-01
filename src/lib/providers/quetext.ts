/**
 * Quetext provider — plagiarism + AI detection. Server-side only.
 *
 * Quetext is *polling*-based (no webhooks), which is why it can run on any
 * deployment without a public HTTPS callback URL.
 *   1. POST /v2/report               → { data: { id } }
 *   2. GET  /v2/report/{id}          → 409 while running (data.progress 0–1),
 *                                      200 when done (percentage, score, matches[])
 *
 * Auth: `X-API-Key` header. Keys come from Account → API Keys.
 */

import { AppError, connectivityIssue, invalidCredentials, notConfigured, rateLimited } from "@/lib/errors";
import { getDecryptedCredential, getProviderConfig } from "./config-service";
import type { TestResult, ScanSubmit, ScanResult, ScanSource } from "./types";

function apiBase(): string {
  return (process.env.QUETEXT_API_BASE ?? "https://www.quetext.com/api/v2").replace(/\/+$/, "");
}

async function apiKey(explicit?: string): Promise<string> {
  if (explicit) return explicit;
  const stored = await getDecryptedCredential("quetext");
  if (!stored?.apiKey) throw notConfigured("Quetext");
  return stored.apiKey;
}

interface Envelope<T> {
  status?: boolean;
  data?: T;
  code?: number;
  message?: string;
}

async function call<T>(path: string, init: RequestInit, key: string): Promise<{ res: Response; body: Envelope<T> | null }> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      ...init,
      headers: {
        "X-API-Key": key,
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw connectivityIssue("Quetext", msg);
  }
  const body = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (res.status === 401 || res.status === 403) throw invalidCredentials("Quetext");
  if (res.status === 429) throw rateLimited("Quetext");
  if (res.status === 402) {
    throw new AppError("quota", "Quetext wallet balance is too low to run this scan. Top up in your Quetext account.", 402);
  }
  return { res, body };
}

/** Verify the key against a read-only endpoint — never bills a scan. */
export async function testQuetextCredentials(explicit?: string): Promise<TestResult> {
  try {
    const key = await apiKey(explicit);
    const { res } = await call<unknown>("/plan", { method: "GET" }, key);
    if (!res.ok) return { ok: false, error: "unverified", note: `Unexpected response ${res.status} while verifying the key.` };
    return { ok: true, note: "Connection verified. Scans run on Quetext's prepaid wallet ($0.10 / 1,000 words)." };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.category, note: e.message };
    return { ok: false, error: "connectivity", note: e instanceof Error ? e.message : "Could not verify Quetext." };
  }
}

/** Submit a scan. Runs on the stored (paid) key only — the plan endpoint is free. */
export async function submitQuetextScan(scanId: string, text: string): Promise<ScanSubmit> {
  const key = await apiKey();
  const { res, body } = await call<{ id?: string }>(
    "/report",
    { method: "POST", body: JSON.stringify({ text, title: "WriteWell scan" }) },
    key,
  );
  if (!res.ok || !body?.data?.id) {
    if (res.status === 400) {
      throw new AppError("validation", body?.message ?? "Quetext rejected the text (20–50,000 words allowed).", 422);
    }
    throw new AppError("server", `Quetext submission failed (HTTP ${res.status})${body?.message ? `: ${body.message}` : ""}`, res.status);
  }
  // Our own scan id is what the client polls; keep Quetext's id for the API call.
  void scanId;
  return { providerScanId: body.data.id, status: "processing" };
}

interface QuetextReport {
  /** "in-progress" | "completed" */
  status?: string;
  /** Scan progress 0–100. NOT the plagiarism figure. */
  percentage?: number;
  /** Plagiarism score 0–100. This is the similarity value. */
  score?: number;
  word_count?: number;
  matches?: { source?: { url?: string; title?: string }; percent_similar?: number }[];
}

/**
 * Poll once.
 *
 * Quetext answers 200 with `status: "in-progress"` while working — not 409 as
 * the docs suggest — so completion is decided by the status field, and the
 * similarity figure is `score`, never `percentage` (that one is progress).
 */
export async function fetchQuetextResult(
  providerScanId: string,
): Promise<{ done: false; progress?: number } | { done: true; result: ScanResult }> {
  const key = await apiKey();
  const { res, body } = await call<QuetextReport>(`/report/${encodeURIComponent(providerScanId)}`, { method: "GET" }, key);

  const d = body?.data;
  if (res.status === 409) return { done: false, progress: d?.percentage };
  if (!res.ok || !d) {
    throw new AppError("server", `Quetext report fetch failed (HTTP ${res.status})`, res.status);
  }
  if (d.status !== "completed") return { done: false, progress: d.percentage };

  const sources: ScanSource[] = (d.matches ?? [])
    .filter((m) => m.source?.url)
    .map((m) => ({
      url: m.source!.url as string,
      title: m.source?.title,
      similarity: typeof m.percent_similar === "number" ? Math.round(m.percent_similar) : undefined,
    }));

  const similarity = typeof d.score === "number" ? Math.min(Math.max(d.score, 0), 100) : undefined;

  return {
    done: true,
    result: {
      providerScanId,
      status: "completed",
      similarity,
      sources,
      summary:
        typeof similarity === "number"
          ? `Scan complete: ${similarity}% overall similarity${sources.length ? `, ${sources.length} matching source${sources.length === 1 ? "" : "s"}` : ""}${typeof d.word_count === "number" ? `, ${d.word_count} words scanned` : ""}.`
          : "Scan complete.",
      raw: d,
    },
  };
}

/** Whether Quetext is the active plagiarism provider. */
export async function quetextEnabled(): Promise<boolean> {
  const cfg = await getProviderConfig("quetext");
  return Boolean(cfg?.enabled);
}

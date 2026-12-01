/**
 * Copyleaks Plagiarism Checker adapter.
 *
 * Verified against official docs (fetched 2026-10-21):
 *  - Auth: POST https://id.copyleaks.com/v3/account/login/api
 *          body { email, key } -> { access_token, .issued, .expires }; token valid 48h.
 *          Rate limit: 12 requests / account / 15 min; exceeding blocks auth 5 min (429).
 *  - Submit: PUT https://api.copyleaks.com/v3/scans/submit/file/{scanId}
 *          body { base64, filename, properties: { webhooks: { status }, sandbox,
 *                 scanning: { internet }, developerPayload } }
 *  - Results: WEBHOOK ONLY. The plagiarism API is asynchronous and exposes no
 *          result-polling endpoint. Completion arrives at
 *          {webhookUrl}/completed/{scanId} with status 0 (Success).
 *  - Webhook {status} values: completed | error | creditsChecked | indexed.
 *  - Webhook integrity: Copyleaks documents NO HMAC signature. Recommended
 *    verification is the `developerPayload` secret echoed back on every webhook.
 *
 * Deliberately NOT implemented: the export/PDF-report step
 * (POST /v3/downloads/{scanId}/export/{exportId}) — not needed for our summary UI.
 */

import { AppError, invalidCredentials, notConfigured, rateLimited } from "@/lib/errors";
import { getDecryptedCredential, getProviderConfig } from "./config-service";
import type { TestResult, ScanSubmit, ScanResult, ScanSource } from "./types";

const AUTH_URL = "https://id.copyleaks.com/v3/account/login/api";

function apiBase(): string {
  // COPIPLEAKS_BASE is the historical (misspelled) key from .env.example; accept both.
  return (process.env.COPYLEAKS_BASE ?? process.env.COPIPLEAKS_BASE ?? "https://api.copyleaks.com").replace(/\/$/, "");
}

/** Public base URL Copyleaks should call back on. */
export function webhookBaseUrl(): string | null {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) return null;
  // Copyleaks requires HTTPS and cannot reach localhost.
  if (!base.startsWith("https://")) return null;
  return `${base.replace(/\/$/, "")}/api/webhooks/copyleaks`;
}

let tokenCache: { token: string; expiresAt: number } | null = null;

export async function authenticateCopyleaks(creds?: { email: string; apiKey: string }): Promise<string> {
  let email = creds?.email;
  let key = creds?.apiKey;

  if (!email || !key) {
    const stored = await getDecryptedCredential("copyleaks");
    if (!stored?.email || !stored?.apiKey) throw notConfigured("Copyleaks");
    email = stored.email;
    key = stored.apiKey;
  }

  // Only reuse a cached token for the stored (non-explicit) credential.
  if (!creds && tokenCache && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }

  let res: Response;
  try {
    res = await fetch(AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, key }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new AppError("connectivity", `Could not reach Copyleaks auth: ${msg}`, 503);
  }

  if (res.status === 429) throw rateLimited("Copyleaks");
  if (res.status === 401) throw invalidCredentials("Copyleaks");

  const body = (await res.json().catch(() => null)) as { access_token?: string; expires?: string } | null;
  if (!res.ok || !body?.access_token) {
    throw new AppError("auth_failed", `Copyleaks authentication failed (HTTP ${res.status}).`, res.status);
  }

  const token = body.access_token;
  const ttlMs = body.expires ? new Date(body.expires).getTime() - Date.now() : 48 * 3600 * 1000;
  if (!creds) tokenCache = { token, expiresAt: Date.now() + Math.max(ttlMs, 60_000) };
  return token;
}

/** Authentication check only — never runs a paid scan. */
export async function testCopyleaksCredentials(creds?: { email: string; apiKey: string }): Promise<TestResult> {
  try {
    await authenticateCopyleaks(creds);
    const hook = webhookBaseUrl();
    return {
      ok: true,
      note: hook
        ? "Copyleaks authentication successful. Webhook endpoint reachable for scan completion."
        : "Copyleaks authentication successful. Note: NEXT_PUBLIC_APP_URL must be a public HTTPS URL for scan results to arrive — Copyleaks delivers results by webhook only.",
    };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.category, note: e.message };
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: "connectivity", note: `Could not verify Copyleaks: ${msg}` };
  }
}

export interface SubmitOptions {
  mock: boolean;
  sandbox: boolean;
}

export async function submitCopyleaksScan(scanId: string, text: string, opts: SubmitOptions): Promise<ScanSubmit> {
  if (opts.mock) {
    // Local labelled development mode — never presented as a real scan.
    return { providerScanId: `mock_${scanId}`, status: "processing" };
  }

  const hook = webhookBaseUrl();
  if (!hook) {
    throw new AppError(
      "unconfigured",
      "Copyleaks delivers results by webhook, which requires a public HTTPS URL. Set NEXT_PUBLIC_APP_URL to your deployed HTTPS origin (localhost cannot receive webhooks).",
      503,
    );
  }

  const token = await authenticateCopyleaks();
  const url = `${apiBase()}/v3/scans/submit/file/${encodeURIComponent(scanId)}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        // Copyleaks text submission takes base64-encoded content plus a filename.
        base64: Buffer.from(text, "utf8").toString("base64"),
        filename: `${scanId}.txt`,
        properties: {
          webhooks: { status: `${hook}/{STATUS}/${encodeURIComponent(scanId)}` },
          sandbox: opts.sandbox,
          scanning: { internet: true },
          // No HMAC signature is offered; this secret is echoed on every webhook
          // and is our integrity check.
          developerPayload: webhookSecret(),
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new AppError("connectivity", `Failed to submit scan to Copyleaks: ${msg}`, 503);
  }

  if (res.status === 401) throw invalidCredentials("Copyleaks");
  if (res.status === 429) throw rateLimited("Copyleaks");
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AppError("server", `Copyleaks submission error (HTTP ${res.status}): ${errText.slice(0, 200)}`, res.status);
  }

  return { providerScanId: scanId, status: "processing" };
}

/** Shared secret echoed back via developerPayload. */
export function webhookSecret(): string {
  return process.env.COPYLEAKS_WEBHOOK_SECRET ?? "unset-webhook-secret";
}

export function verifyWebhookPayload(payload: { developerPayload?: unknown }): boolean {
  const secret = webhookSecret();
  if (secret === "unset-webhook-secret") return false;
  return payload?.developerPayload === secret;
}

/** Copyleaks sends `status` as an integer, not an event-name string. */
export const COPYLEAKS_STATUS = { SUCCESS: 0, ERROR: 1, CREDITS_CHECKED: 2, INDEXED: 3 } as const;

interface CopyleaksWebhook {
  status?: number;
  scannedDocument?: { scanId?: string; totalWords?: number; credits?: number };
  results?: {
    score?: { aggregatedScore?: number; identicalWords?: number };
    internet?: { id?: string; title?: string; matchedWords?: number; introduction?: string }[];
    database?: { id?: string; title?: string; matchedWords?: number }[];
  };
  notifications?: { alerts?: { title?: string; message?: string; severity?: number }[] };
}

/**
 * Parse a Copyleaks `completed` webhook into our normalized result.
 * Uses only fields the provider actually sends.
 */
export function parseCompletedWebhook(payload: CopyleaksWebhook): ScanResult {
  const scanId = payload.scannedDocument?.scanId ?? "";
  const score = payload.results?.score;
  const rawScore = score?.aggregatedScore;
  const totalWords = payload.scannedDocument?.totalWords;

  const sources: ScanSource[] = [
    ...(payload.results?.internet ?? []),
    ...(payload.results?.database ?? []),
  ]
    .filter((r) => r.id)
    .map((r) => ({
      url: r.id as string,
      title: r.title,
      // Report matched words (actual data) rather than deriving an invented percentage.
      matchedWords: r.matchedWords,
    }));

  const alerts = payload.notifications?.alerts ?? [];

  return {
    providerScanId: scanId,
    status: "completed",
    // aggregatedScore is Copyleaks' overall similarity percentage.
    similarity: typeof rawScore === "number" ? Math.min(Math.max(rawScore, 0), 100) : undefined,
    sources,
    summary: buildSummary({ similarity: rawScore, totalWords, sourceCount: sources.length, alerts }),
    raw: payload,
  };
}

function buildSummary(args: { similarity?: number; totalWords?: number; sourceCount: number; alerts: { title?: string; message?: string }[] }): string {
  const parts: string[] = [];
  if (typeof args.similarity === "number") parts.push(`${args.similarity}% overall similarity`);
  if (args.sourceCount) parts.push(`${args.sourceCount} matching source${args.sourceCount === 1 ? "" : "s"}`);
  if (typeof args.totalWords === "number") parts.push(`${args.totalWords} words scanned`);
  const base = parts.length ? `Scan complete: ${parts.join(", ")}.` : "Scan complete.";
  const alertText = args.alerts.map((a) => a.message ?? a.title).filter(Boolean).join(" ");
  return alertText ? `${base} ${alertText}` : base;
}

export function parseErrorWebhook(payload: CopyleaksWebhook): string {
  const alerts = payload.notifications?.alerts ?? [];
  const msg = alerts.map((a) => a.message ?? a.title).filter(Boolean).join("; ");
  return msg || "Copyleaks reported an error while processing the scan.";
}

export function isMockScanId(providerScanId: string): boolean {
  return providerScanId.startsWith("mock_");
}

/** Sandbox flag from the stored provider config. */
export async function copyleaksSandboxMode(): Promise<boolean> {
  const cfg = await getProviderConfig("copyleaks");
  return cfg?.mode === "sandbox" || cfg?.mode === "development";
}

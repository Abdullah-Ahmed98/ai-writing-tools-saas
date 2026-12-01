/**
 * Anthropic Claude provider — server-side only.
 * Uses fetch against https://api.anthropic.com (no SDK dependency, minimal surface area).
 * Verified against official docs (2026-10):
 *  - Auth: Authorization: Bearer <key> (primary); x-api-key still supported as legacy.
 *  - POST /v1/messages with { model, max_tokens, messages }.
 *  - Minimal key validation: GET /v1/models → 200 valid, 401 invalid.
 *  - Usage fields: input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens.
 */

import { AppError, connectivityIssue, invalidCredentials, notConfigured, rateLimited, overloaded } from "@/lib/errors";

export const ANTHROPIC_MODELS = [
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (recommended)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (fastest, cheapest)" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (most capable)" },
];

export const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";

export interface AnthropicMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AnthropicResult {
  content: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens?: number | null;
    cache_read_input_tokens?: number | null;
  };
  model: string;
  stopReason?: string;
}

function baseUrl() {
  return process.env.ANTHROPIC_API_BASE ?? "https://api.anthropic.com";
}
function apiVersion() {
  return process.env.ANTHROPIC_API_VERSION ?? "2023-06-01";
}

export async function getAnthropicKey(): Promise<string | null> {
  try {
    // Route through config-service so bytea/text handling and the JSON envelope
    // stay in one place — this previously returned the raw decrypted JSON
    // envelope as if it were the API key.
    const { getDecryptedCredential } = require("./config-service") as typeof import("./config-service");
    const stored = await getDecryptedCredential("anthropic");
    return stored?.apiKey ?? null;
  } catch {
    return null;
  }
}

/**
 * Verify the stored (or supplied) API key with a minimal, near-zero-cost call.
 * Returns a sanitized result — never the key itself.
 */
export async function testAnthropicKey(key?: string): Promise<{
  ok: boolean;
  error?: string;
  modelAvailable?: boolean;
  note?: string;
  models?: { id: string; label: string }[];
}> {
  const candidate = key ?? (await getAnthropicKey());
  if (!candidate) return { ok: false, error: "no_key", note: "No API key is configured yet." };

  try {
    const res = await fetch(`${baseUrl()}/v1/models`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${candidate}`,
        "anthropic-version": apiVersion(),
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (res.status === 401) return { ok: false, error: "auth_failed", note: "The API key was rejected by Anthropic (401)." };
    if (res.status === 429) return { ok: false, error: "rate_limited", note: "Anthropic is rate-limiting this key (429)." };
    if (res.status >= 500) return { ok: false, error: "connectivity", note: `Anthropic returned HTTP ${res.status}. Try again shortly.` };
    if (!res.ok) return { ok: false, error: "unverified", note: `Unexpected response ${res.status} while verifying the key.` };

    const body = await res.json().catch(() => null) as { data?: { id: string }[] } | null;
    const models = body?.data?.map((m) => m.id) ?? [];
    const activeModel = await getActiveModel();
    const modelAvailable = activeModel ? models.includes(activeModel) : undefined;
    return {
      ok: true,
      note: modelAvailable === false ? "Key valid, but the currently selected model may not be available on your account." : "Connection verified.",
      modelAvailable,
      models: models.length ? models.map((id) => ({ id, label: id })) : undefined,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: "connectivity", note: `Could not reach Anthropic (${msg}). Check your network; this does not confirm the key is invalid.` };
  }
}

export async function getActiveModel(): Promise<string> {
  try {
    const { getProviderSetting } = require("./config-service") as typeof import("./config-service");
    const cfg = await getProviderSetting<Record<string, unknown>>("anthropic");
    return (cfg?.model as string | undefined) ?? DEFAULT_ANTHROPIC_MODEL;
  } catch {
    return DEFAULT_ANTHROPIC_MODEL;
  }
}

export async function anthropicMessages(messages: AnthropicMessage[], opts: { model?: string; maxTokens?: number; temperature?: number; timeoutMs?: number }): Promise<AnthropicResult> {
  const key = await getAnthropicKey();
  if (!key) throw notConfigured("Claude (Anthropic)");

  const model = opts.model ?? (await getActiveModel());
  const maxTokens = opts.maxTokens ?? 4096;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 90_000);

  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/v1/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "anthropic-version": apiVersion(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, max_tokens: maxTokens, messages }),
      signal: controller.signal,
    });
  } catch (e) {
    const cause = e instanceof Error ? e.message : String(e);
    if (cause.includes("aborted")) throw new AppError("timeout", "Claude request timed out. Try a smaller output or retry.", 504);
    throw connectivityIssue("Anthropic", cause);
  } finally {
    clearTimeout(timer);
  }

  const ct = res.headers.get("content-type") ?? "";
  const body = ct.includes("application/json") ? await res.json().catch(() => null) : null;

  if (res.status === 401) {
    const errMsg = body?.error?.message ?? "authentication failed";
    throw invalidCredentials(`Anthropic: ${errMsg}`);
  }
  if (res.status === 429) throw rateLimited("Anthropic");
  if (res.status === 529) throw overloaded("Anthropic");
  if (res.status >= 500) throw connectivityIssue("Anthropic", `HTTP ${res.status}`);
  if (!res.ok) {
    const errType = body?.error?.type ?? "unknown";
    const errMsg = body?.error?.message ?? `HTTP ${res.status}`;
    throw new AppError(errType === "invalid_request_error" ? "validation" : "server", `Anthropic error: ${errMsg}`, res.status);
  }

  const data = body as {
    content?: { type: string; text?: string }[];
    usage?: AnthropicResult["usage"];
    model?: string;
    stop_reason?: string;
  };

  const text = (data.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("");

  return {
    content: text,
    usage: data.usage ?? { input_tokens: 0, output_tokens: 0 },
    model: data.model ?? model,
    stopReason: data.stop_reason,
  };
}

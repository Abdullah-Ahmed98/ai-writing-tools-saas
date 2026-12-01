/**
 * OpenAI provider — server-side only.
 * Uses fetch against https://api.openai.com (no SDK dependency, same minimal
 * surface area as the Anthropic adapter).
 * Verified against official docs (2026-10):
 *  - Auth: Authorization: Bearer <key>.
 *  - POST /v1/chat/completions with { model, messages }.
 *  - Minimal key validation: GET /v1/models → 200 valid, 401 invalid.
 *  - Usage fields: prompt_tokens, completion_tokens.
 */

import { AppError, connectivityIssue, invalidCredentials, notConfigured, rateLimited } from "@/lib/errors";

export const OPENAI_MODELS = [
  { id: "gpt-6-luna", label: "GPT-6 Luna (recommended)" },
  { id: "gpt-6-astra", label: "GPT-6 Astra" },
  { id: "gpt-6.1-sol", label: "GPT-6.1 Sol" },
  { id: "gpt-4o", label: "GPT-4o" },
  { id: "gpt-4o-mini", label: "GPT-4o Mini" },
  { id: "o1", label: "o1" },
  { id: "o3-mini", label: "o3-mini" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
  { id: "grok-2", label: "Grok 2 (xAI)" },
  { id: "deepseek-chat", label: "DeepSeek Chat" },
];

export const DEFAULT_OPENAI_MODEL = "gpt-6-luna";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatResult {
  content: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
  model: string;
  stopReason?: string;
}

function baseUrl() {
  return process.env.OPENAI_API_BASE ?? "https://api.openai.com";
}

export async function getOpenAIApiKey(): Promise<string | null> {
  try {
    const { db } = require("@/lib/db") as typeof import("@/lib/db");
    const { decryptSecret } = require("@/lib/crypto") as typeof import("@/lib/crypto");
    const { getDecryptedCredential } = require("./config-service") as typeof import("./config-service");
    const stored = await getDecryptedCredential("openai");
    if (stored?.apiKey) return stored.apiKey;
    return null;
  } catch {
    return null;
  }
}

/**
 * Verify the stored (or supplied) API key with a minimal, near-zero-cost call.
 * Returns a sanitized result — never the key itself.
 */
export async function testOpenAIKey(key?: string): Promise<{ ok: boolean; error?: string; modelAvailable?: boolean; note?: string; models?: { id: string; label: string }[] }> {
  const candidate = key ?? (await getOpenAIApiKey());
  if (!candidate) return { ok: false, error: "no_key", note: "No API key is configured yet." };

  try {
    const res = await fetch(`${baseUrl()}/v1/models`, {
      method: "GET",
      headers: { Authorization: `Bearer ${candidate}` },
      signal: AbortSignal.timeout(15_000),
    });

    if (res.status === 401) return { ok: false, error: "auth_failed", note: "The API key was rejected by OpenAI (401)." };
    if (res.status === 429) return { ok: false, error: "rate_limited", note: "OpenAI is rate-limiting this key (429)." };
    if (res.status >= 500) return { ok: false, error: "connectivity", note: `OpenAI returned HTTP ${res.status}. Try again shortly.` };
    if (!res.ok) return { ok: false, error: "unverified", note: `Unexpected response ${res.status} while verifying the key.` };

    const body = (await res.json().catch(() => null)) as { data?: { id: string }[] } | null;
    const modelIds = body?.data?.map((m) => m.id) ?? [];
    const activeModel = await getActiveModel();
    const modelAvailable = activeModel ? modelIds.includes(activeModel) : undefined;
    const relevantModels = modelIds
      .filter((id) => !id.includes("audio") && !id.includes("realtime") && !id.includes("embedding") && !id.includes("tts") && !id.includes("whisper") && !id.includes("dall-e"))
      .map((id) => ({ id, label: id }));

    return {
      ok: true,
      note: modelAvailable === false ? "Key valid, but the currently selected model may not be available on your account." : "Connection verified.",
      modelAvailable,
      models: relevantModels.length > 0 ? relevantModels : undefined,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: "connectivity", note: `Could not reach OpenAI (${msg}). Check your network; this does not confirm the key is invalid.` };
  }
}

export async function getActiveModel(): Promise<string> {
  try {
    const { getProviderSetting } = require("./config-service") as typeof import("./config-service");
    const cfg = await getProviderSetting<Record<string, unknown>>("openai");
    return (cfg?.model as string | undefined) ?? DEFAULT_OPENAI_MODEL;
  } catch {
    return DEFAULT_OPENAI_MODEL;
  }
}

export async function openaiChat(messages: ChatMessage[], opts: { model?: string; maxTokens?: number; temperature?: number; timeoutMs?: number }): Promise<ChatResult> {
  const key = await getOpenAIApiKey();
  if (!key) throw notConfigured("OpenAI");

  const model = opts.model ?? (await getActiveModel());
  const maxTokens = opts.maxTokens ?? 4096;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 90_000);

  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/v1/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, max_completion_tokens: maxTokens, messages }),
      signal: controller.signal,
    });
  } catch (e) {
    const cause = e instanceof Error ? e.message : String(e);
    if (cause.includes("aborted")) throw new AppError("timeout", "OpenAI request timed out. Try a smaller output or retry.", 504);
    throw connectivityIssue("OpenAI", cause);
  } finally {
    clearTimeout(timer);
  }

  const ct = res.headers.get("content-type") ?? "";
  const body = ct.includes("application/json") ? await res.json().catch(() => null) : null;

  if (res.status === 401) {
    const errMsg = body?.error?.message ?? "authentication failed";
    throw invalidCredentials(`OpenAI: ${errMsg}`);
  }
  if (res.status === 429) throw rateLimited("OpenAI");
  if (res.status >= 500) throw connectivityIssue("OpenAI", `HTTP ${res.status}`);
  if (!res.ok) {
    const errType = body?.error?.type ?? "unknown";
    const errMsg = body?.error?.message ?? `HTTP ${res.status}`;
    throw new AppError(errType === "invalid_request_error" ? "validation" : "server", `OpenAI error: ${errMsg}`, res.status);
  }

  const data = body as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    model?: string;
  };

  const text = data.choices?.[0]?.message?.content ?? "";

  return {
    content: text,
    usage: {
      input_tokens: data.usage?.prompt_tokens ?? 0,
      output_tokens: data.usage?.completion_tokens ?? 0,
    },
    model: data.model ?? model,
    stopReason: data.choices?.[0]?.finish_reason,
  };
}

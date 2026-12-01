/**
 * Generic LLM adapter — server-side only. Uses fetch, no SDK.
 *
 * One code path for every provider in the catalog:
 *   protocol "openai"    → POST {baseUrl}/v1/chat/completions
 *   protocol "anthropic" → POST {baseUrl}/v1/messages  (auth + body differ)
 *
 * The admin picks a preset (or a custom base URL), tests it, and saves. The
 * connection is stored as:
 *   app.provider_settings  setting="llm_config" → { preset, protocol, baseUrl, model, models[] }
 *   app.provider_credentials provider="llm"     → encrypted { apiKey }
 *
 * Nothing here hardcodes a vendor — adding one is a catalog entry.
 */

import { AppError, connectivityIssue, invalidCredentials, rateLimited, notConfigured } from "@/lib/errors";
import { getPreset, type LlmProtocol, type ModelOption } from "./catalog";
import { getProviderSetting, getDecryptedCredential } from "./config-service";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatResult {
  content: string;
  usage: { input_tokens: number; output_tokens: number };
  model: string;
  stopReason?: string;
}

export interface LlmConfig {
  preset: string;
  protocol: LlmProtocol;
  baseUrl: string;
  model: string | null;
  models: ModelOption[];
  mode?: string;
}

export interface TestOutcome {
  ok: boolean;
  error?: string;
  note?: string;
  models?: ModelOption[];
}

const ANTHROPIC_VERSION = process.env.ANTHROPIC_API_VERSION ?? "2023-06-01";
const FALLBACK_BASE = "https://api.openai.com";

function trimBase(url: string): string {
  return url.replace(/\/+$/, "");
}

export async function getLlmConfig(): Promise<LlmConfig> {
  try {
    const stored = await getProviderSetting<Partial<LlmConfig>>("llm_config");
    const preset = getPreset(stored?.preset);
    return {
      preset: stored?.preset ?? preset.id,
      protocol: stored?.protocol ?? preset.protocol,
      baseUrl: trimBase(stored?.baseUrl || preset.baseUrl || process.env.LLM_API_BASE || FALLBACK_BASE),
      model: stored?.model ?? preset.models[0]?.id ?? null,
      models: stored?.models ?? preset.models,
      mode: stored?.mode,
    };
  } catch {
    const preset = getPreset("openai");
    return { preset: preset.id, protocol: preset.protocol, baseUrl: preset.baseUrl, model: preset.models[0].id, models: preset.models };
  }
}

export async function getLLMApiKey(): Promise<string | null> {
  try {
    const stored = await getDecryptedCredential("llm");
    return stored?.apiKey ?? null;
  } catch {
    return null;
  }
}

function authHeaders(protocol: LlmProtocol, key: string): Record<string, string> {
  // Anthropic accepts Bearer (primary per current docs); OpenAI-compatible
  // providers require it.
  return { Authorization: `Bearer ${key}` };
}

/** Provider-specific headers beyond auth. */
function extraHeaders(protocol: LlmProtocol, baseUrl: string): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (protocol === "anthropic") h["anthropic-version"] = ANTHROPIC_VERSION;
  // OpenRouter asks for these to identify the app.
  if (/openrouter\.ai/i.test(baseUrl)) {
    h["HTTP-Referer"] = process.env.NEXT_PUBLIC_APP_URL ?? "https://ai-writing-saas-ecru.vercel.app";
    h["X-Title"] = "WriteWell";
  }
  return h;
}

/**
 * Verify a key against `{baseUrl}/v1/models` and return the provider's real
 * model list so the UI can populate the model dropdown.
 */
export async function testLlmConnection(opts: {
  baseUrl?: string;
  apiKey?: string;
  protocol?: LlmProtocol;
}): Promise<TestOutcome> {
  const key = opts.apiKey ?? (await getLLMApiKey());
  if (!key) return { ok: false, error: "no_key", note: "No API key is configured yet." };

  if (!opts.baseUrl && !opts.protocol) {
    const cfg = await getLlmConfig();
    opts = { baseUrl: cfg.baseUrl, protocol: cfg.protocol };
  }

  const base = trimBase(opts.baseUrl || FALLBACK_BASE);
  const protocol: LlmProtocol = opts.protocol ?? "openai";

  try {
    const res = await fetch(`${base}/v1/models`, {
      method: "GET",
      headers: { ...authHeaders(protocol, key), ...(protocol === "anthropic" ? { "anthropic-version": ANTHROPIC_VERSION } : {}) },
      signal: AbortSignal.timeout(15_000),
    });

    if (res.status === 401 || res.status === 403) return { ok: false, error: "auth_failed", note: `The API key was rejected (${res.status}).` };
    if (res.status === 429) return { ok: false, error: "rate_limited", note: "The provider is rate-limiting this key (429)." };
    if (res.status === 404) {
      // Some gateways don't expose /v1/models — the key may still be fine.
      return { ok: true, note: "Key accepted, but this endpoint does not list models. Enter the model ID manually." };
    }
    if (res.status >= 500) return { ok: false, error: "connectivity", note: `Provider returned HTTP ${res.status}. Try again shortly.` };
    if (!res.ok) return { ok: false, error: "unverified", note: `Unexpected response ${res.status} while verifying the key.` };

    const body = (await res.json().catch(() => null)) as { data?: { id: string }[] } | null;
    const ids = body?.data?.map((m) => m.id).filter(Boolean) ?? [];
    const models = ids
      .filter((id) => !/^~/.test(id) && !/:batch$/i.test(id))
      .filter((id) => !/(audio|realtime|embedding|tts|whisper|dall-e|image|moderation)/i.test(id))
      .slice(0, 200)
      .map((id) => ({ id, label: id }));

    return { ok: true, note: "Connection verified.", models: models.length ? models : undefined };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: "connectivity", note: `Could not reach ${base} (${msg}). Check the base URL and your network.` };
  }
}

export async function getActiveModel(): Promise<string | null> {
  return (await getLlmConfig()).model;
}

export async function llmChat(
  messages: ChatMessage[],
  opts: { model?: string; maxTokens?: number; temperature?: number; timeoutMs?: number },
): Promise<ChatResult> {
  const key = await getLLMApiKey();
  if (!key) throw notConfigured("LLM Integration");

  const cfg = await getLlmConfig();
  const model = opts.model ?? cfg.model ?? "";
  if (!model) throw new AppError("validation", "No model selected. Choose one in Settings → LLM Integration.", 422);

  const maxTokens = opts.maxTokens ?? 4096;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 90_000);

  const isAnthropic = cfg.protocol === "anthropic";
  const url = isAnthropic ? `${cfg.baseUrl}/v1/messages` : `${cfg.baseUrl}/v1/chat/completions`;

  // Anthropic has no system role — system text is hoisted into a top-level field.
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const conversational = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content }));

  const payload = isAnthropic
    ? { model, max_tokens: maxTokens, messages: conversational, ...(system ? { system } : {}) }
    : { model, max_completion_tokens: maxTokens, messages };

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { ...authHeaders(cfg.protocol, key), ...extraHeaders(cfg.protocol, cfg.baseUrl) },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (e) {
    const cause = e instanceof Error ? e.message : String(e);
    if (cause.includes("aborted")) throw new AppError("timeout", "The LLM request timed out. Try a smaller output or retry.", 504);
    throw connectivityIssue("LLM Integration", cause);
  } finally {
    clearTimeout(timer);
  }

  const ct = res.headers.get("content-type") ?? "";
  const body = ct.includes("application/json") ? await res.json().catch(() => null) : null;

  if (res.status === 401) throw invalidCredentials(`LLM Integration: ${body?.error?.message ?? "authentication failed"}`);
  if (res.status === 429) throw rateLimited("LLM Integration");
  if (res.status === 529) throw connectivityIssue("LLM Integration", "provider overloaded");
  if (res.status >= 500) throw connectivityIssue("LLM Integration", `HTTP ${res.status}`);
  if (!res.ok) throw new AppError("server", `LLM error: ${body?.error?.message ?? `HTTP ${res.status}`}`, res.status);

  if (isAnthropic) {
    const d = body as {
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
      model?: string;
      stop_reason?: string;
    };
    return {
      content: (d.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join(""),
      usage: { input_tokens: d.usage?.input_tokens ?? 0, output_tokens: d.usage?.output_tokens ?? 0 },
      model: d.model ?? model,
      stopReason: d.stop_reason,
    };
  }

  const d = body as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    model?: string;
  };
  return {
    content: d.choices?.[0]?.message?.content ?? "",
    usage: { input_tokens: d.usage?.prompt_tokens ?? 0, output_tokens: d.usage?.completion_tokens ?? 0 },
    model: d.model ?? model,
    stopReason: d.choices?.[0]?.finish_reason,
  };
}

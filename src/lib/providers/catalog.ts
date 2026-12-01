/**
 * LLM provider catalog — the single source of truth shared by the admin UI and
 * the server-side save/test handlers.
 *
 * `protocol` decides which adapter is used at runtime:
 *  - "openai"    → POST {baseUrl}/v1/chat/completions  (most providers)
 *  - "anthropic" → POST {baseUrl}/v1/messages          (Claude only)
 *
 * Adding a provider = adding an entry here. No other code changes needed.
 * Admin can also pick "custom" and type any OpenAI-compatible base URL.
 */

export type LlmProtocol = "openai" | "anthropic";

export interface ModelOption {
  id: string;
  label: string;
}

export interface ProviderPreset {
  id: string;
  label: string;
  protocol: LlmProtocol;
  /** Default API base. Empty for "custom" — the admin supplies it. */
  baseUrl: string;
  /** Suggested models. The live /v1/models list takes precedence once tested. */
  models: ModelOption[];
  /** Placeholder shown in the API key field. */
  keyHint: string;
  /** Where the admin gets a key. */
  consoleUrl?: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "openai",
    label: "OpenAI — ChatGPT",
    protocol: "openai",
    baseUrl: "https://api.openai.com",
    keyHint: "sk-…",
    consoleUrl: "https://platform.openai.com/api-keys",
    models: [
      { id: "gpt-6-luna", label: "GPT-6 Luna" },
      { id: "gpt-6-astra", label: "GPT-6 Astra" },
      { id: "gpt-6.1-sol", label: "GPT-6.1 Sol" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini" },
      { id: "o3-mini", label: "o3-mini" },
    ],
  },
  {
    id: "anthropic",
    label: "Anthropic — Claude",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com",
    keyHint: "sk-ant-…",
    consoleUrl: "https://console.anthropic.com/settings/keys",
    models: [
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
      { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    protocol: "openai",
    baseUrl: "https://openrouter.ai/api",
    keyHint: "sk-or-v1-…",
    consoleUrl: "https://openrouter.ai/keys",
    models: [
      { id: "openai/gpt-4o", label: "openai/gpt-4o" },
      { id: "anthropic/claude-sonnet-4", label: "anthropic/claude-sonnet-4" },
      { id: "google/gemini-2.0-flash", label: "google/gemini-2.0-flash" },
      { id: "meta-llama/llama-3.3-70b-instruct", label: "meta-llama/llama-3.3-70b-instruct" },
      { id: "deepseek/deepseek-chat", label: "deepseek/deepseek-chat" },
    ],
  },
  {
    id: "xai",
    label: "xAI — Grok",
    protocol: "openai",
    baseUrl: "https://api.x.ai",
    keyHint: "xai-…",
    consoleUrl: "https://console.x.ai",
    models: [
      { id: "grok-2", label: "Grok 2" },
      { id: "grok-beta", label: "Grok Beta" },
    ],
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com",
    keyHint: "sk-…",
    consoleUrl: "https://platform.deepseek.com/api_keys",
    models: [
      { id: "deepseek-chat", label: "DeepSeek Chat" },
      { id: "deepseek-reasoner", label: "DeepSeek Reasoner" },
    ],
  },
  {
    id: "groq",
    label: "Groq",
    protocol: "openai",
    baseUrl: "https://api.groq.com/openai",
    keyHint: "gsk_…",
    consoleUrl: "https://console.groq.com/keys",
    models: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B" },
      { id: "mixtral-8x7b-32768", label: "Mixtral 8x7B" },
    ],
  },
  {
    id: "mistral",
    label: "Mistral AI",
    protocol: "openai",
    baseUrl: "https://api.mistral.ai",
    keyHint: "…",
    consoleUrl: "https://console.mistral.ai/api-keys",
    models: [
      { id: "mistral-large-latest", label: "Mistral Large" },
      { id: "mistral-small-latest", label: "Mistral Small" },
    ],
  },
  {
    id: "together",
    label: "Together AI",
    protocol: "openai",
    baseUrl: "https://api.together.xyz",
    keyHint: "…",
    consoleUrl: "https://api.together.ai/settings/api-keys",
    models: [
      { id: "meta-llama/Llama-3.3-70B-Instruct-Turbo", label: "Llama 3.3 70B Turbo" },
      { id: "Qwen/Qwen2.5-72B-Instruct-Turbo", label: "Qwen 2.5 72B" },
    ],
  },
  {
    id: "custom",
    label: "Custom — any OpenAI-compatible endpoint",
    protocol: "openai",
    baseUrl: "",
    keyHint: "Your API key",
    models: [],
  },
];

export const DEFAULT_PRESET_ID = "openai";

export function getPreset(id: string | null | undefined): ProviderPreset {
  return PROVIDER_PRESETS.find((p) => p.id === id) ?? PROVIDER_PRESETS[0];
}

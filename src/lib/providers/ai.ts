/**
 * Active-AI dispatcher — the single entry point the tool services use.
 * Reads the `active_ai_provider` setting and routes to the matching adapter,
 * so admin can switch between OpenAI and Anthropic without code changes.
 */

import type { ChatMessage, ChatResult } from "./openai";
import { OPENAI_MODELS } from "./openai";
import { llmChat, getActiveModel as getLlmActiveModel } from "./llm";
import { getProviderSetting } from "./config-service";

export { ANTHROPIC_MODELS } from "./anthropic";
export { OPENAI_MODELS };
export type { ChatMessage, ChatResult };

export async function activeAiProviderSetting(): Promise<string> {
  try {
    return (await getProviderSetting<string>("active_ai_provider")) ?? "openai";
  } catch {
    return "openai";
  }
}

/**
 * Every provider now goes through the generic adapter — it switches on the
 * configured protocol (OpenAI-compatible vs Anthropic). The legacy "openai" /
 * "anthropic" provider values still resolve correctly because their settings
 * were written into the same `llm_config` slot by save_llm.
 */
export async function runChat(
  messages: ChatMessage[],
  opts: { model?: string; maxTokens?: number; temperature?: number; timeoutMs?: number },
): Promise<ChatResult> {
  return llmChat(messages, opts);
}

export async function getActiveChatModel(): Promise<string | null> {
  return getLlmActiveModel();
}

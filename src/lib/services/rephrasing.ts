/**
 * Rephraser service.
 */

import { runChat, getActiveChatModel } from "@/lib/providers/ai";
import type { ChatMessage } from "@/lib/providers/ai";
import { getLimits } from "@/lib/providers/config-service";
import { AppError } from "@/lib/errors";

export type RewriteMode = "standard" | "fluent" | "formal" | "simple" | "creative";

export interface RephraseRequest {
  text: string;
  mode?: RewriteMode;
  tone?: string;
  language?: string;
  audience?: string;
}

export interface RephraseResult {
  text: string;
  model: string;
  usage: { input_tokens: number; output_tokens: number };
  wordCount: number;
  charCount: number;
}

const MODE_INSTRUCTION: Record<RewriteMode, string> = {
  standard: "Produce a natural, balanced rewrite that preserves every name, number, key fact, and quotation.",
  fluent: "Produce a smooth, fluent rewrite with improved flow and clearer phrasing while preserving every name, number, key fact, and quotation.",
  formal: "Produce a formal, professional rewrite suitable for academic or business use while preserving every name, number, key fact, and quotation.",
  simple: "Produce a clear, simple rewrite using straightforward language while preserving every name, number, key fact, and quotation.",
  creative: "Produce a creative, distinctive rewrite with richer vocabulary and varied sentence structure while preserving every name, number, key fact, and quotation.",
};

function buildRephrasePrompt(req: RephraseRequest): string {
  const mode = req.mode ?? "standard";
  const parts: string[] = [
    `Rephrase the following text using the ${mode} writing mode.`,
    MODE_INSTRUCTION[mode],
    `Preserve meaning, names, numbers, key facts, and quotations. ${req.tone ? `Target tone: ${req.tone}.` : ""} ${
      req.audience ? `Audience: ${req.audience}.` : ""
    } ${req.language ? `Language: ${req.language}.` : ""}`,
    "Return only the rewritten text. Do not add explanations, meta-commentary, or quotation marks around the whole result.",
    "---",
    req.text,
  ];
  return parts.join("\n");
}

export async function runRephrase(req: RephraseRequest, onTokenUse?: (u: { input_tokens: number; output_tokens: number }) => void): Promise<RephraseResult> {
  const limits = await getLimits();
  const words = req.text.trim().split(/\s+/).filter(Boolean).length;
  if (words < 3) throw new AppError("validation", "Please enter at least 3 words to rephrase.", 422);
  if (words > (limits.max_input_words ?? 5000)) {
    throw new AppError("validation", `Text is too long (limit: ${limits.max_input_words ?? 5000} words).`, 422);
  }

  const model = await getActiveChatModel();
  const messages: ChatMessage[] = [{ role: "user", content: buildRephrasePrompt(req) }];
  const result = await runChat(messages, {
    model: model ?? undefined,
    maxTokens: 4096,
  });

  if (onTokenUse) onTokenUse(result.usage);
  return {
    text: result.content.trim(),
    model: result.model,
    usage: result.usage,
    wordCount: result.content.trim().split(/\s+/).filter(Boolean).length,
    charCount: result.content.trim().length,
  };
}

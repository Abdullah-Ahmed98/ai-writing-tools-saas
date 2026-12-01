/**
 * Content writer service — builds prompts and calls the active AI provider.
 */

import { runChat, getActiveChatModel } from "@/lib/providers/ai";
import type { ChatMessage } from "@/lib/providers/ai";
import { getLimits } from "@/lib/providers/config-service";
import { AppError } from "@/lib/errors";

export interface WriteRequest {
  topic: string;
  /** Chat turns. When present, sent as-is instead of building a one-shot prompt. */
  messages?: ChatMessage[];
  contentType: "blog_post" | "article" | "introduction" | "product_description" | "website_copy" | "social_post" | "email" | "general";
  audience?: string;
  tone?: string;
  lengthRange?: { min: number; max: number };
  keywords?: string[];
  language?: string;
  structure?: string;
}

export interface WriteResult {
  markdown: string;
  model: string;
  usage: { input_tokens: number; output_tokens: number };
  wordCount: number;
  charCount: number;
}

function buildWriterPrompt(req: WriteRequest): string {
  const parts: string[] = [];
  parts.push(`Write ${req.contentType.replace(/_/g, " ")} on the topic: "${req.topic}".`);
  if (req.audience) parts.push(`Target audience: ${req.audience}.`);
  if (req.tone) parts.push(`Tone: ${req.tone}.`);
  if (req.lengthRange) parts.push(`Length: between ${req.lengthRange.min} and ${req.lengthRange.max} words.`);
  if (req.keywords?.length) parts.push(`Incorporate these keywords naturally: ${req.keywords.join(", ")}.`);
  if (req.language) parts.push(`Language: ${req.language}.`);
  if (req.structure) parts.push(`Output structure: ${req.structure}.`);
  parts.push(
    "Return clean markdown with a clear title and section headings. Do not add meta-commentary. " +
      "Do not fabricate citations, statistics, or performance claims. Keep the content original and useful.",
  );
  return parts.join(" ");
}

const CHAT_SYSTEM =
  "You are WriteWell, an AI writing assistant. Respond directly to the user's request in clean markdown. " +
  "Be concise and useful. Do not add meta-commentary about being an AI. " +
  "Do not fabricate citations, statistics, or performance claims.";

export async function runWrite(req: WriteRequest, onTokenUse?: (u: { input_tokens: number; output_tokens: number }) => void): Promise<WriteResult> {
  const limits = await getLimits();
  const topicLength = req.topic.length;
  if (topicLength < 1) throw new AppError("validation", "Enter a message first.", 422);
  if (topicLength > (limits.max_input_words ?? 5000) * 6) {
    throw new AppError("validation", "Brief is too long.", 422);
  }

  const model = await getActiveChatModel();
  const history = req.messages?.length ? req.messages : [{ role: "user" as const, content: buildWriterPrompt(req) }];
  const messages: ChatMessage[] = [{ role: "system", content: CHAT_SYSTEM }, ...history];
  const result = await runChat(messages, {
    model: model ?? undefined,
    maxTokens: 4096,
  });

  if (onTokenUse) onTokenUse(result.usage);
  const wordCount = result.content.trim().split(/\s+/).filter(Boolean).length;
  return {
    markdown: result.content,
    model: result.model,
    usage: result.usage,
    wordCount,
    charCount: result.content.length,
  };
}

export { DEFAULT_ANTHROPIC_MODEL } from "@/lib/providers/anthropic";

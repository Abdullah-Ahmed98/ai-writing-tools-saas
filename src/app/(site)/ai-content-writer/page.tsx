import type { Metadata } from "next";
import { WriterChat } from "@/components/tools/writer-chat";
import { LandingBody } from "@/components/landing-body";

export const metadata: Metadata = {
  title: "AI Content Writer — WriteWell",
  description:
    "Chat with an AI writing assistant. Generate blog posts, articles, product copy, and emails in a clean chat interface that keeps the conversation's context.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/ai-content-writer" },
  openGraph: {
    title: "AI Content Writer — WriteWell",
    description: "A chat-based AI writer. Ask for anything, follow up, keep the context.",
    type: "website",
  },
};

export default function AiContentWriterPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-center font-display text-3xl text-[var(--color-text)]">AI Content Writer</h1>
      <WriterChat />
      <LandingBody
        title="How the content writer works"
        faq={[
          {
            q: "How is this different from a form?",
            a: "It works like ChatGPT or Claude. You describe what you want in the composer, and the assistant replies. Follow up in the same thread to refine, shorten, change the tone, or continue — the earlier messages stay in context.",
          },
          {
            q: "Will it fabricate facts or citations?",
            a: "The assistant is instructed not to invent citations, statistics, or performance claims. Always review and verify before publishing.",
          },
          {
            q: "Is there a daily limit?",
            a: "No. Signed-in accounts can use all three tools without a daily cap. Visitors who are not signed in can preview the interface but cannot send messages.",
          },
        ]}
        related={[
          { href: "/plagiarism-checker", label: "Check the result for originality" },
          { href: "/ai-rephraser", label: "Rephrase the result" },
        ]}
        privacyNote="Your messages are processed securely to generate a response. See our Privacy Policy."
      />
    </div>
  );
}

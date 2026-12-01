import type { Metadata } from "next";
import { Rephraser } from "@/components/workspace";
import { LandingBody } from "@/components/landing-body";

export const metadata: Metadata = {
  title: "AI Text Rephraser — WriteWell",
  description:
    "Rewrite text while preserving meaning. Adjust tone, fix grammar, and improve clarity and flow — without changing key facts.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/ai-rephraser" },
  openGraph: {
    title: "AI Text Rephraser — WriteWell",
    description: "Rephrase text to improve clarity, tone, and flow while preserving meaning.",
    type: "website",
  },
};

export default function AiRephraserPage() {
  return (
    <div className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-[var(--color-text)]">AI Text Rephraser</h1>
        <p className="mt-3 text-lg text-[var(--color-text-muted)]">
          Rewrite text to improve flow, clarity, and tone. Choose how strong the rewrite should be — the meaning and key facts stay intact.
        </p>
      </div>

      <div className="mx-auto mt-8 max-w-4xl">
        <Rephraser />
      </div>

      <LandingBody
        title="How the rephraser works"
        faq={[
          {
            q: "Does it preserve the original meaning?",
            a: "Yes. The rephraser is instructed to keep names, numbers, key facts, and quotations intact while adjusting wording, tone, and structure.",
          },
          {
            q: "Can it guarantee plagiarism removal?",
            a: "No. Rephrasing improves originality but does not guarantee any particular similarity score. Use the plagiarism checker to verify.",
          },
          {
            q: "Is there a daily limit?",
            a: "No. Signed-in accounts have no daily cap on any of the three tools.",
          },
        ]}
        related={[
          { href: "/plagiarism-checker", label: "Check the result for originality" },
          { href: "/ai-content-writer", label: "Generate new content" },
        ]}
        privacyNote="Your text is processed securely to produce the rewrite. See our Privacy Policy."
      />
    </div>
  );
}

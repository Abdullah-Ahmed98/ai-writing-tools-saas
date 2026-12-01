import type { Metadata } from "next";
import { PlagiarismChecker } from "@/components/workspace";
import { LandingBody } from "@/components/landing-body";

export const metadata: Metadata = {
  title: "Free Plagiarism Checker — WriteWell",
  description:
    "Check your text for originality with a genuine external plagiarism scan. Get similarity scores, matched sources, and a clear report.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/plagiarism-checker" },
  openGraph: {
    title: "Plagiarism Checker — WriteWell",
    description: "Run a genuine plagiarism scan and see similarity scores with matched sources.",
    type: "website",
  },
};

export default function PlagiarismCheckerPage() {
  return (
    <div className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-[var(--color-text)]">Plagiarism Checker</h1>
        <p className="mt-3 text-lg text-[var(--color-text-muted)]">
          Paste your text to run a genuine external scan. You&apos;ll get a similarity score, matched sources, and a report summary.
        </p>
      </div>

      <div className="mx-auto mt-8 max-w-4xl">
        <PlagiarismChecker />
      </div>

      <LandingBody
        title="Frequently asked questions"
        faq={[
          {
            q: "Is this a real scan?",
            a: "Yes. Your text is scanned against a large index of published sources by an external originality service, and the results you see come from that scan.",
          },
          {
            q: "What does the similarity score mean?",
            a: "It is a percentage of content that resembles indexed external sources. It is not a definitive finding of plagiarism — quotations, citations, and common phrasing can register as matches.",
          },
          {
            q: "Is my text shared with a third party?",
            a: "Yes, it is sent to the external plagiarism provider to perform the scan. See our Privacy Policy for details on how submitted text is handled.",
          },
        ]}
        related={[
          { href: "/ai-content-writer", label: "Write new content" },
          { href: "/ai-rephraser", label: "Rephrase flagged passages" },
        ]}
        privacyNote="Submitted text may be processed by an external plagiarism provider. See our Privacy Policy."
      />
    </div>
  );
}

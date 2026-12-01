import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About — WriteWell",
  description: "WriteWell is a compact AI writing platform with three focused tools: content writer, plagiarism checker, and rephraser.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/about" },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">About WriteWell</h1>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        WriteWell is a compact, focused writing platform. Instead of a sprawling dashboard of dozens of loosely-related tools, we offer
        three that actually cover the core writing workflow:
      </p>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-zinc-700 dark:text-zinc-300">
        <li><strong>AI Content Writer</strong> — draft structured content for any content type.</li>
        <li><strong>Plagiarism Checker</strong> — run a genuine external scan on your text.</li>
        <li><strong>AI Rephraser</strong> — rewrite text while preserving meaning and key facts.</li>
      </ol>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        We believe a good writing tool should be quick to use, honest about its limitations, and private about your data. Generated
        content is produced by AI and should always be reviewed before publication. Similarity scores are signals, not legal verdicts.
      </p>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        The platform supports light and dark themes, is fully responsive, and is designed to stay fast and compact as it grows.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
          Try the tools
        </Link>
        <Link href="/contact" className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100">
          Contact us
        </Link>
      </div>
    </div>
  );
}

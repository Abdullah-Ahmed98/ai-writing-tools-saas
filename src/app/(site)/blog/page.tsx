import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Blog — WriteWell",
  description: "Writing guides, originality, and practical workflows. (Drafts are marked until published.)",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/blog" },
};

// Lightweight index. Articles are intentionally minimal and marked as drafts.
// Never auto-publish unreviewed AI-written articles.
const articles = [
  {
    slug: "drafts-are-drafts",
    title: "Why we mark every post as a draft",
    status: "draft",
    date: "2026-10-20",
  },
];

export default function BlogPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-text)] dark:text-[var(--color-text)]">Blog</h1>
      <p className="mt-2 text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
        Practical writing guides and notes on originality. Articles are published only after human review.
      </p>

      <div className="mt-8 space-y-4">
        {articles.map((a) => (
          <Link
            key={a.slug}
            href={`/blog/${a.slug}`}
            className="block rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-shadow hover:shadow-sm dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]"
          >
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">{a.title}</h2>
              {a.status === "draft" && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  Draft
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{a.date}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

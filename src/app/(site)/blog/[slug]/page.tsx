import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Blog — WriteWell",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/blog" },
  robots: { index: false },
};

const articles: Record<string, { title: string; body: string; status: string }> = {
  "drafts-are-drafts": {
    title: "Why we mark every post as a draft",
    status: "draft",
    body: "We do not auto-publish AI-written articles. Every post is reviewed by a person before it goes live, and until then it is labeled a draft on the index page. This keeps the blog useful without flooding it with unvetted content.",
  },
};

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = articles[slug];
  if (!article) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="flex items-center gap-2">
        <Link href="/blog" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">← Back to blog</Link>
        {article.status === "draft" && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            Draft — not published
          </span>
        )}
      </div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{article.title}</h1>
      <p className="mt-4 text-zinc-700 dark:text-zinc-300">{article.body}</p>
    </div>
  );
}

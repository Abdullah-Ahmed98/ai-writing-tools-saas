import Link from "next/link";
import { ArrowRight, PenLine, ShieldCheck, RefreshCw, Sparkles, Check } from "lucide-react";
import { Star3D, Sparkle, Squiggle, PenNib, Ring, Blob } from "@/components/decor";

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="relative mx-auto max-w-6xl px-4 pt-14 pb-10 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">
              <Sparkles className="h-3.5 w-3.5" />
              Three tools, one workspace
            </span>

            <h1 className="mt-5 font-display text-[2.7rem] leading-[1.05] text-[var(--color-text)] sm:text-6xl">
              Write better.
              <br />
              Check originality.
              <br />
              <span className="relative inline-block">
                Refine your words.
                <Squiggle className="absolute -bottom-4 left-0 h-4 w-full text-lime-brand" />
              </span>
            </h1>

            <p className="mt-7 max-w-lg text-lg leading-relaxed text-[var(--color-text-muted)]">
              A writer, a plagiarism checker and a rephraser that share one calm workspace. No dashboards to
              learn, no credits to count — just the three things you actually do with a draft.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/ai-content-writer"
                className="group inline-flex items-center gap-2 rounded-full bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_30px_-16px_rgba(104,68,237,0.8)] transition-colors hover:bg-indigo-500"
              >
                Start writing
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/plagiarism-checker"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3 text-sm font-semibold text-[var(--color-text)] transition-colors hover:border-indigo-300 hover:text-indigo-600"
              >
                Check originality
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--color-text-muted)]">
              {["Free for signed-in users", "No daily cap", "Keeps your drafts"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-indigo-600" /> {t}
                </span>
              ))}
            </div>
          </div>

          {/* Arch visual with floating cards, echoing the reference layout */}
          <div className="relative mx-auto w-full max-w-md">
            <Ring className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 text-[#dbf1c3]" />
            <Star3D className="absolute -left-6 top-10 z-10 h-14 w-14 rotate-[-14deg] drop-shadow-sm" />
            <Sparkle className="absolute -right-2 bottom-24 z-10 h-9 w-9 text-indigo-500" />

            <div
              className="relative overflow-hidden border border-[var(--color-border)] bg-gradient-to-b from-[#efe9ff] to-[#fdfbf6] p-6 pt-10 shadow-[0_40px_70px_-50px_rgba(28,25,20,0.9)] dark:from-[#241a4d] dark:to-[#100f14]"
              style={{ borderRadius: "10rem 10rem 1.75rem 1.75rem" }}
            >
              <div className="fcard rise p-4">
                <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff6058]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                  <span className="ml-2 text-xs font-medium text-[var(--color-text-muted)]">writewell.ai</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div className="h-2.5 w-4/5 rounded-full bg-indigo-200/70" />
                  <div className="h-2.5 w-full rounded-full bg-[var(--color-surface-2)]" />
                  <div className="h-2.5 w-11/12 rounded-full bg-[var(--color-surface-2)]" />
                  <div className="h-2.5 w-2/3 rounded-full bg-[var(--color-surface-2)]" />
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--color-surface-2)] px-3 py-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    <span className="text-xs text-[var(--color-text-muted)]">Drafting your introduction…</span>
                  </div>
                </div>
              </div>

              <div className="fcard mt-4 flex items-center gap-3 p-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#dbf1c3]">
                  <ShieldCheck className="h-5 w-5 text-[#3f6b2d]" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">4.2% similarity</p>
                  <p className="text-xs text-[var(--color-text-muted)]">3 sources matched</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tools */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">What's inside</p>
          <h2 className="mt-2 font-display text-3xl text-[var(--color-text)] sm:text-4xl">Three tools, no clutter</h2>
          <p className="mt-3 text-[var(--color-text-muted)]">
            Each does one job well. Open the one you need — the rest stay out of the way.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          <ToolCard
            href="/ai-content-writer"
            icon={<PenLine className="h-5 w-5" />}
            title="AI Content Writer"
            desc="Chat with an assistant that holds the thread. Blog posts, product copy, emails — ask, then refine."
            accent="from-[#efe9ff] to-[#fdfbf6]"
            badge={<PenNib className="absolute -right-2 -top-3 h-12 w-12 rotate-12 text-indigo-600" />}
          />
          <ToolCard
            href="/plagiarism-checker"
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Plagiarism Checker"
            desc="Scan against published sources and get a similarity score with the matched pages listed."
            accent="from-[#eaf7dc] to-[#fdfbf6]"
            badge={<Star3D className="absolute -right-3 -top-4 h-14 w-14 rotate-6" />}
          />
          <ToolCard
            href="/ai-rephraser"
            icon={<RefreshCw className="h-5 w-5" />}
            title="AI Rephraser"
            desc="Rewrite for flow, clarity or tone — with every changed word highlighted so you can check it."
            accent="from-[#fdeee6] to-[#fdfbf6]"
            badge={<HeartBubble className="absolute -right-2 -top-3 h-12 w-12" />}
          />
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="fcard relative overflow-hidden px-6 py-10 sm:px-12">
          <Blob tone="lime" className="pointer-events-none absolute -left-24 -bottom-28 h-64 w-64 opacity-40" />
          <Blob tone="peach" className="pointer-events-none absolute -right-28 -top-24 h-64 w-64 opacity-40" />
          <div className="relative grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Why WriteWell</p>
              <h2 className="mt-2 font-display text-3xl text-[var(--color-text)]">Honest tools, plainly made</h2>
              <p className="mt-3 text-[var(--color-text-muted)]">
                Built for people who write every day and don't want a platform to manage around it.
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              <Benefit title="Private and transparent">
                Text sent to external providers is disclosed clearly. We never sell your content.
              </Benefit>
              <Benefit title="Honest results">
                A similarity score is a signal, not a verdict. Review generated content before publishing.
              </Benefit>
              <Benefit title="Fast and focused">
                No bloated dashboards. Pick a tool, do the work, move on.
              </Benefit>
              <Benefit title="Nothing wasted">
                Drafts persist between visits, so a reload never costs you a paragraph.
              </Benefit>
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Working process</p>
          <h2 className="mt-2 font-display text-3xl text-[var(--color-text)] sm:text-4xl">How it works</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          <Step n="01" title="Pick a tool" clipart={<PenLine className="h-5 w-5" />}>
            Choose writing, originality checking, or rephrasing. Your drafts are preserved if you switch.
          </Step>
          <Step n="02" title="Do the work" clipart={<Sparkles className="h-5 w-5" />}>
            Describe what you need and iterate. Nothing to configure up front, nothing to learn first.
          </Step>
          <Step n="03" title="Use the result" clipart={<Check className="h-5 w-5" />}>
            Copy, download, or review the output. Signed-in accounts keep a history.
          </Step>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-indigo-600 px-6 py-12 text-center sm:px-12">
          <Ring className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 text-white/10" />
          <Ring className="pointer-events-none absolute -right-20 -bottom-24 h-72 w-72 rotate-180 text-white/10" />
          <Star3D className="pointer-events-none absolute right-8 top-6 h-12 w-12 rotate-12 opacity-90" />
          <h2 className="relative font-display text-3xl text-white sm:text-4xl">Start with a sentence</h2>
          <p className="relative mx-auto mt-3 max-w-md text-indigo-100">
            Sign in and the tools are free and uncapped. Bring a draft — or the idea of one.
          </p>
          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/signup"
              className="rounded-full bg-lime-brand px-6 py-3 text-sm font-bold text-[#262b0a] transition-transform hover:-translate-y-0.5"
            >
              Create a free account
            </Link>
            <Link
              href="/ai-content-writer"
              className="rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Try the writer
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function ToolCard({
  href,
  icon,
  title,
  desc,
  accent,
  badge,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  accent: string;
  badge?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-[1.75rem] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[0_20px_40px_-32px_rgba(28,25,20,0.6)] transition-transform duration-200 hover:-translate-y-1"
    >
      {badge}
      <div className={`mb-5 inline-flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${accent} text-indigo-600 ring-1 ring-[var(--color-border)]`}>
        {icon}
      </div>
      <h3 className="font-display text-xl text-[var(--color-text)] group-hover:text-indigo-600">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">{desc}</p>
      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600">
        Open tool
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function Benefit({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="rounded-2xl bg-[var(--color-surface-2)]/70 p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white">
          <Check className="h-3.5 w-3.5" />
        </span>
        <p className="font-semibold text-[var(--color-text)]">{title}</p>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{children}</p>
    </li>
  );
}

function Step({ n, title, children, clipart }: { n: string; title: string; children: React.ReactNode; clipart: React.ReactNode }) {
  return (
    <div className="fcard relative p-6">
      <span className="absolute right-5 top-4 font-display text-4xl text-[var(--color-border)]">{n}</span>
      <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950">
        {clipart}
      </span>
      <h3 className="font-display text-lg text-[var(--color-text)]">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{children}</p>
    </div>
  );
}

function HeartBubble({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#ffd9c4" />
      <path
        d="M24 34s-9-5.4-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5.6-9 11-9 11z"
        fill="#e2623a"
      />
    </svg>
  );
}

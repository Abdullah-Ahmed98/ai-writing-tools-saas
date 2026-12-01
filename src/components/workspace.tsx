"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, ExternalLink, FileSearch, Lock, PenLine, RotateCw, Sparkles } from "lucide-react";
import { Button, Card, Counters, Notification, cn } from "@/components/ui";
import { useMe } from "@/lib/hooks";
import { HighlightedText, diffWords } from "@/components/tools/text-diff";

/**
 * Single-tool surfaces. Each page renders exactly one — the URL selects the
 * tool, so there are no tabs.
 */

type ToolId = "check" | "rephrase";

const DRAFT_KEY = "aiwriting-drafts-v2";

const DEFAULT_DRAFTS = {
  check: { text: "", mode: "standard", language: "English" },
  rephrase: { text: "", mode: "standard", language: "English" },
};

function loadDraft(key: ToolId) {
  if (typeof window === "undefined") return DEFAULT_DRAFTS[key];
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_DRAFTS[key], ...parsed[key] };
  } catch {
    return DEFAULT_DRAFTS[key];
  }
}

interface Draft {
  text: string;
  mode: string;
  language: string;
}

const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).filter(Boolean).length : 0);

function useToolState(tool: ToolId) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft(tool));
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [notification, setNotification] = useState<{ kind: "success" | "error" | "info"; msg: string } | null>(null);
  const me = useMe();

  const patch = (p: Partial<Draft>) =>
    setDraft((prev) => {
      const next = { ...prev, ...p };
      try {
        const raw = window.sessionStorage.getItem(DRAFT_KEY);
        window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...(raw ? JSON.parse(raw) : {}), [tool]: next }));
      } catch { /* quota */ }
      return next;
    });

  const notify = (n: { kind: "success" | "error" | "info"; msg: string }) => {
    setNotification(n);
    setTimeout(() => setNotification(null), 5000);
  };

  const requireAuth = () => {
    if (!me.user) { setAuthPromptOpen(true); return false; }
    return true;
  };

  const returnUrl = typeof window !== "undefined" ? window.location.pathname : `/${tool === "check" ? "plagiarism-checker" : "ai-rephraser"}`;

  const chrome = (
    <>
      {notification && <div className="mb-4"><Notification kind={notification.kind} message={notification.msg} onDismiss={() => setNotification(null)} /></div>}
      {authPromptOpen && !me.user && (
        <div className="mb-6 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/40">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900 dark:text-indigo-200">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>Sign in to run this tool</span>
            </div>
            <button onClick={() => setAuthPromptOpen(false)} className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-muted)] dark:hover:text-zinc-200">Dismiss</button>
          </div>
          <p className="mt-1 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text)]">Your draft is saved in this browser and will be waiting for you.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/login?returnTo=${encodeURIComponent(returnUrl)}`} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500">Sign in</Link>
            <Link href={`/signup?returnTo=${encodeURIComponent(returnUrl)}`} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-zinc-50 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)] dark:text-[var(--color-text)]">Create account</Link>
          </div>
        </div>
      )}
    </>
  );

  const guestNotice = !me.loading && !me.user && (
    <div className="mb-4">
      <Link href={`/login?returnTo=${encodeURIComponent(returnUrl)}`} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300">
        <Lock className="h-3.5 w-3.5" /> Sign in to run — free, no daily cap
      </Link>
    </div>
  );

  return { draft, patch, notify, requireAuth, returnUrl, chrome, guestNotice };
}

// ---------------- Plagiarism checker ----------------

interface ScanSource { url: string; title?: string; matchedWords?: number }

export function PlagiarismChecker() {
  const { draft, patch, notify, requireAuth, returnUrl, chrome, guestNotice } = useToolState("check");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "pending" | "processing" | "completed" | "failed">("idle");
  const [result, setResult] = useState<{ similarity?: number; sources?: ScanSource[]; summary?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const words = wordCount(draft.text);
  const busy = status === "pending" || status === "processing";

  const start = async () => {
    if (!requireAuth()) return;
    if (words < 50) { setError("Please enter at least 50 words for a meaningful scan."); return; }
    setError(null); setResult(null); setLoading(true); setStatus("pending");
    const idempotencyKey = `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const res = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: draft.text, idempotencyKey }) });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) { window.location.href = `/login?returnTo=${encodeURIComponent(returnUrl)}`; return; }
        throw new Error(data.message ?? "Failed to start scan.");
      }
      setStatus(data.status);
      const poll = async (attempts: number) => {
        try {
          const r = await fetch(`/api/scan?id=${data.scanId}`);
          const d = await r.json();
          if (!r.ok) throw new Error(d.message ?? "Failed to read scan status.");
          if (d.status === "completed") {
            const rep = (d.report ?? {}) as { sources?: ScanSource[]; summary?: string };
            setResult({ similarity: d.similarity ?? undefined, sources: rep.sources, summary: rep.summary });
            setStatus("completed");
            notify({ kind: "success", msg: "Scan complete." });
            return;
          }
          if (d.status === "failed") { setError(d.error ?? "Scan failed."); setStatus("failed"); return; }
          setStatus(d.status === "processing" ? "processing" : "pending");
          if (attempts < 90) pollRef.current = setTimeout(() => void poll(attempts + 1), 4000);
          else { setError("Still processing after several minutes. Check History later."); setStatus("processing"); }
        } catch (e) {
          setError(e instanceof Error ? e.message : "Lost connection while checking the scan.");
          setStatus("processing");
        }
      };
      void poll(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setStatus("failed");
    } finally { setLoading(false); }
  };

  useEffect(() => () => { if (pollRef.current) clearTimeout(pollRef.current); }, []);

  const similarity = result?.similarity;
  const tone = similarity === undefined ? "zinc" : similarity >= 50 ? "red" : similarity >= 20 ? "amber" : "emerald";

  return (
    <Card className="overflow-hidden">
      {chrome}
      <div className="border-b border-[var(--color-border)] px-5 py-3 dark:border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">Paste the text you want to check</h2>
        </div>
      </div>

      <div className="px-5 py-4">
        {guestNotice}
        <textarea
          value={draft.text}
          onChange={(e) => patch({ text: e.target.value })}
          placeholder="Paste at least 50 words here…"
          rows={10}
          maxLength={30000}
          className="w-full resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm leading-relaxed text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-indigo-400 focus:outline-none dark:border-[var(--color-border)] dark:bg-[var(--color-surface)] dark:text-[var(--color-text)]"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            <Counters words={words} chars={draft.text.length} />
            {words > 0 && words < 50 && <span className="text-amber-600 dark:text-amber-400">{50 - words} more words needed</span>}
          </div>
          <div className="flex items-center gap-2">
            {draft.text && (
              <button
                onClick={() => { patch({ text: "" }); setResult(null); setStatus("idle"); setError(null); }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-zinc-100 dark:hover:bg-[var(--color-surface-2)]"
              >
                Clear
              </button>
            )}
            <Button onClick={start} loading={loading || busy} disabled={words < 50}>
              {busy ? "Scanning…" : "Check plagiarism"}
            </Button>
          </div>
        </div>

        {error && <div className="mt-3"><Notification kind="error" message={error} /></div>}
      </div>

      {busy && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-2)] px-5 py-6 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]/50">
          <div className="flex items-center gap-3">
            <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-indigo-600 dark:border-[var(--color-border)] dark:border-t-indigo-400" />
            <div>
              <p className="text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Scanning your text…</p>
              <p className="text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">This usually takes a few minutes. You can leave this page open.</p>
            </div>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-[var(--color-surface-2)]">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-indigo-500" />
          </div>
        </div>
      )}

      {status === "completed" && result && (
        <div className="border-t border-[var(--color-border)] px-5 py-5 dark:border-[var(--color-border)]">
          <div className="grid gap-4 sm:grid-cols-[180px_1fr] sm:items-center">
            <div
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl px-4 py-5",
                tone === "red" && "bg-red-50 dark:bg-red-950/30",
                tone === "amber" && "bg-amber-50 dark:bg-amber-950/30",
                tone === "emerald" && "bg-emerald-50 dark:bg-emerald-950/30",
                tone === "zinc" && "bg-zinc-100 dark:bg-[var(--color-surface-2)]",
              )}
            >
              <span
                className={cn(
                  "text-4xl font-bold tabular-nums",
                  tone === "red" && "text-red-600 dark:text-red-400",
                  tone === "amber" && "text-amber-600 dark:text-amber-400",
                  tone === "emerald" && "text-emerald-600 dark:text-emerald-400",
                  tone === "zinc" && "text-[var(--color-text-muted)]",
                )}
              >
                {similarity !== undefined ? `${similarity.toFixed(1)}%` : "—"}
              </span>
              <span className="mt-1 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">similarity</span>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-[var(--color-text)] dark:text-[var(--color-text)]">
                {result.summary ?? "Scan complete."}
              </p>
              <div className="flex flex-wrap gap-3 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
                <span>{words} words checked</span>
                <span>·</span>
                <span>{result.sources?.length ?? 0} matching source{(result.sources?.length ?? 0) === 1 ? "" : "s"}</span>
              </div>
            </div>
          </div>

          {result.sources && result.sources.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">Matched sources</h3>
              <ul className="mt-2 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-[var(--color-border)] dark:divide-zinc-800 dark:border-[var(--color-border)]">
                {result.sources.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 bg-[var(--color-surface)] px-4 py-2.5 dark:bg-[var(--color-surface)]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-text-muted)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text-muted)]">
                      {i + 1}
                    </span>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <span className="truncate">{s.title || s.url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                    </a>
                    {s.matchedWords !== undefined && (
                      <span className="shrink-0 rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text-muted)]">
                        {s.matchedWords} words
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            A similarity score is not, by itself, a finding of plagiarism — quotes, citations, and common phrases can match.
            Your text was sent to an external provider; see our <Link href="/privacy" className="underline">Privacy Policy</Link>.
          </p>
        </div>
      )}
    </Card>
  );
}

// ---------------- Rephraser ----------------

const MODES = [
  { value: "standard", label: "Standard" },
  { value: "fluent", label: "Fluency" },
  { value: "formal", label: "Formal" },
  { value: "simple", label: "Simple" },
  { value: "creative", label: "Creative" },
];

const LANGUAGES = ["English", "Spanish", "French", "German", "Portuguese", "Chinese", "Japanese"].map((v) => ({ value: v, label: v }));

export function Rephraser() {
  const { draft, patch, notify, requireAuth, returnUrl, chrome, guestNotice } = useToolState("rephrase");
  const [result, setResult] = useState("");
  const [original, setOriginal] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(true);
  const [copied, setCopied] = useState(false);
  const words = wordCount(draft.text);
  const resultWords = wordCount(result);

  // Diff is computed once per result, not on every keystroke.
  const diff = useMemo(() => (result ? diffWords(original, result) : null), [original, result]);

  const submit = async () => {
    if (!requireAuth()) return;
    if (words < 3) { setError("Please enter at least 3 words."); return; }
    setError(null); setLoading(true);
    try {
      const res = await fetch("/api/rephrase", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft.text, mode: draft.mode || "standard", language: draft.language || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) { window.location.href = `/login?returnTo=${encodeURIComponent(returnUrl)}`; return; }
        throw new Error(data.message ?? "Rephrasing failed.");
      }
      setOriginal(draft.text);
      setResult(data.text);
      notify({ kind: "success", msg: "Text paraphrased." });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      setError(msg);
      notify({ kind: "error", msg });
    } finally { setLoading(false); }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { notify({ kind: "error", msg: "Could not copy." }); }
  };

  return (
    <div className="space-y-4">
      {/* Mode bar */}
      <div className="glow rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
        <div className="flex flex-wrap items-center gap-1">
          {MODES.map((m) => (
            <button
              key={m.value}
              onClick={() => patch({ mode: m.value })}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                draft.mode === m.value
                  ? "bg-indigo-600 text-white"
                  : "text-[var(--color-text-muted)] hover:bg-zinc-100 dark:text-[var(--color-text)] dark:hover:bg-[var(--color-surface-2)]",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <select
          value={draft.language}
          onChange={(e) => patch({ language: e.target.value })}
          aria-label="Language"
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm text-[var(--color-text)] focus:outline-none dark:border-[var(--color-border)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text)]"
        >
          {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </div>

      {chrome}
      {guestNotice}

      {/* Two panes */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Original */}
        <Card className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-2.5 dark:border-[var(--color-border)]">
            <span className="text-sm font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">Original text</span>
            <Counters words={words} chars={draft.text.length} />
          </div>
          <textarea
            value={draft.text}
            onChange={(e) => patch({ text: e.target.value })}
            placeholder="Paste or type the text you want to paraphrase…"
            maxLength={10000}
            className="min-h-[320px] flex-1 resize-none bg-transparent px-4 py-3 text-sm leading-relaxed text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none dark:text-[var(--color-text)]"
          />
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-4 py-2.5 dark:border-[var(--color-border)]">
            <span className="text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
              {words < 3 ? "Enter at least 3 words" : `${words.toLocaleString()} words`}
            </span>
            <Button onClick={submit} loading={loading} disabled={words < 3}>
              {result ? "Paraphrase again" : "Paraphrase"}
            </Button>
          </div>
        </Card>

        {/* Result */}
        <Card className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-2.5 dark:border-[var(--color-border)]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">Paraphrased text</span>
              {result && diff && (
                <button
                  onClick={() => setHighlight((h) => !h)}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors",
                    highlight ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300" : "text-[var(--color-text-muted)] hover:bg-zinc-100 dark:hover:bg-[var(--color-surface-2)]",
                  )}
                >
                  {highlight ? "Changes on" : "Changes off"}
                </button>
              )}
            </div>
            <Counters words={resultWords} chars={result.length} />
          </div>

          <div className="min-h-[320px] flex-1 overflow-y-auto px-4 py-3">
            {loading && !result ? (
              <div className="space-y-2.5" aria-hidden>
                {[100, 95, 88, 72, 40].map((w, i) => (
                  <div key={i} className="h-3.5 animate-pulse rounded bg-zinc-100 dark:bg-[var(--color-surface-2)]" style={{ width: `${w}%` }} />
                ))}
              </div>
            ) : result ? (
              <HighlightedText
                text={result}
                flags={highlight && diff ? diff.to : undefined}
                variant="added"
                className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-text)] dark:text-[var(--color-text)]"
              />
            ) : (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
                <PenLine className="h-6 w-6 text-zinc-300 dark:text-[var(--color-text-muted)]" />
                <p className="mt-2 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">Your paraphrased text will appear here.</p>
                <p className="mt-1 max-w-[16rem] text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">Changed words are highlighted so you can see exactly what the AI rewrote.</p>
              </div>
            )}
          </div>

          {result && (
            <div className="flex flex-wrap items-center gap-1 border-t border-[var(--color-border)] px-3 py-2 dark:border-[var(--color-border)]">
              <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:bg-zinc-100 dark:text-[var(--color-text)] dark:hover:bg-[var(--color-surface-2)]">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={() => { const b = new Blob([result], { type: "text/plain;charset=utf-8" }); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = `paraphrased-${Date.now()}.txt`; a.click(); URL.revokeObjectURL(u); }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:bg-zinc-100 dark:text-[var(--color-text)] dark:hover:bg-[var(--color-surface-2)]"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </button>
              <button onClick={submit} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:bg-zinc-100 dark:text-[var(--color-text)] dark:hover:bg-[var(--color-surface-2)]">
                <RotateCw className="h-3.5 w-3.5" /> Regenerate
              </button>
              <button
                onClick={() => { patch({ text: result }); setResult(""); setOriginal(""); notify({ kind: "success", msg: "Original replaced." }); }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-[var(--color-text)] dark:hover:bg-[var(--color-surface)]"
              >
                <PenLine className="h-3.5 w-3.5" /> Use this text
              </button>
            </div>
          )}
        </Card>
      </div>

      {error && <Notification kind="error" message={error} />}
      <p className="text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
        Meaning and key facts are preserved. Your text is processed securely only to produce the rewrite — see our <Link href="/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </div>
  );
}

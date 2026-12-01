"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUp, Copy, Square, Sparkles, Trash2 } from "lucide-react";
import { Notification, cn } from "@/components/ui";
import { ResultMarkdown } from "@/components/result-markdown";
import { useMe } from "@/lib/hooks";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

const STORE = "ww-chat-v1";

/**
 * Chat surface modelled on ChatGPT / Claude: transcript above, composer pinned
 * below. One `messages` array is the whole state — the server derives the
 * prompt from it, so there is no separate "advanced options" payload to keep
 * in sync.
 */
export function WriterChat() {
  const { user } = useMe();
  const returnUrl = typeof window !== "undefined" ? window.location.pathname : "/ai-content-writer";
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error" | "info"; msg: string } | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const notify = (n: { kind: "success" | "error" | "info"; msg: string }) => {
    setToast(n);
    setTimeout(() => setToast(null), 4000);
  };
  const bottom = useRef<HTMLDivElement | null>(null);
  const abort = useRef<AbortController | null>(null);

  // sessionStorage so a stray reload (or a sign-in round trip) keeps the thread.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORE);
      if (raw) setTurns(JSON.parse(raw) as ChatTurn[]);
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try { sessionStorage.setItem(STORE, JSON.stringify(turns.slice(-40))); } catch { /* quota */ }
  }, [turns, hydrated]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns, busy]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    if (!user) {
      setError("Sign in to send messages — it's free and there's no daily cap.");
      return;
    }

    const next: ChatTurn[] = [...turns, { role: "user", content: text }];
    setTurns(next);
    setInput("");
    setError(null);
    setBusy(true);

    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const res = await fetch("/api/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, topic: text }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) { window.location.href = `/login?returnTo=${encodeURIComponent(returnUrl)}`; return; }
        throw new Error(data.message ?? "Generation failed.");
      }
      setTurns([...next, { role: "assistant", content: data.markdown }]);
    } catch (e) {
      // Aborted by the user — keep the question, drop nothing.
      if (ctrl.signal.aborted) { setTurns(turns); setInput(text); return; }
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      setTurns(turns);
      setInput(text);
      setError(msg);
      notify({ kind: "error", msg });
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  const empty = turns.length === 0;

  return (
    <div className="flex h-[calc(100dvh-13rem)] min-h-[420px] flex-col">
      {/* Transcript */}
      <div className="flex-1 overflow-y-auto">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 dark:bg-[var(--color-surface-2)]">
              <Sparkles className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </span>
            <h2 className="mt-4 text-2xl font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">How can I help you write?</h2>
            <p className="mt-1.5 max-w-md text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
              Ask for a blog post, an email, a summary — anything. Follow up and the conversation keeps its context.
            </p>
            <div className="mt-6 grid w-full max-w-lg gap-2 sm:grid-cols-2">
              {[
                "Write a 600-word blog post on remote team productivity",
                "Draft a polite follow-up email after a job interview",
                "Summarise this in 5 bullet points: ",
                "Write product copy for a noise-cancelling headphone",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="rounded-xl border border-[var(--color-border)] px-3.5 py-2.5 text-left text-sm text-[var(--color-text-muted)] transition-colors hover:bg-zinc-50 dark:border-[var(--color-border)] dark:text-[var(--color-text)] dark:hover:bg-[var(--color-surface-2)]/60"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-6 px-1 py-6">
            {turns.map((t, i) =>
              t.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-[var(--color-surface-2)] px-4 py-2.5 text-sm text-[var(--color-text)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text)]">
                    {t.content}
                  </div>
                </div>
              ) : (
                <div key={i} className="group flex gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">W</span>
                  <div className="min-w-0 flex-1">
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <ResultMarkdown text={t.content} />
                    </div>
                    <button
                      onClick={async () => {
                        try { await navigator.clipboard.writeText(t.content); notify({ kind: "success", msg: "Copied." }); }
                        catch { notify({ kind: "error", msg: "Could not copy." }); }
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)] opacity-0 transition-opacity hover:text-[var(--color-text)] group-hover:opacity-100 dark:hover:text-zinc-200"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>
                </div>
              ),
            )}
            {busy && (
              <div className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">W</span>
                <div className="flex items-center gap-1.5 pt-2">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-400" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}
            {error && <Notification kind="error" message={error} onDismiss={() => setError(null)} />}
            {toast && <Notification kind={toast.kind} message={toast.msg} onDismiss={() => setToast(null)} />}
            <div ref={bottom} />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-[var(--color-border)] pt-3 dark:border-[var(--color-border)]">
        <div className="mx-auto w-full max-w-3xl">
          {!user && (
            <Link
              href={`/login?returnTo=${encodeURIComponent(returnUrl)}`}
              className="mb-2 flex items-center justify-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300"
            >
              Sign in to send messages
            </Link>
          )}
          <div className="glow relative rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm transition-shadow focus-within:border-zinc-400 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); }
              }}
              placeholder="Message WriteWell…"
              rows={1}
              className="max-h-48 w-full resize-none bg-transparent px-4 py-3.5 pr-24 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none dark:text-[var(--color-text)]"
              style={{ minHeight: "3.25rem" }}
            />
            <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1">
              {turns.length > 0 && !busy && (
                <button
                  onClick={() => { setTurns([]); setError(null); }}
                  aria-label="New chat"
                  className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text-muted)] dark:hover:bg-[var(--color-surface-2)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              {busy ? (
                <button
                  onClick={() => abort.current?.abort()}
                  aria-label="Stop"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-[var(--color-text)]"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
              ) : (
                <button
                  onClick={() => void send()}
                  disabled={!input.trim()}
                  aria-label="Send"
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                    input.trim() ? "bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-[var(--color-text)]" : "bg-zinc-200 text-[var(--color-text-muted)] dark:bg-[var(--color-surface-2)]",
                  )}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 pb-1 text-center text-[11px] text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            Enter to send · Shift+Enter for a new line. AI can make mistakes — verify facts.
          </p>
        </div>
      </div>
    </div>
  );
}

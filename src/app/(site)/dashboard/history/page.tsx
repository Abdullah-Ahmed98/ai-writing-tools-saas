"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMe } from "@/lib/hooks";
import { Button, Card, Notification, Counters } from "@/components/ui";
import { AlertCircle } from "lucide-react";

interface WriteRow { id: string; topic: string; created_at: string; result: string }
interface RephraseRow { id: string; input: string; created_at: string; result: string }
interface ScanRow { id: string; status: string; similarity: number | null; created_at: string; report: unknown }

export default function HistoryPage() {
  const { user, loading } = useMe();
  const [writes, setWrites] = useState<WriteRow[]>([]);
  const [rephrases, setRephrases] = useState<RephraseRow[]>([]);
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    fetch("/api/history")
      .then((r) => r.json())
      .then((d) => {
        setWrites(d.writes ?? []);
        setRephrases(d.rephrases ?? []);
        setScans(d.scans ?? []);
      })
      .catch(() => setError("Could not load history."));
  }, [user]);

  const deleteHistory = async () => {
    if (!confirm("Delete all your saved writing and scan history? This cannot be undone.")) return;
    const res = await fetch("/api/history", { method: "DELETE" });
    if (res.ok) {
      setWrites([]);
      setRephrases([]);
      setScans([]);
    } else {
      setError("Failed to delete history.");
    }
  };

  if (loading) return <div className="px-4 py-16 text-center text-[var(--color-text-muted)]">Loading…</div>;

  if (!user) {
    return (
      <div className="px-4 py-16">
        <Card className="mx-auto max-w-md p-8 text-center">
          <p className="text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text)]">Sign in to view your history.</p>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white">Sign in</Link>
        </Card>
      </div>
    );
  }

  const empty = writes.length + rephrases.length + scans.length === 0;

  return (
    <div className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-[var(--color-text)] dark:text-[var(--color-text)]">History</h1>
          {!empty && <Button variant="danger" onClick={deleteHistory}>Delete all history</Button>}
        </div>

        {error && <div className="mt-4"><Notification kind="error" message={error} /></div>}

        {empty ? (
          <div className="mt-8 rounded-xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
            <AlertCircle className="mx-auto h-8 w-8 text-zinc-400" />
            <p className="mt-3 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">No saved history yet. Results are saved automatically when you sign in.</p>
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            {writes.length > 0 && (
              <HistorySection title="Content writes">
                {writes.map((w) => (
                  <HistoryRow key={w.id} date={w.created_at} label={w.topic} detail={w.result} />
                ))}
              </HistorySection>
            )}
            {rephrases.length > 0 && (
              <HistorySection title="Rephrases">
                {rephrases.map((r) => (
                  <HistoryRow key={r.id} date={r.created_at} label="Rephrase" detail={r.result} original={r.input} />
                ))}
              </HistorySection>
            )}
            {scans.length > 0 && (
              <HistorySection title="Plagiarism scans">
                {scans.map((s) => (
                  <HistoryRow
                    key={s.id}
                    date={s.created_at}
                    label={`Scan · ${s.status}`}
                    detail={
                      s.similarity != null ? `${(100 - s.similarity).toFixed(1)}% original · ${s.status}` : s.status
                    }
                  />
                ))}
              </HistorySection>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function HistorySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-sm font-medium text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}

function HistoryRow({ date, label, detail, original }: { date: string; label: string; detail: string; original?: string }) {
  const words = detail.trim() ? detail.trim().split(/\s+/).filter(Boolean).length : 0;
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">{label}</p>
          <p className="text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{new Date(date).toLocaleString()}</p>
        </div>
        <div className="flex items-center gap-3">
          <Counters words={words} chars={detail.length} />
          <button onClick={() => setOpen((v) => !v)} className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            {open ? "Hide" : "View"}
          </button>
        </div>
      </div>
      {open && (
        <div className="mt-3 space-y-2 rounded-lg bg-[var(--color-surface-2)] p-3 text-sm dark:bg-zinc-800/60">
          {original && <p className="text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{original}</p>}
          <p className="whitespace-pre-wrap text-[var(--color-text)] dark:text-[var(--color-text)]">{detail}</p>
        </div>
      )}
    </div>
  );
}

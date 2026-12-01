"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";

interface Overview {
  openai: { config: { status: string; model: string | null } | null; credential: { maskedKey: string } | null };
  llm?: { config: { status: string; model: string | null } | null; credential: { maskedKey: string } | null; settings: { preset?: string; model?: string } | null };
  copyleaks: { config: { status: string } | null; credential: { maskedKey: string } | null };
  quetext?: { config: { status: string } | null; credential: { maskedKey: string } | null };
  plagiarismProvider?: string | null;
  activeAiProvider?: string;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/api")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.message ?? "Failed to load provider status.");
        setData(d);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load."));
  }, []);

  const activeProvider = data?.activeAiProvider ?? "openai";
  const llmStatus =
    activeProvider === "llm"
      ? data?.llm?.config?.status ?? "not_configured"
      : data?.openai.config?.status ?? "not_configured";
  const llmModel =
    activeProvider === "llm"
      ? data?.llm?.settings?.model ?? data?.llm?.config?.model ?? "Custom model"
      : data?.openai.config?.model ?? "Default model";
  const llmCred =
    activeProvider === "llm" ? data?.llm?.credential?.maskedKey : data?.openai.credential?.maskedKey;

  // Follow whichever plagiarism provider is actually active rather than naming one.
  const plagProvider = data?.plagiarismProvider ?? "quetext";
  const activePlagiarismCred =
    plagProvider === "quetext" ? data?.quetext?.credential : data?.copyleaks?.credential;
  const plagiarismStatus =
    (plagProvider === "quetext" ? data?.quetext?.config?.status : data?.copyleaks?.config?.status) ??
    "not_configured";

  const rows = [
    {
      name: "LLM Integration",
      detail: llmModel,
      status: llmStatus,
      cred: llmCred,
      powers: "Content Writer · Rephraser (active)",
    },
    {
      name: "Plagiarism Scanning",
      detail: plagiarismStatus === "connected" ? "External scans enabled" : "Not connected",
      status: plagiarismStatus,
      cred: activePlagiarismCred?.maskedKey,
      powers: "Plagiarism Checker",
    },
  ];

  return (
    <div className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Administration</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Provider connections power the three public tools. Changes take effect on the next request.
        </p>

        {err && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {err}
          </div>
        )}

        <div className="mt-6 space-y-3">
          {rows.map((r) => (
            <Card key={r.name} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">{r.name}</h2>
                  <Badge variant={r.status === "connected" ? "success" : "default"}>
                    {r.status === "connected" ? "Connected" : "Not configured"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {r.powers} · {r.detail}
                </p>
                {r.cred && (
                  <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                    Key <code className="font-mono">{r.cred}</code>
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>

        <Link
          href="/admin/settings/api"
          className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Manage API connections
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, Notification, Select, TextField } from "@/components/ui";

type Status =
  | "not_configured"
  | "testing"
  | "connected"
  | "connection_failed"
  | "unverifiable"
  | "disconnected"
  | "sandbox"
  | (string & {});

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { variant: "default" | "success" | "warning" | "danger"; label: string }> = {
    not_configured: { variant: "default", label: "Not configured" },
    testing: { variant: "warning", label: "Testing…" },
    connected: { variant: "success", label: "Connected" },
    connection_failed: { variant: "danger", label: "Connection failed" },
    unverifiable: { variant: "warning", label: "Unable to verify" },
    disconnected: { variant: "default", label: "Disconnected" },
    sandbox: { variant: "warning", label: "Sandbox / development" },
  };
  const entry = map[status] ?? { variant: "default" as const, label: status };
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}

interface ModelOption {
  id: string;
  label: string;
}

interface Preset {
  id: string;
  label: string;
  protocol: "openai" | "anthropic";
  baseUrl: string;
  models: ModelOption[];
  keyHint: string;
  consoleUrl?: string;
}

interface ProviderBlock {
  config: { status: Status; model: string | null; lastValidatedAt: string | null; lastValidationNote: string | null } | null;
  credential: { maskedKey: string; updatedAt: string } | null;
}

interface ApiData {
  presets: Preset[];
  llm: ProviderBlock & { settings: { preset?: string; baseUrl?: string | null; model?: string | null; models?: ModelOption[] } | null };
  copyleaks: ProviderBlock;
  quetext: ProviderBlock;
  plagiarismProvider: string | null;
  activeAiProvider: string;
}

interface TestState {
  ok: boolean;
  note?: string;
  error?: string;
  models?: ModelOption[];
}

export default function AdminApiPage() {
  const [data, setData] = useState<ApiData | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  // --- LLM form -------------------------------------------------------------
  const [presetId, setPresetId] = useState("openai");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [llmMode, setLlmMode] = useState<"production" | "sandbox">("production");
  const [llmBusy, setLlmBusy] = useState<"test" | "save" | null>(null);
  const [llmTest, setLlmTest] = useState<TestState | null>(null);

  // --- Quetext form ---------------------------------------------------------
  const [qKey, setQKey] = useState("");
  const [qBusy, setQBusy] = useState<"test" | "save" | null>(null);
  const [qTest, setQTest] = useState<TestState | null>(null);

  // --- Copyleaks form -------------------------------------------------------
  const [cEmail, setCEmail] = useState("");
  const [cKey, setCKey] = useState("");
  const [cMode, setCMode] = useState<"production" | "sandbox">("production");
  const [cBusy, setCBusy] = useState<"test" | "save" | null>(null);
  const [cTest, setCTest] = useState<TestState | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/api");
      const d = await res.json();
      if (!res.ok) throw new Error(d.message ?? "Failed to load provider status.");
      setData(d);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Failed to load.");
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Hydrate the LLM form once from the saved config.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (hydrated || !data) return;
    const s = data.llm?.settings;
    const p = data.presets.find((x) => x.id === s?.preset) ?? data.presets[0];
    if (p) {
      setPresetId(p.id);
      setBaseUrl(s?.baseUrl || p.baseUrl);
      setModel(s?.model || p.models[0]?.id || "");
    }
    setHydrated(true);
  }, [data, hydrated]);

  const call = async (action: string, payload: Record<string, unknown> = {}) => {
    const res = await fetch("/api/admin/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    return res.json();
  };

  const preset = useMemo(() => data?.presets.find((p) => p.id === presetId) ?? null, [data?.presets, presetId]);

  // Live test result > models saved with the connection > preset defaults.
  const modelOptions = useMemo<ModelOption[]>(() => {
    const saved = data?.llm?.settings?.preset === presetId ? (data.llm.settings.models ?? []) : [];
    const list = llmTest?.models?.length ? llmTest.models : saved.length ? saved : (preset?.models ?? []);
    if (!model || list.some((m) => m.id === model)) return list;
    return [{ id: model, label: model }, ...list];
  }, [llmTest?.models, data?.llm?.settings, presetId, preset?.models, model]);

  const llmCfg = data?.llm.config;
  const llmCred = data?.llm.credential;

  const pickPreset = (id: string) => {
    const p = data?.presets.find((x) => x.id === id);
    setPresetId(id);
    setBaseUrl(p?.baseUrl ?? "");
    setModel(p?.models[0]?.id ?? "");
    setLlmTest(null);
  };

  return (
    <div className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">API Connections</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Connect the providers this site uses. Keys are encrypted at rest (AES-256-GCM) and never returned in
          plaintext. Every change here takes effect immediately — no redeploy needed.
        </p>

        {loadErr && (
          <div className="mt-4">
            <Notification kind="error" message={loadErr} />
          </div>
        )}

        <div className="mt-8 space-y-6">
          {/* ---------------- LLM ---------------- */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">LLM Integration</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Powers the Content Writer and Rephraser. Pick a provider, paste its key, test, connect.
                </p>
              </div>
              {llmCfg && <StatusBadge status={llmCfg.status} />}
            </div>

            {llmCred && (
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Stored key: <code className="font-mono">{llmCred.maskedKey}</code> · updated{" "}
                {new Date(llmCred.updatedAt).toLocaleString()}
              </p>
            )}

            <div className="mt-4 space-y-3">
              <Select
                label="Provider"
                value={presetId}
                onChange={pickPreset}
                options={(data?.presets ?? []).map((p) => ({ value: p.id, label: p.label }))}
              />

              <TextField
                label="Base URL"
                value={baseUrl}
                onChange={setBaseUrl}
                placeholder="https://api.openai.com"
                hint={
                  preset?.id === "custom"
                    ? "Required — the root of any OpenAI-compatible API."
                    : "Prefilled for this provider. Change only for a proxy or regional endpoint."
                }
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {preset?.id === "custom" ? (
                  <TextField
                    label="Model"
                    value={model}
                    onChange={setModel}
                    placeholder="e.g. my-model-v1"
                    hint="The exact model ID your endpoint expects."
                  />
                ) : (
                  <div>
                    <Select
                      label="Model"
                      value={model}
                      onChange={setModel}
                      options={modelOptions.map((m) => ({ value: m.id, label: m.label }))}
                    />
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {llmTest?.models?.length
                        ? "Loaded live from this key."
                        : "Test the connection to load the exact list this key can use."}
                    </p>
                  </div>
                )}
                <Select
                  label="Mode"
                  value={llmMode}
                  onChange={(v) => setLlmMode(v as "production" | "sandbox")}
                  options={[
                    { value: "production", label: "Production" },
                    { value: "sandbox", label: "Sandbox / development" },
                  ]}
                />
              </div>

              <TextField
                label="API key"
                value={apiKey}
                onChange={setApiKey}
                type="password"
                placeholder={preset?.keyHint ?? "Your API key"}
                hint={
                  preset?.consoleUrl
                    ? `Get a key at ${preset.consoleUrl}`
                    : "Paste your API key."
                }
              />

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  loading={llmBusy === "test"}
                  disabled={Boolean(llmBusy)}
                  onClick={async () => {
                    setLlmBusy("test");
                    setLlmTest(null);
                    const d = await call("test_llm", { provider: presetId, baseUrl: baseUrl || undefined, apiKey: apiKey || undefined });
                    setLlmTest(d.result ?? d);
                    setLlmBusy(null);
                  }}
                >
                  Test connection
                </Button>
                <Button
                  loading={llmBusy === "save"}
                  disabled={Boolean(llmBusy)}
                  onClick={async () => {
                    setLlmBusy("save");
                    const d = await call("save_llm", {
                      provider: presetId,
                      baseUrl: baseUrl || undefined,
                      model: model || undefined,
                      mode: llmMode,
                      apiKey,
                    });
                    if (d.ok) {
                      setApiKey("");
                      setLlmTest({ ok: true, note: "Connected. This provider now powers the writing tools." });
                      await refresh();
                    } else {
                      setLlmTest({ ok: false, error: "save_failed", note: d.testResult?.note ?? "Verification failed — the existing key was kept." });
                    }
                    setLlmBusy(null);
                  }}
                >
                  Save &amp; connect
                </Button>
                {llmCred && (
                  <Button
                    variant="danger"
                    disabled={Boolean(llmBusy)}
                    onClick={async () => {
                      await call("disconnect_llm");
                      setApiKey("");
                      setLlmTest(null);
                      await refresh();
                    }}
                  >
                    Disconnect
                  </Button>
                )}
              </div>

              {llmTest && (
                <Notification
                  kind={llmTest.ok ? "success" : "error"}
                  message={llmTest.note ?? llmTest.error ?? (llmTest.ok ? "Connected." : "Failed.")}
                />
              )}

              {llmCfg?.lastValidatedAt && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Last validated: {new Date(llmCfg.lastValidatedAt).toLocaleString()}
                  {llmCfg.lastValidationNote ? ` — ${llmCfg.lastValidationNote}` : ""}
                </p>
              )}
            </div>
          </Card>

          {/* ---------------- Quetext ---------------- */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">Quetext</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Powers the Plagiarism Checker. Polling-based — no webhook or callback URL required. Billed at
                  $0.10 per 1,000 words from your Quetext wallet.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {data?.plagiarismProvider === "quetext" && <Badge variant="success">Active</Badge>}
                {data?.quetext.config && <StatusBadge status={data.quetext.config.status} />}
              </div>
            </div>

            {data?.quetext.credential && (
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Stored key: <code className="font-mono">{data.quetext.credential.maskedKey}</code> · updated{" "}
                {new Date(data.quetext.credential.updatedAt).toLocaleString()}
              </p>
            )}

            <div className="mt-4 space-y-3">
              <TextField
                label="API key"
                value={qKey}
                onChange={setQKey}
                type="password"
                placeholder="Quetext API key"
                hint="Account → API Keys at quetext.com."
              />

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  loading={qBusy === "test"}
                  disabled={Boolean(qBusy)}
                  onClick={async () => {
                    setQBusy("test");
                    setQTest(null);
                    const d = await call("test_quetext", { apiKey: qKey || undefined });
                    setQTest(d.result ?? d);
                    setQBusy(null);
                  }}
                >
                  Test connection
                </Button>
                <Button
                  loading={qBusy === "save"}
                  disabled={Boolean(qBusy)}
                  onClick={async () => {
                    setQBusy("save");
                    const d = await call("save_quetext", { apiKey: qKey });
                    if (d.ok) {
                      setQKey("");
                      setQTest({ ok: true, note: "Connected. Quetext now powers the Plagiarism Checker." });
                      await refresh();
                    } else {
                      setQTest({ ok: false, error: "save_failed", note: d.testResult?.note ?? "Verification failed — the existing key was kept." });
                    }
                    setQBusy(null);
                  }}
                >
                  Save &amp; connect
                </Button>
                {data?.quetext.credential && (
                  <Button
                    variant="danger"
                    disabled={Boolean(qBusy)}
                    onClick={async () => {
                      await call("disconnect_quetext");
                      setQKey("");
                      setQTest(null);
                      await refresh();
                    }}
                  >
                    Disconnect
                  </Button>
                )}
              </div>

              {qTest && (
                <Notification kind={qTest.ok ? "success" : "error"} message={qTest.note ?? qTest.error ?? (qTest.ok ? "Connected." : "Failed.")} />
              )}
            </div>
          </Card>

          {/* ---------------- Copyleaks ---------------- */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">Copyleaks</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Alternative plagiarism provider. Results arrive by webhook, so the deployment must have a public
                  HTTPS <code className="font-mono">NEXT_PUBLIC_APP_URL</code>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {data?.plagiarismProvider === "copyleaks" && <Badge variant="success">Active</Badge>}
                {data?.copyleaks.config && <StatusBadge status={data.copyleaks.config.status} />}
              </div>
            </div>

            {data?.copyleaks.credential && (
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Stored: <code className="font-mono">{data.copyleaks.credential.maskedKey}</code> · updated{" "}
                {new Date(data.copyleaks.credential.updatedAt).toLocaleString()}
              </p>
            )}

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField label="Account email" value={cEmail} onChange={setCEmail} type="email" placeholder="you@company.com" />
                <TextField label="API key" value={cKey} onChange={setCKey} type="password" placeholder="Your Copyleaks API key" />
              </div>
              <Select
                label="Mode"
                value={cMode}
                onChange={(v) => setCMode(v as "production" | "sandbox")}
                options={[
                  { value: "production", label: "Production" },
                  { value: "sandbox", label: "Sandbox / development" },
                ]}
              />

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  loading={cBusy === "test"}
                  disabled={Boolean(cBusy)}
                  onClick={async () => {
                    setCBusy("test");
                    setCTest(null);
                    const d = await call("test_copyleaks", { email: cEmail, apiKey: cKey });
                    setCTest(d.result ?? d);
                    setCBusy(null);
                  }}
                >
                  Test authentication
                </Button>
                <Button
                  loading={cBusy === "save"}
                  disabled={Boolean(cBusy)}
                  onClick={async () => {
                    setCBusy("save");
                    const d = await call("save_copyleaks", { email: cEmail, apiKey: cKey, mode: cMode });
                    if (d.ok) {
                      setCKey("");
                      setCTest({ ok: true, note: "Connected. Copyleaks now powers the Plagiarism Checker." });
                      await refresh();
                    } else {
                      setCTest({ ok: false, error: "save_failed", note: d.testResult?.note ?? "Authentication failed — the existing key was kept." });
                    }
                    setCBusy(null);
                  }}
                >
                  Save &amp; connect
                </Button>
                {data?.copyleaks.credential && (
                  <Button
                    variant="danger"
                    disabled={Boolean(cBusy)}
                    onClick={async () => {
                      await call("disconnect_copyleaks");
                      setCKey("");
                      setCTest(null);
                      await refresh();
                    }}
                  >
                    Disconnect
                  </Button>
                )}
              </div>

              {cTest && (
                <Notification kind={cTest.ok ? "success" : "error"} message={cTest.note ?? cTest.error ?? (cTest.ok ? "Authenticated." : "Authentication failed.")} />
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

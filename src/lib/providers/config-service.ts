/**
 * Central provider configuration service.
 *
 * Reads/writes the `app.provider_config` and `app.provider_settings` tables
 * and the encrypted `app.provider_credentials` table. The admin API-settings
 * center talks to this module — no source-code edits required to change the
 * active provider, model, or credentials.
 */

import { db } from "@/lib/db";
import { encryptSecret, decryptSecret, fingerprint, maskKey } from "@/lib/crypto";
import { AppError } from "@/lib/errors";
import type { TestResult } from "./types";

export type ProviderId = "anthropic" | "openai" | "llm" | "copyleaks" | "quetext";

export interface ProviderConfig {
  provider: string;
  enabled: boolean;
  active: boolean;
  status: "not_configured" | "testing" | "connected" | "connection_failed" | "unverifiable" | "disconnected" | "sandbox";
  model: string | null;
  mode: "production" | "sandbox" | "development" | null;
  lastValidatedAt: string | null;
  lastValidationNote: string | null;
}

export interface StoredCredential {
  provider: string;
  fingerprint: string;
  maskedKey: string;
  updatedAt: string;
}

// --- Read helpers (sync via Neon sync driver) ------------------------------

export async function getProviderConfig(provider: ProviderId): Promise<ProviderConfig | null> {
  const q = db();
  const res = await q<{
    provider: string;
    enabled: boolean;
    active: boolean;
    status: ProviderConfig["status"];
    model: string | null;
    mode: ProviderConfig["mode"];
    last_validated_at: string | null;
    last_validation_note: string | null;
  }>(`SELECT provider, enabled, active, status, model, mode, last_validated_at, last_validation_note FROM app.provider_config WHERE provider = $1`, [provider]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    provider: r.provider,
    enabled: r.enabled,
    active: r.active,
    status: r.status,
    model: r.model,
    mode: r.mode,
    lastValidatedAt: r.last_validated_at,
    lastValidationNote: r.last_validation_note,
  };
}

export async function getProviderSetting<T = unknown>(provider: string): Promise<T | null> {
  const q = db();
  const res = await q<{ value_json: T }>(`SELECT value_json FROM app.provider_settings WHERE setting = $1`, [provider]);
  return res.rows[0]?.value_json ?? null;
}

export async function getLimits(): Promise<Record<string, number>> {
  return (await getProviderSetting<Record<string, number>>("limits")) ?? {};
}

export async function activeAiProvider(): Promise<string> {
  return (await getProviderSetting<string>("active_ai_provider")) ?? "anthropic";
}

export async function hasStoredCredential(provider: ProviderId): Promise<boolean> {
  const q = db();
  const res = await q(`SELECT 1 FROM app.provider_credentials WHERE provider = $1`, [provider]);
  return res.rows.length > 0;
}

export async function getStoredCredentialInfo(provider: ProviderId): Promise<StoredCredential | null> {
  const q = db();
  const res = await q<{ key_fingerprint: string; updated_at: string; secret_payload: Buffer | string }>(
    `SELECT key_fingerprint, updated_at, secret_payload FROM app.provider_credentials WHERE provider = $1`,
    [provider],
  );
  const r = res.rows[0];
  if (!r) return null;
  let masked = "••••";
  try {
    // The column is bytea in some deployments and text in others. The payload
    // is a base64 *string*, so a Buffer must be read as UTF-8 — base64-encoding
    // it again would double-encode and break decryption.
    const payload = typeof r.secret_payload === "string" ? r.secret_payload : r.secret_payload.toString("utf8");
    const key = decryptSecret(payload);
    const parsed = JSON.parse(key);
    masked = maskKey(parsed.apiKey ?? parsed.email ?? key);
  } catch {
    masked = "••••";
  }
  return { provider, fingerprint: r.key_fingerprint, maskedKey: masked, updatedAt: r.updated_at };
}

/** Decrypt and parse the stored credential for the given provider. */
export async function getDecryptedCredential(provider: ProviderId): Promise<Record<string, string> | null> {
  const q = db();
  const res = await q<{ secret_payload: Buffer | string }>(`SELECT secret_payload FROM app.provider_credentials WHERE provider = $1`, [provider]);
  if (!res.rows.length) return null;
  const raw = res.rows[0].secret_payload;
  // Same bytea/text split as above: the stored value is a base64 string.
  const payload = typeof raw === "string" ? raw : raw.toString("utf8");
  try {
    const plain = decryptSecret(payload);
    return JSON.parse(plain);
  } catch {
    return null;
  }
}

// --- Write helpers (async) -------------------------------------------------

export async function saveCredential(provider: ProviderId, fields: Record<string, string | null>, updatedBy?: string): Promise<void> {
  const q = db();
  const payload = JSON.stringify(fields);
  const enc = encryptSecret(payload);
  const fp = fingerprint(enc);
  await q(
    `INSERT INTO app.provider_credentials (provider, secret_payload, key_fingerprint, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (provider) DO UPDATE SET secret_payload = EXCLUDED.secret_payload, key_fingerprint = EXCLUDED.key_fingerprint, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [provider, enc, fp, updatedBy ?? null],
  );
}

export async function deleteCredential(provider: ProviderId, updatedBy?: string): Promise<void> {
  const q = db();
  await q(`DELETE FROM app.provider_credentials WHERE provider = $1`, [provider]);
  await upsertProviderConfig(provider, { status: "disconnected", active: false }, updatedBy);
}

export async function upsertProviderConfig(
  provider: ProviderId,
  patch: Partial<ProviderConfig> & { model?: string | null; mode?: string | null },
  updatedBy?: string,
): Promise<void> {
  const q = db();
  await q(
    `INSERT INTO app.provider_config
      (provider, enabled, active, status, model, mode, last_validated_at, last_validation_note, updated_at)
     VALUES
      ($1, coalesce($2, false), coalesce($3, false), coalesce($4, 'not_configured'), $5, $6, coalesce($7, now()), $8, now())
     ON CONFLICT (provider) DO UPDATE SET
      enabled = coalesce($2, provider_config.enabled),
      active  = coalesce($3, provider_config.active),
      status  = coalesce($4, provider_config.status),
      model   = coalesce($5, provider_config.model),
      mode    = coalesce($6, provider_config.mode),
      last_validated_at = coalesce($7, provider_config.last_validated_at),
      last_validation_note = coalesce($8, provider_config.last_validation_note),
      updated_at = now()`,
    [
      provider,
      patch.enabled ?? null,
      patch.active ?? null,
      patch.status ?? null,
      "model" in patch ? patch.model ?? null : null,
      "mode" in patch ? patch.mode ?? null : null,
      "lastValidatedAt" in patch ? patch.lastValidatedAt ?? null : null,
      "lastValidationNote" in patch ? patch.lastValidationNote ?? null : null,
    ],
  );
  await audit("config_update", provider, { by: updatedBy });
}

export async function setProviderSetting(setting: string, value: unknown): Promise<void> {
  const q = db();
  await q(
    `INSERT INTO app.provider_settings (setting, value_json, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (setting) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = now()`,
    [setting, JSON.stringify(value)],
  );
}

export async function audit(action: string, target: string, detail: Record<string, unknown>): Promise<void> {
  const q = db();
  await q(`INSERT INTO app.audit_log (action, target, detail) VALUES ($1, $2, $3::jsonb)`, [action, target, JSON.stringify(detail)]);
}

// Sync DB access via the Neon sync driver
function syncDb() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { neonSync } = require("@neondatabase/serverless");
    const url = process.env.DATABASE_URL;
    if (!url) return null;
    return neonSync(url);
  } catch {
    return null;
  }
}

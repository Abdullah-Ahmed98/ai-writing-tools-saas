#!/usr/bin/env node
/**
 * Seed default provider settings if they don't exist yet.
 * Safe to run multiple times.
 */
const { neon } = require("@neondatabase/serverless");

function loadEnv() {
  const path = require("path");
  const fs = require("fs");
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      const clean = (val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))
        ? val.slice(1, -1)
        : val;
      if (!process.env[key]) process.env[key] = clean;
    }
  }
}
loadEnv();

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

async function main() {
  const q = neon(process.env.DATABASE_URL);
  const defaults = [
    { setting: "active_ai_provider", value: JSON.stringify("anthropic") },
    { setting: "anthropic", value: JSON.stringify({ model: "claude-sonnet-5-5", max_output_tokens: 4096 }) },
    { setting: "copyleaks", value: JSON.stringify({ model: null }) },
    { setting: "limits", value: JSON.stringify({
      guest_writes_per_day: 3,
      user_writes_per_day: 25,
      guest_scans_per_day: 1,
      user_scans_per_day: 10,
      guest_rephrases_per_day: 3,
      user_rephrases_per_day: 25,
      max_input_words: 5000,
      max_request_bytes: 200000,
    })},
  ];
  for (const d of defaults) {
    await q(
      `INSERT INTO app.provider_settings (setting, value_json, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (setting) DO NOTHING`,
      [d.setting, d.value],
    );
  }

  // Insert a default active config row for anthropic if not present
  await q(
    `INSERT INTO app.provider_config (provider, enabled, active, status, model, mode, updated_at)
     VALUES ('anthropic', false, false, 'not_configured', 'claude-sonnet-5-5', 'production', now())
     ON CONFLICT (provider) DO NOTHING`,
  );
  await q(
    `INSERT INTO app.provider_config (provider, enabled, active, status, mode, updated_at)
     VALUES ('copyleaks', false, false, 'not_configured', 'production', now())
     ON CONFLICT (provider) DO NOTHING`,
  );

  console.log("✓ Defaults seeded.");
}

main().catch(console.error);

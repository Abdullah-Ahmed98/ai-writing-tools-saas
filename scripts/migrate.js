#!/usr/bin/env node
/**
 * Apply db/schema.sql to the configured DATABASE_URL.
 * Idempotent — safe to run multiple times.
 * Run: node scripts/migrate.js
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
      const clean =
        (val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))
          ? val.slice(1, -1)
          : val;
      if (!process.env[key]) process.env[key] = clean;
    }
  }
}
loadEnv();

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

async function main() {
  const fs = require("fs");
  const path = require("path");
  const sqlPath = path.resolve(__dirname, "../db/schema.sql");
  const raw = fs.readFileSync(sqlPath, "utf8");

  // Strip line comments, then split into statements (schema has no semicolons inside literals).
  const stripped = raw
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n");
  const statements = stripped
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  const q = neon(process.env.DATABASE_URL);
  let applied = 0;
  for (const stmt of statements) {
    await q(stmt);
    applied += 1;
  }
  console.log(`✓ Migration complete — ${applied} statements applied.`);
}

main().catch((e) => {
  console.error("Migration failed:", e.message);
  process.exit(1);
});

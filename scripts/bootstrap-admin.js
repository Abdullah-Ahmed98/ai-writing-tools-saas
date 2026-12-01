#!/usr/bin/env node
/**
 * Secure admin bootstrap — run this once in development or on first deploy.
 * Prompts for email + password and creates the first admin user.
 * Then prints a secure setup note.
 *
 * Run: node scripts/bootstrap-admin.js
 */

const { neon } = require("@neondatabase/serverless");
const { scrypt, randomBytes } = require("crypto");
const { promisify } = require("util");
const scryptAsync = promisify(scrypt);

// Mirrors src/lib/auth/password.ts (scrypt:<salt_hex>:<hash_hex>).
// Inlined because Node cannot require TypeScript source directly.
async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, 32);
  return `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;
}

function loadEnv() {
  // Minimal env loader — reads .env if present, otherwise uses process.env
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
      // strip quotes
      const clean = (val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))
        ? val.slice(1, -1)
        : val;
      if (!process.env[key]) process.env[key] = clean;
    }
  }
}
loadEnv();

if (!process.env.DATABASE_URL) {
  console.error("ERROR: DATABASE_URL is not set.");
  console.error("Copy .env.example to .env and fill in your Postgres connection string, then run again.");
  process.exit(1);
}

if (process.env.SESSION_SECRET === "CHANGE_ME_64_HEX") {
  console.error("ERROR: SESSION_SECRET is not configured.");
  process.exit(1);
}

if (!process.env.ENCRYPTION_KEY || process.env.ENCRYPTION_KEY === "CHANGE_ME_64_HEX") {
  console.error("ERROR: ENCRYPTION_KEY is missing or still at default.");
  process.exit(1);
}

async function main() {
  const readline = require("readline").createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((res) => readline.question(q, res));

  console.log("WriteWell admin bootstrap");
  console.log("───────────────────────────");

  // Args mode: node scripts/bootstrap-admin.js <email> <password>  (for additional admins)
  const [argEmail, argPassword] = process.argv.slice(2);

  const email = argEmail ? argEmail.trim().toLowerCase() : (await ask("Admin email: ")).trim().toLowerCase();
  if (!email.includes("@")) {
    console.error("Invalid email.");
    process.exit(1);
  }
  const password = argPassword ?? (await ask("Admin password (min 8 chars): "));
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  const q = neon(process.env.DATABASE_URL);

  // Check if admin already exists (only blocks interactive mode's first-admin flow)
  const existing = await q(`SELECT id FROM app.users WHERE role = 'admin' LIMIT 1`);
  if (existing.length > 0 && !argEmail) {
    console.log("An admin account already exists. To create another, run:");
    console.log("  node scripts/bootstrap-admin.js <email> <password>");
    readline.close();
    return;
  }
  if (argEmail) {
    const dup = await q(`SELECT id FROM app.users WHERE email = $1`, [email]);
    if (dup.length > 0) {
      console.error("A user with that email already exists.");
      readline.close();
      process.exit(1);
    }
  }

  const hash = await hashPassword(password);
  const id = randomBytes(32).toString("hex");
  await q(`INSERT INTO app.users (id, email, password_hash, role) VALUES ($1,$2,$3,'admin')`, [id, email, hash]);
  console.log("");
  console.log("✓ Admin created:", email);
  console.log("  Id:", id);
  console.log("");
  console.log("Next steps:");
  console.log("- Start the dev server: npm run dev");
  console.log("- Visit http://localhost:3001/admin/settings/api to connect Claude and Copyleaks");
  console.log("- The dashboard will become available after signing in");
  readline.close();
}

main().catch((e) => {
  console.error("Bootstrap failed:", e.message);
  process.exit(1);
});

-- WriteWell initial schema — idempotent (safe to re-run).
-- Applied by scripts/migrate.js.

CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE IF NOT EXISTS app.users (
  id             TEXT PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT,
  full_name      TEXT,
  phone          TEXT,
  avatar_url     TEXT,
  role           TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  provider       TEXT NOT NULL DEFAULT 'email' CHECK (provider IN ('email', 'google')),
  provider_sub   TEXT,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending_verification')),
  email_verified TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS users_email_idx ON app.users(email);
CREATE INDEX IF NOT EXISTS users_provider_sub_idx ON app.users(provider, provider_sub);

CREATE TABLE IF NOT EXISTS app.email_verification_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ev_tokens_user_idx ON app.email_verification_tokens(user_id);

CREATE TABLE IF NOT EXISTS app.password_reset_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pr_tokens_user_idx ON app.password_reset_tokens(user_id);

CREATE TABLE IF NOT EXISTS app.sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON app.sessions(user_id);

CREATE TABLE IF NOT EXISTS app.rate_limits (
  key          TEXT PRIMARY KEY,
  count        INT NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  reset_at     TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS app.provider_credentials (
  provider        TEXT PRIMARY KEY,
  secret_payload  TEXT NOT NULL,
  key_fingerprint TEXT NOT NULL,
  updated_by      TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.provider_config (
  provider              TEXT PRIMARY KEY,
  enabled               BOOLEAN NOT NULL DEFAULT false,
  active                BOOLEAN NOT NULL DEFAULT false,
  status                TEXT NOT NULL DEFAULT 'not_configured',
  model                 TEXT,
  mode                  TEXT,
  last_validated_at     TIMESTAMPTZ,
  last_validation_note  TEXT,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.provider_settings (
  setting    TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.writing_jobs (
  id              TEXT PRIMARY KEY,
  user_id         TEXT REFERENCES app.users(id) ON DELETE CASCADE,
  prompt_text     TEXT NOT NULL,
  options         JSONB,
  result_markdown TEXT,
  model           TEXT,
  status          TEXT NOT NULL DEFAULT 'completed',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS writing_jobs_user_idx ON app.writing_jobs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app.rephrase_jobs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES app.users(id) ON DELETE CASCADE,
  input_text  TEXT NOT NULL,
  options     JSONB,
  output_text TEXT,
  model       TEXT,
  status      TEXT NOT NULL DEFAULT 'completed',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rephrase_jobs_user_idx ON app.rephrase_jobs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app.plagiarism_scans (
  id               TEXT PRIMARY KEY,
  user_id          TEXT REFERENCES app.users(id) ON DELETE CASCADE,
  idempotency_key  TEXT NOT NULL,
  provider         TEXT NOT NULL DEFAULT 'copyleaks',
  provider_mode    TEXT NOT NULL DEFAULT 'mock',
  status           TEXT NOT NULL DEFAULT 'pending',
  similarity       DOUBLE PRECISION,
  report_json      JSONB,
  error            TEXT,
  provider_scan_id TEXT,
  submitted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at     TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS scans_idem_idx
  ON app.plagiarism_scans ((COALESCE(user_id, '-guest-')), idempotency_key);
CREATE INDEX IF NOT EXISTS scans_user_idx ON app.plagiarism_scans(user_id, submitted_at DESC);

CREATE TABLE IF NOT EXISTS app.usage_events (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       TEXT,
  tool          TEXT NOT NULL,
  ref_id        TEXT,
  input_tokens  INT NOT NULL DEFAULT 0,
  output_tokens INT NOT NULL DEFAULT 0,
  meta          JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_events_user_idx ON app.usage_events(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app.daily_usage (
  user_id TEXT NOT NULL,
  day     DATE NOT NULL,
  tool    TEXT NOT NULL,
  count   INT NOT NULL DEFAULT 0,
  credits INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, tool)
);

CREATE TABLE IF NOT EXISTS app.audit_log (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action     TEXT NOT NULL,
  target     TEXT NOT NULL,
  detail     JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

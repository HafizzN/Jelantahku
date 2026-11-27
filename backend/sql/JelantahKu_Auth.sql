-- JelantahKu | Migrasi autentikasi (setelah JelantahKu_PostgreSQL.sql)
-- Kredensial dan sesi server. Kata sandi disimpan sebagai hash scrypt, sesi sebagai hash token.
BEGIN;
SET LOCAL search_path TO jelantahku, public;

CREATE TABLE credential (
  account_id uuid PRIMARY KEY REFERENCES account ON DELETE CASCADE,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_session (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES account ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX app_session_account ON app_session(account_id);
CREATE INDEX app_session_expiry ON app_session(expires_at);

COMMIT;

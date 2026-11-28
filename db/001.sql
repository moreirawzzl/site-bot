CREATE TABLE IF NOT EXISTS web_users (
 id uuid PRIMARY KEY, email text UNIQUE NOT NULL, username text UNIQUE NOT NULL, full_name text NOT NULL, password_hash text NOT NULL, verified_at timestamptz, quota integer NOT NULL DEFAULT 5 CHECK(quota>=0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS web_sessions (token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES web_users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS web_codes (user_id uuid PRIMARY KEY REFERENCES web_users(id) ON DELETE CASCADE, digest text NOT NULL, expires_at timestamptz NOT NULL, attempts integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS web_rate (key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS web_executions (user_id uuid NOT NULL REFERENCES web_users(id) ON DELETE CASCADE, request_id uuid NOT NULL, command text NOT NULL, status text NOT NULL, response text, created_at timestamptz DEFAULT now(), PRIMARY KEY(user_id,request_id));
ALTER TABLE web_users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE web_users ADD COLUMN IF NOT EXISTS google_sub text UNIQUE;
CREATE TABLE IF NOT EXISTS web_oauth(state_hash text PRIMARY KEY,verifier text NOT NULL,expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS web_reset(user_id uuid PRIMARY KEY REFERENCES web_users(id) ON DELETE CASCADE,digest text NOT NULL,expires_at timestamptz NOT NULL,attempts integer NOT NULL DEFAULT 0);

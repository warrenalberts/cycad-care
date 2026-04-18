-- User account statuses (registration gate, login allow-list).
-- Run: psql $DATABASE_URL -f schema/019_user_account_status.sql

CREATE TABLE IF NOT EXISTS app_db_main.user_account_status (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  allows_login BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_account_status_id_format CHECK (id ~ '^[a-z0-9][a-z0-9_-]{0,62}$'),
  CONSTRAINT user_account_status_label_len CHECK (char_length(label) >= 1 AND char_length(label) <= 120)
);

INSERT INTO app_db_main.user_account_status (id, label, allows_login, sort_order) VALUES
  ('enabled', 'Enabled (can sign in)', true, 10),
  ('pending', 'Pending approval (cannot sign in)', false, 20)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE app_db_main.users
  ADD COLUMN IF NOT EXISTS account_status_id TEXT REFERENCES app_db_main.user_account_status (id);

UPDATE app_db_main.users SET account_status_id = 'enabled' WHERE account_status_id IS NULL;

ALTER TABLE app_db_main.users
  ALTER COLUMN account_status_id SET DEFAULT 'enabled';

ALTER TABLE app_db_main.users
  ALTER COLUMN account_status_id SET NOT NULL;

ALTER TABLE app_db_main.system_config
  ADD COLUMN IF NOT EXISTS user_settings JSONB NOT NULL DEFAULT '{"defaultRegistrationStatusId": null}';

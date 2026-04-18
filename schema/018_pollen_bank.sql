-- Pollen bank: track pollen with optional link to user's plant as source.
-- Run: psql $DATABASE_URL -f schema/018_pollen_bank.sql

CREATE TABLE IF NOT EXISTS app_db_main.pollen_bank_entries (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  source_plant_id TEXT REFERENCES app_db_main.plants (id) ON DELETE SET NULL,
  collected_at DATE,
  storage_notes TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pollen_bank_user_id ON app_db_main.pollen_bank_entries (user_id);
CREATE INDEX IF NOT EXISTS idx_pollen_bank_source_plant_id ON app_db_main.pollen_bank_entries (source_plant_id);

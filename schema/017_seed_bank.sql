-- Seed bank: track seed inventory, age, price, species, optional soil mix link.
-- Run: psql $DATABASE_URL -f schema/017_seed_bank.sql

CREATE TABLE IF NOT EXISTS app_db_main.seed_bank_entries (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT '',
  date_obtained DATE,
  price_paid TEXT NOT NULL DEFAULT '',
  soil_mixture_id TEXT REFERENCES app_db_main.soil_mixtures (id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_seed_bank_user_id ON app_db_main.seed_bank_entries (user_id);
CREATE INDEX IF NOT EXISTS idx_seed_bank_soil_mixture_id ON app_db_main.seed_bank_entries (soil_mixture_id);

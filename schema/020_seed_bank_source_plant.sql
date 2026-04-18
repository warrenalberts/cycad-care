-- Link seed bank lots to a plant (same idea as pollen_bank source_plant_id).
-- App also runs ALTER via ensureSeedBankLineageColumns(); this file is for manual psql runs.

ALTER TABLE app_db_main.seed_bank_entries
  ADD COLUMN IF NOT EXISTS source_plant_id TEXT REFERENCES app_db_main.plants (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_seed_bank_source_plant_id ON app_db_main.seed_bank_entries (source_plant_id);

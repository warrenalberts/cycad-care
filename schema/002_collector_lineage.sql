-- Collector lineage / germplasm extensions
-- The app applies equivalent changes idempotently via lib/db-plants.ts, lib/db-seed-bank.ts,
-- lib/db-pollen-bank.ts, lib/db-breeding.ts, lib/db-dispositions.ts on first access.
-- Use this file only if you prefer a one-shot migration with psql.
--
-- Requires search_path including app_db_main (see lib/db.ts).

CREATE TABLE IF NOT EXISTS breeding_crosses (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  mother_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL,
  father_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL,
  pollen_bank_entry_id TEXT,
  crossed_at DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_breeding_crosses_user ON breeding_crosses (user_id);

CREATE TABLE IF NOT EXISTS germplasm_dispositions (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  disposition TEXT NOT NULL,
  occurred_at DATE,
  counterparty TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_germplasm_disp_user_item ON germplasm_dispositions (user_id, item_type, item_id);

ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS breeding_cross_id TEXT REFERENCES breeding_crosses (id) ON DELETE SET NULL;
ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS accession TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_seed_bank_user_accession ON seed_bank_entries (user_id, accession) WHERE accession IS NOT NULL AND accession <> '';

ALTER TABLE pollen_bank_entries ADD COLUMN IF NOT EXISTS accession TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_pollen_bank_user_accession ON pollen_bank_entries (user_id, accession) WHERE accession IS NOT NULL AND accession <> '';

ALTER TABLE plants ADD COLUMN IF NOT EXISTS accession TEXT;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS germinated_from_seed_bank_entry_id TEXT REFERENCES seed_bank_entries (id) ON DELETE SET NULL;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS vegetative_parent_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS vegetative_offshoot_type_id TEXT;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS vegetated_detached_at DATE;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS clonal_lineage_root_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_plants_user_accession ON plants (user_id, accession) WHERE accession IS NOT NULL AND accession <> '';

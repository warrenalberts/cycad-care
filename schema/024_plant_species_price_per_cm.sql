-- Admin-managed reference price per cm of plant height, per species, with dated history.
-- Run: node scripts/apply-sql-migration.js schema/024_plant_species_price_per_cm.sql

CREATE TABLE IF NOT EXISTS app_db_main.plant_species_price_per_cm (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  species_id TEXT NOT NULL,
  effective_from DATE NOT NULL,
  price_per_cm NUMERIC(18, 8) NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT,
  CONSTRAINT plant_species_price_per_cm_nonneg CHECK (price_per_cm >= 0)
);

CREATE INDEX IF NOT EXISTS idx_plant_species_price_species_eff
  ON app_db_main.plant_species_price_per_cm (species_id, effective_from DESC);

CREATE INDEX IF NOT EXISTS idx_plant_species_price_species_eff_created
  ON app_db_main.plant_species_price_per_cm (species_id, effective_from DESC, created_at DESC);

COMMENT ON TABLE app_db_main.plant_species_price_per_cm IS
  'Historical price-per-cm rates by species (admin). Multiple rows per calendar day allowed; active rate = latest effective_from <= as-of, then latest created_at.';

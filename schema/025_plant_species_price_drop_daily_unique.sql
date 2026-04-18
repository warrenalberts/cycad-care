-- Allow multiple price-per-cm rows per species on the same calendar day (full history in admin UI).
-- Active rate still resolves to the row with greatest effective_from <= as-of, then latest created_at.
-- Run: npm run db:migrate:species-price-history

ALTER TABLE app_db_main.plant_species_price_per_cm
  DROP CONSTRAINT IF EXISTS plant_species_price_per_cm_one_per_day;

CREATE INDEX IF NOT EXISTS idx_plant_species_price_species_eff_created
  ON app_db_main.plant_species_price_per_cm (species_id, effective_from DESC, created_at DESC);

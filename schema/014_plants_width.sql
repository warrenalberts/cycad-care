-- Plant width (e.g. spread/diameter) stored like height: "45 cm", "18 in"
-- Run: psql $DATABASE_URL -f schema/014_plants_width.sql

ALTER TABLE app_db_main.plants
  ADD COLUMN IF NOT EXISTS width TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN app_db_main.plants.width IS 'Optional width/spread (same format as height: e.g. 45 cm, 18 in)';

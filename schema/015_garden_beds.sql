-- Garden beds: per-user beds with optional soil mix and sun exposure.
-- Run: psql $DATABASE_URL -f schema/015_garden_beds.sql

CREATE TABLE IF NOT EXISTS app_db_main.garden_beds (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  soil_mixture_id TEXT REFERENCES app_db_main.soil_mixtures (id) ON DELETE SET NULL,
  sun_exposure TEXT NOT NULL DEFAULT '' CHECK (sun_exposure IN ('', 'full_sun', 'morning_sun', 'afternoon_sun', 'partial_shade', 'shade')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_garden_beds_user_id ON app_db_main.garden_beds (user_id);
CREATE INDEX IF NOT EXISTS idx_garden_beds_soil_mixture_id ON app_db_main.garden_beds (soil_mixture_id);

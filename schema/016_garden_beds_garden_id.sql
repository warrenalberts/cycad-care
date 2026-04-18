-- Add garden_id to garden_beds so beds are scoped per garden.
-- Run after 015: psql $DATABASE_URL -f schema/016_garden_beds_garden_id.sql

ALTER TABLE app_db_main.garden_beds
  ADD COLUMN IF NOT EXISTS garden_id TEXT REFERENCES app_db_main.gardens (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_garden_beds_garden_id ON app_db_main.garden_beds (garden_id);

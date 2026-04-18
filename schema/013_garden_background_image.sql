-- Garden background image (aerial map) for My Garden plot view
-- Run: psql $DATABASE_URL -f schema/013_garden_background_image.sql

ALTER TABLE app_db_main.gardens
  ADD COLUMN IF NOT EXISTS background_image_url TEXT;

COMMENT ON COLUMN app_db_main.gardens.background_image_url IS 'Optional aerial/overhead image URL (e.g. data URL) used as map background for plant plotting';

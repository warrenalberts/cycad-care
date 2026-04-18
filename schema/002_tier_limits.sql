-- Tier limits for subscription plans (admin-configurable)
-- Run: psql $DATABASE_URL -f schema/002_tier_limits.sql

ALTER TABLE app_db_main.site_config
  ADD COLUMN IF NOT EXISTS tier_limits JSONB NOT NULL DEFAULT '{"free":{"maxPlants":5,"maxImagesPerPlant":1},"monthly":{"maxPlants":-1,"maxImagesPerPlant":-1},"yearly":{"maxPlants":-1,"maxImagesPerPlant":-1}}';

UPDATE app_db_main.site_config
SET tier_limits = '{"free":{"maxPlants":5,"maxImagesPerPlant":1},"monthly":{"maxPlants":-1,"maxImagesPerPlant":-1},"yearly":{"maxPlants":-1,"maxImagesPerPlant":-1}}'
WHERE id = 1 AND tier_limits IS NULL;

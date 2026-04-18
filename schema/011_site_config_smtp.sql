-- Add SMTP configuration to site_config (admin-configured email sending).
-- Run: psql $DATABASE_URL -f schema/011_site_config_smtp.sql

ALTER TABLE app_db_main.site_config
  ADD COLUMN IF NOT EXISTS smtp JSONB NOT NULL DEFAULT '{"enabled":false,"useTls":true,"username":"","fromEmail":"","host":"","port":587}'::jsonb;

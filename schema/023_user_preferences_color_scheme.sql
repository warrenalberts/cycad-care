-- Per-user UI color scheme (see lib/color-schemes.ts).
ALTER TABLE app_db_main.user_preferences
  ADD COLUMN IF NOT EXISTS color_scheme TEXT NOT NULL DEFAULT 'default';

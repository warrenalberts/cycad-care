-- Soil mixtures: per-user custom mixes (name, optional description, ingredients list).
CREATE TABLE IF NOT EXISTS app_db_main.soil_mixtures (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  ingredients JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_soil_mixtures_user_id ON app_db_main.soil_mixtures (user_id);

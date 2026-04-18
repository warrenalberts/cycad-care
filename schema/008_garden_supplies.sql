-- Garden supplies: per-user inventory of fertilizers, fungicides, and other plant care products.
CREATE TABLE IF NOT EXISTS app_db_main.garden_supplies (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'other' CHECK (type IN ('fertilizer', 'fungicide', 'other')),
  description TEXT NOT NULL DEFAULT '',
  quantity TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_garden_supplies_user_id ON app_db_main.garden_supplies (user_id);

-- Plant Data Portal – initial PostgreSQL schema
-- Run this once against your database (e.g. psql $DATABASE_URL -f schema/001_initial.sql)
-- All tables live in schema app_db_main.

CREATE SCHEMA IF NOT EXISTS app_db_main;

-- Users (id is text to match existing app id generation)
CREATE TABLE IF NOT EXISTS app_db_main.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT DEFAULT '',
  garden_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON app_db_main.users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON app_db_main.users (role);

-- User profiles (1:1 with users)
CREATE TABLE IF NOT EXISTS app_db_main.user_profiles (
  user_id TEXT NOT NULL PRIMARY KEY REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  phone TEXT DEFAULT '',
  address JSONB NOT NULL DEFAULT '{}',
  billing JSONB NOT NULL DEFAULT '{}'
);

-- User preferences (1:1 with users)
CREATE TABLE IF NOT EXISTS app_db_main.user_preferences (
  user_id TEXT NOT NULL PRIMARY KEY REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  unit TEXT NOT NULL DEFAULT 'metric',
  currency TEXT NOT NULL DEFAULT 'USD',
  color_scheme TEXT NOT NULL DEFAULT 'default'
);

-- Site reference data (admin-managed)
CREATE TABLE IF NOT EXISTS app_db_main.plant_statuses (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_db_main.plant_categories (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_db_main.plant_sunlight (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_db_main.plant_offshoot_types (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL
);

-- Single-row site config
CREATE TABLE IF NOT EXISTS app_db_main.site_config (
  id SERIAL PRIMARY KEY,
  branding JSONB NOT NULL DEFAULT '{"appName":"GreenThumb","tagline":"Garden Portal"}',
  payment_gateway JSONB NOT NULL DEFAULT '{}'
);

INSERT INTO app_db_main.site_config (id, branding, payment_gateway) VALUES (
  1,
  '{"appName":"GreenThumb","tagline":"Garden Portal"}',
  '{"provider":"payfast","payfast":{"merchantId":"","merchantKey":"","passphrase":"","sandbox":true}}'
) ON CONFLICT (id) DO NOTHING;

-- Plant event types (for logging events)
CREATE TABLE IF NOT EXISTS app_db_main.plant_event_types (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL DEFAULT '',
  fields JSONB NOT NULL DEFAULT '[]'
);

-- Seed reference data (idempotent)
INSERT INTO app_db_main.plant_statuses (id, label) VALUES
  ('thriving', 'Thriving'),
  ('healthy', 'Healthy'),
  ('growing', 'Growing'),
  ('needs-attention', 'Needs Attention')
ON CONFLICT (id) DO NOTHING;

INSERT INTO app_db_main.plant_categories (id, label) VALUES
  ('Vegetable', 'Vegetable'),
  ('Herb', 'Herb'),
  ('Flower', 'Flower'),
  ('Fruit', 'Fruit'),
  ('Other', 'Other')
ON CONFLICT (id) DO NOTHING;

INSERT INTO app_db_main.plant_sunlight (id, label) VALUES
  ('Full Sun', 'Full Sun'),
  ('Partial Shade', 'Partial Shade'),
  ('Full Shade', 'Full Shade')
ON CONFLICT (id) DO NOTHING;

INSERT INTO app_db_main.plant_offshoot_types (id, label) VALUES
  ('offshoot', 'Off-shoot'),
  ('sucker', 'Sucker'),
  ('pup', 'Pup')
ON CONFLICT (id) DO NOTHING;

INSERT INTO app_db_main.plant_event_types (id, label, fields) VALUES
  ('cone', 'Cone', '["date","number"]'),
  ('new-flush', 'New flush', '["date","number"]'),
  ('sucker-spotted', 'Sucker spotted', '["date"]')
ON CONFLICT (id) DO NOTHING;

-- Gardens
CREATE TABLE IF NOT EXISTS app_db_main.gardens (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  width INT NOT NULL DEFAULT 1000,
  height INT NOT NULL DEFAULT 600,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gardens_user_id ON app_db_main.gardens (user_id);

-- Plants (garden_id nullable for legacy/unassigned); must exist before garden_plant_positions
CREATE TABLE IF NOT EXISTS app_db_main.plants (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  garden_id TEXT REFERENCES app_db_main.gardens (id) ON DELETE SET NULL,
  name TEXT NOT NULL DEFAULT '',
  species TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  date_planted DATE,
  last_watered DATE,
  watering_schedule TEXT NOT NULL DEFAULT '',
  sunlight TEXT NOT NULL DEFAULT '',
  height TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  source TEXT DEFAULT NULL,
  purchase_date DATE,
  purchase_price DECIMAL(12,2),
  market_value DECIMAL(12,2),
  for_sale BOOLEAN NOT NULL DEFAULT false,
  sale_visibility TEXT,
  offspring JSONB NOT NULL DEFAULT '[]',
  events JSONB NOT NULL DEFAULT '[]',
  documents JSONB NOT NULL DEFAULT '[]',
  growth_records JSONB NOT NULL DEFAULT '[]',
  flowering_records JSONB NOT NULL DEFAULT '[]',
  leaf_sprout_records JSONB NOT NULL DEFAULT '[]',
  history JSONB NOT NULL DEFAULT '[]',
  historic_photos JSONB NOT NULL DEFAULT '[]',
  notes_records JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plants_user_id ON app_db_main.plants (user_id);
CREATE INDEX IF NOT EXISTS idx_plants_garden_id ON app_db_main.plants (garden_id);
CREATE INDEX IF NOT EXISTS idx_plants_for_sale ON app_db_main.plants (for_sale) WHERE for_sale = true;

-- Garden layout positions (plant placement on garden map)
CREATE TABLE IF NOT EXISTS app_db_main.garden_plant_positions (
  garden_id TEXT NOT NULL REFERENCES app_db_main.gardens (id) ON DELETE CASCADE,
  plant_id TEXT NOT NULL REFERENCES app_db_main.plants (id) ON DELETE CASCADE,
  x INT NOT NULL DEFAULT 0,
  y INT NOT NULL DEFAULT 0,
  zone_label TEXT NOT NULL DEFAULT '1',
  PRIMARY KEY (garden_id, plant_id)
);

-- Tasks
CREATE TABLE IF NOT EXISTS app_db_main.tasks (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('independent', 'garden', 'plant')),
  garden_id TEXT REFERENCES app_db_main.gardens (id) ON DELETE SET NULL,
  plant_id TEXT REFERENCES app_db_main.plants (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  due_date DATE,
  recurrence TEXT NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'daily', 'weekly', 'monthly')),
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON app_db_main.tasks (user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_garden_id ON app_db_main.tasks (garden_id);

-- Friends (directed: user_id has friend_id)
CREATE TABLE IF NOT EXISTS app_db_main.friends (
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, friend_id),
  CHECK (user_id != friend_id)
);

CREATE INDEX IF NOT EXISTS idx_friends_friend_id ON app_db_main.friends (friend_id);

-- Audit log (user_id nullable for anonymous actions)
CREATE TABLE IF NOT EXISTS app_db_main.audit (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_user_id ON app_db_main.audit (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity_type ON app_db_main.audit (entity_type);
CREATE INDEX IF NOT EXISTS idx_audit_action ON app_db_main.audit (action);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON app_db_main.audit (created_at DESC);

-- Reporting (cached report payloads per user/garden)
CREATE TABLE IF NOT EXISTS app_db_main.reporting (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  garden_id TEXT,
  month TEXT NOT NULL,
  year INT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reporting_user_garden ON app_db_main.reporting (user_id, garden_id);

-- Garden stats (cached per garden)
CREATE TABLE IF NOT EXISTS app_db_main.garden_stats (
  garden_id TEXT NOT NULL PRIMARY KEY REFERENCES app_db_main.gardens (id) ON DELETE CASCADE,
  stats JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

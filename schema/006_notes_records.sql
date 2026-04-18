-- List of note entries: each has id, date, content. Replaces single notes for the detail UI.
ALTER TABLE app_db_main.plants
  ADD COLUMN IF NOT EXISTS notes_records JSONB NOT NULL DEFAULT '[]';

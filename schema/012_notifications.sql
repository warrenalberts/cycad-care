-- Notifications: admin broadcasts and reminder-view tracking
-- Run: psql $DATABASE_URL -f schema/012_notifications.sql

-- Admin-sent notifications (broadcasts) per user
CREATE TABLE IF NOT EXISTS app_db_main.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  created_by TEXT REFERENCES app_db_main.users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON app_db_main.notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read_at ON app_db_main.notifications (user_id, read_at);

-- Reminder viewed: so "due today" task reminders are not counted again after user clicks
CREATE TABLE IF NOT EXISTS app_db_main.reminder_views (
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES app_db_main.tasks (id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, task_id, due_date)
);

CREATE INDEX IF NOT EXISTS idx_reminder_views_user_id ON app_db_main.reminder_views (user_id);

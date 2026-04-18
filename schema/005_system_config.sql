-- System config: admin-editable texts and colors for the rest of the system.
-- Single row (id = 1). Data is read by admin UI only; the rest of the app can use it when wired.
-- Run: psql $DATABASE_URL -f schema/005_system_config.sql

CREATE TABLE IF NOT EXISTS app_db_main.system_config (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  texts JSONB NOT NULL DEFAULT '{}',
  colors JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO app_db_main.system_config (id, texts, colors)
VALUES (
  1,
  '{"appName":"GreenThumb","tagline":"Garden Portal","dashboardTitle":"Dashboard","gardenTitle":"Garden View","tasksTitle":"Tasks & Reminders","reportingTitle":"Reporting","marketplaceTitle":"Marketplace","friendsTitle":"Friends","loginTitle":"Sign in","sidebarFooter":""}'::jsonb,
  '{"primary":"hsl(142, 76%, 36%)","primaryForeground":"hsl(0, 0%, 100%)","background":"hsl(0, 0%, 100%)","foreground":"hsl(222, 47%, 11%)","muted":"hsl(210, 40%, 96%)","mutedForeground":"hsl(215, 16%, 47%)","accent":"hsl(210, 40%, 96%)","accentForeground":"hsl(222, 47%, 11%)","border":"hsl(214, 32%, 91%)","card":"hsl(0, 0%, 100%)","cardForeground":"hsl(222, 47%, 11%)","destructive":"hsl(0, 84%, 60%)"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

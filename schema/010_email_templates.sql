-- Configurable email templates (welcome, payment confirmation). Admin-editable.
CREATE TABLE IF NOT EXISTS app_db_main.email_templates (
  id TEXT NOT NULL PRIMARY KEY,
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO app_db_main.email_templates (id, subject, body) VALUES
  ('welcome', 'Welcome to Plant Data Portal', 'Hi {{name}},\n\nThanks for signing up with {{email}}. We''re glad to have you.\n\nHappy gardening!')
ON CONFLICT (id) DO NOTHING;

INSERT INTO app_db_main.email_templates (id, subject, body) VALUES
  ('payment_confirmation', 'Payment received', 'Hi {{name}},\n\nWe''ve received your payment.\n\nAmount: {{currency}} {{amount}}\nItem: {{item_name}}\nDate: {{date}}\n\nThank you.')
ON CONFLICT (id) DO NOTHING;

-- User payments: records from PayFast ITN (and other gateways) for admin and profile history.
CREATE TABLE IF NOT EXISTS app_db_main.user_payments (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_db_main.users (id) ON DELETE CASCADE,
  amount_gross DECIMAL(12, 2) NOT NULL,
  amount_net DECIMAL(12, 2),
  amount_fee DECIMAL(12, 2),
  currency TEXT NOT NULL DEFAULT 'ZAR',
  payfast_payment_id TEXT,
  m_payment_id TEXT,
  item_name TEXT,
  item_description TEXT,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('COMPLETE', 'CANCELLED', 'PENDING', 'FAILED')),
  token TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  raw_payload JSONB
);

CREATE INDEX IF NOT EXISTS idx_user_payments_user_id ON app_db_main.user_payments (user_id);
CREATE INDEX IF NOT EXISTS idx_user_payments_payfast_id ON app_db_main.user_payments (payfast_payment_id);
CREATE INDEX IF NOT EXISTS idx_user_payments_paid_at ON app_db_main.user_payments (paid_at);

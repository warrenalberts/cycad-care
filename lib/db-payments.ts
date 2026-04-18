import { query, queryOne } from "@/lib/db"

export interface UserPaymentRow {
  id: string
  user_id: string
  amount_gross: string
  amount_net: string | null
  amount_fee: string | null
  currency: string
  payfast_payment_id: string | null
  m_payment_id: string | null
  item_name: string | null
  item_description: string | null
  payment_status: string
  token: string | null
  paid_at: string | null
  created_at: string
  raw_payload: unknown
}

export interface UserPayment {
  id: string
  userId: string
  amountGross: number
  amountNet: number | null
  amountFee: number | null
  currency: string
  payfastPaymentId: string | null
  mPaymentId: string | null
  itemName: string | null
  itemDescription: string | null
  paymentStatus: string
  token: string | null
  paidAt: string | null
  createdAt: string
}

function rowToPayment(r: UserPaymentRow): UserPayment {
  return {
    id: r.id,
    userId: r.user_id,
    amountGross: parseFloat(r.amount_gross),
    amountNet: r.amount_net != null ? parseFloat(r.amount_net) : null,
    amountFee: r.amount_fee != null ? parseFloat(r.amount_fee) : null,
    currency: r.currency,
    payfastPaymentId: r.payfast_payment_id,
    mPaymentId: r.m_payment_id,
    itemName: r.item_name,
    itemDescription: r.item_description,
    paymentStatus: r.payment_status,
    token: r.token,
    paidAt: r.paid_at,
    createdAt: r.created_at,
  }
}

let tableEnsured: Promise<void> | null = null

async function ensureTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = query(`
      CREATE TABLE IF NOT EXISTS user_payments (
        id TEXT NOT NULL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        amount_gross DECIMAL(12, 2) NOT NULL,
        amount_net DECIMAL(12, 2),
        amount_fee DECIMAL(12, 2),
        currency TEXT NOT NULL DEFAULT 'ZAR',
        payfast_payment_id TEXT,
        m_payment_id TEXT,
        item_name TEXT,
        item_description TEXT,
        payment_status TEXT NOT NULL,
        token TEXT,
        paid_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        raw_payload JSONB
      )
    `).then(() => {})
  }
  await tableEnsured
}

/** User IDs that have at least one COMPLETE payment (for admin list). */
export async function getPaidUserIds(): Promise<Set<string>> {
  await ensureTable()
  const { rows } = await query<{ user_id: string }>(
    "SELECT DISTINCT user_id FROM user_payments WHERE payment_status = $1",
    ["COMPLETE"]
  )
  return new Set(rows.map((r) => r.user_id))
}

export async function getPaymentsByUserId(userId: string): Promise<UserPayment[]> {
  await ensureTable()
  const { rows } = await query<UserPaymentRow>(
    "SELECT id, user_id, amount_gross, amount_net, amount_fee, currency, payfast_payment_id, m_payment_id, item_name, item_description, payment_status, token, paid_at, created_at, raw_payload FROM user_payments WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  )
  return rows.map(rowToPayment)
}

export async function getPaymentByPayfastId(payfastPaymentId: string): Promise<UserPayment | null> {
  await ensureTable()
  const row = await queryOne<UserPaymentRow>(
    "SELECT id, user_id, amount_gross, amount_net, amount_fee, currency, payfast_payment_id, m_payment_id, item_name, item_description, payment_status, token, paid_at, created_at, raw_payload FROM user_payments WHERE payfast_payment_id = $1",
    [payfastPaymentId]
  )
  return row ? rowToPayment(row) : null
}

function nextId(): string {
  return `pay_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
}

export async function createPayment(data: {
  userId: string
  amountGross: number
  amountNet?: number | null
  amountFee?: number | null
  currency?: string
  payfastPaymentId?: string | null
  mPaymentId?: string | null
  itemName?: string | null
  itemDescription?: string | null
  paymentStatus: string
  token?: string | null
  paidAt?: string | null
  rawPayload?: unknown
}): Promise<UserPayment> {
  await ensureTable()
  const id = nextId()
  await query(
    `INSERT INTO user_payments (id, user_id, amount_gross, amount_net, amount_fee, currency, payfast_payment_id, m_payment_id, item_name, item_description, payment_status, token, paid_at, raw_payload)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [
      id,
      data.userId,
      data.amountGross,
      data.amountNet ?? null,
      data.amountFee ?? null,
      data.currency ?? "ZAR",
      data.payfastPaymentId ?? null,
      data.mPaymentId ?? null,
      data.itemName ?? null,
      data.itemDescription ?? null,
      data.paymentStatus,
      data.token ?? null,
      data.paidAt ?? null,
      data.rawPayload != null ? JSON.stringify(data.rawPayload) : null,
    ]
  )
  const row = await queryOne<UserPaymentRow>("SELECT * FROM user_payments WHERE id = $1", [id])
  if (!row) throw new Error("Failed to read back payment")
  return rowToPayment(row)
}

export async function upsertPaymentFromItn(data: {
  userId: string
  payfastPaymentId: string
  mPaymentId?: string | null
  amountGross: number
  amountNet?: number | null
  amountFee?: number | null
  itemName?: string | null
  itemDescription?: string | null
  paymentStatus: string
  token?: string | null
  rawPayload?: unknown
}): Promise<UserPayment> {
  await ensureTable()
  const existing = await getPaymentByPayfastId(data.payfastPaymentId)
  if (existing) {
    return existing
  }
  return createPayment({
    userId: data.userId,
    amountGross: data.amountGross,
    amountNet: data.amountNet,
    amountFee: data.amountFee,
    currency: "ZAR",
    payfastPaymentId: data.payfastPaymentId,
    mPaymentId: data.mPaymentId,
    itemName: data.itemName,
    itemDescription: data.itemDescription,
    paymentStatus: data.paymentStatus,
    token: data.token,
    paidAt: data.paymentStatus === "COMPLETE" ? new Date().toISOString() : null,
    rawPayload: data.rawPayload,
  })
}

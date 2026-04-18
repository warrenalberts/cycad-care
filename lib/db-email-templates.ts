import { query, queryOne } from "@/lib/db"

export type EmailTemplateId = "welcome" | "payment_confirmation"

export interface EmailTemplate {
  id: EmailTemplateId
  subject: string
  body: string
  updatedAt: string
}

let tableEnsured: Promise<void> | null = null

const DEFAULT_WELCOME = { id: "welcome" as const, subject: "Welcome to Plant Data Portal", body: "Hi {{name}},\n\nThanks for signing up with {{email}}. We're glad to have you.\n\nHappy gardening!" }
const DEFAULT_PAYMENT = { id: "payment_confirmation" as const, subject: "Payment received", body: "Hi {{name}},\n\nWe've received your payment.\n\nAmount: {{currency}} {{amount}}\nItem: {{item_name}}\nDate: {{date}}\n\nThank you." }

async function ensureTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = query(`
      CREATE TABLE IF NOT EXISTS email_templates (
        id TEXT NOT NULL PRIMARY KEY,
        subject TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)
      .then(() => query(`INSERT INTO email_templates (id, subject, body) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`, [DEFAULT_WELCOME.id, DEFAULT_WELCOME.subject, DEFAULT_WELCOME.body]))
      .then(() => query(`INSERT INTO email_templates (id, subject, body) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`, [DEFAULT_PAYMENT.id, DEFAULT_PAYMENT.subject, DEFAULT_PAYMENT.body]))
      .then(() => {})
  }
  await tableEnsured
}

export async function getEmailTemplate(id: EmailTemplateId): Promise<EmailTemplate | null> {
  await ensureTable()
  const row = await queryOne<{ id: string; subject: string; body: string; updated_at: string }>(
    "SELECT id, subject, body, updated_at FROM email_templates WHERE id = $1",
    [id]
  )
  if (!row) return null
  return { id: row.id as EmailTemplateId, subject: row.subject, body: row.body, updatedAt: row.updated_at }
}

export async function getAllEmailTemplates(): Promise<EmailTemplate[]> {
  await ensureTable()
  const { rows } = await query<{ id: string; subject: string; body: string; updated_at: string }>(
    "SELECT id, subject, body, updated_at FROM email_templates ORDER BY id"
  )
  return rows.map((r) => ({ id: r.id as EmailTemplateId, subject: r.subject, body: r.body, updatedAt: r.updated_at }))
}

export async function updateEmailTemplate(
  id: EmailTemplateId,
  data: { subject?: string; body?: string }
): Promise<EmailTemplate> {
  await ensureTable()
  const current = await getEmailTemplate(id)
  const subject = data.subject !== undefined ? data.subject : (current?.subject ?? "")
  const body = data.body !== undefined ? data.body : (current?.body ?? "")
  await query(
    `INSERT INTO email_templates (id, subject, body, updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (id) DO UPDATE SET subject = $2, body = $3, updated_at = now()`,
    [id, subject, body]
  )
  const updated = await getEmailTemplate(id)
  if (!updated) throw new Error("Failed to read back email template")
  return updated
}

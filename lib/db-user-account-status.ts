import { query, queryOne } from "@/lib/db"

export interface UserAccountStatusRow {
  id: string
  label: string
  allows_login: boolean
  sort_order: number
  created_at: string
}

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,62}$/

let ensured: Promise<void> | null = null

export function validateStatusId(id: string): string | null {
  const t = id.trim().toLowerCase()
  if (!t) return "ID is required."
  if (!ID_RE.test(t)) return "ID must start with a letter or digit and use lowercase letters, digits, hyphens, or underscores (max 63 chars)."
  return null
}

export function validateStatusLabel(label: string): string | null {
  const t = label.trim()
  if (!t) return "Label is required."
  if (t.length > 120) return "Label must be 120 characters or less."
  return null
}

async function ensureUserAccountStatusInfrastructure(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS user_account_status (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      allows_login BOOLEAN NOT NULL DEFAULT false,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)
  await query(`
    INSERT INTO user_account_status (id, label, allows_login, sort_order) VALUES
      ('enabled', 'Enabled (can sign in)', true, 10),
      ('pending', 'Pending approval (cannot sign in)', false, 20)
    ON CONFLICT (id) DO NOTHING
  `)
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status_id TEXT`)
  await query(`UPDATE users SET account_status_id = 'enabled' WHERE account_status_id IS NULL`)
  try {
    await query(
      `ALTER TABLE users ADD CONSTRAINT users_account_status_id_fkey FOREIGN KEY (account_status_id) REFERENCES user_account_status(id)`
    )
  } catch {
    /* constraint already present */
  }
  try {
    await query(`ALTER TABLE users ALTER COLUMN account_status_id SET DEFAULT 'enabled'`)
  } catch {
    /* ignore */
  }
  try {
    await query(`ALTER TABLE users ALTER COLUMN account_status_id SET NOT NULL`)
  } catch {
    /* ignore if already NOT NULL or edge cases */
  }
}

export function ensureUserAccountStatusTable(): Promise<void> {
  if (!ensured) ensured = ensureUserAccountStatusInfrastructure()
  return ensured
}

export async function listUserAccountStatuses(): Promise<UserAccountStatusRow[]> {
  await ensureUserAccountStatusTable()
  const { rows } = await query<UserAccountStatusRow>(
    `SELECT id, label, allows_login, sort_order, created_at::text AS created_at
     FROM user_account_status ORDER BY sort_order ASC, label ASC`
  )
  return rows
}

export async function getUserAccountStatusById(id: string): Promise<UserAccountStatusRow | null> {
  await ensureUserAccountStatusTable()
  return queryOne<UserAccountStatusRow>(
    `SELECT id, label, allows_login, sort_order, created_at::text AS created_at FROM user_account_status WHERE id = $1`,
    [id]
  )
}

export async function countUsersWithAccountStatus(statusId: string): Promise<number> {
  await ensureUserAccountStatusTable()
  const row = await queryOne<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM users WHERE account_status_id = $1`,
    [statusId]
  )
  return parseInt(row?.c ?? "0", 10)
}

/** If status row missing, treat as login allowed (avoid bricking during partial migrations). */
export async function accountStatusAllowsLogin(accountStatusId: string | null | undefined): Promise<boolean> {
  await ensureUserAccountStatusTable()
  const id = accountStatusId?.trim()
  if (!id) return true
  const row = await queryOne<{ allows_login: boolean }>(
    `SELECT allows_login FROM user_account_status WHERE id = $1`,
    [id]
  )
  if (!row) return true
  return row.allows_login
}

export async function createUserAccountStatus(input: {
  id: string
  label: string
  allows_login: boolean
  sort_order?: number
}): Promise<UserAccountStatusRow> {
  await ensureUserAccountStatusTable()
  const idErr = validateStatusId(input.id)
  if (idErr) throw new Error(idErr)
  const labelErr = validateStatusLabel(input.label)
  if (labelErr) throw new Error(labelErr)
  const id = input.id.trim().toLowerCase()
  const sort = typeof input.sort_order === "number" && Number.isFinite(input.sort_order) ? Math.floor(input.sort_order) : 0
  await query(
    `INSERT INTO user_account_status (id, label, allows_login, sort_order) VALUES ($1, $2, $3, $4)`,
    [id, input.label.trim(), !!input.allows_login, sort]
  )
  const row = await getUserAccountStatusById(id)
  if (!row) throw new Error("Failed to read created status")
  return row
}

export async function updateUserAccountStatus(
  id: string,
  updates: { label?: string; allows_login?: boolean; sort_order?: number }
): Promise<UserAccountStatusRow | null> {
  await ensureUserAccountStatusTable()
  const current = await getUserAccountStatusById(id)
  if (!current) return null
  const label =
    updates.label !== undefined ? updates.label.trim() : current.label
  const labelErr = validateStatusLabel(label)
  if (labelErr) throw new Error(labelErr)
  const allows =
    updates.allows_login !== undefined ? !!updates.allows_login : current.allows_login
  const sort =
    updates.sort_order !== undefined && Number.isFinite(updates.sort_order)
      ? Math.floor(updates.sort_order)
      : current.sort_order
  await query(`UPDATE user_account_status SET label = $1, allows_login = $2, sort_order = $3 WHERE id = $4`, [
    label,
    allows,
    sort,
    id,
  ])
  return getUserAccountStatusById(id)
}

/** Status assigned to new public registrations from system config (or pending → enabled fallback). */
export async function resolveRegistrationAccountStatusId(): Promise<string> {
  await ensureUserAccountStatusTable()
  const { getSystemConfig } = await import("@/lib/db-system-config")
  const config = await getSystemConfig()
  const preferred = config.userSettings.defaultRegistrationStatusId?.trim()
  if (preferred) {
    const row = await getUserAccountStatusById(preferred)
    if (row) return row.id
  }
  const pending = await getUserAccountStatusById("pending")
  if (pending) return pending.id
  const enabled = await getUserAccountStatusById("enabled")
  if (enabled) return enabled.id
  const list = await listUserAccountStatuses()
  if (list[0]) return list[0].id
  throw new Error("No user account statuses defined")
}

export async function deleteUserAccountStatus(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureUserAccountStatusTable()
  const n = await countUsersWithAccountStatus(id)
  if (n > 0) {
    return { ok: false, error: `${n} user(s) still have this status. Reassign them before deleting.` }
  }
  const { rowCount } = await query(`DELETE FROM user_account_status WHERE id = $1`, [id])
  return { ok: (rowCount ?? 0) > 0 }
}

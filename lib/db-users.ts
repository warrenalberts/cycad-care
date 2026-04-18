import { query, queryOne } from "@/lib/db"
import { ensureUserAccountStatusTable } from "@/lib/db-user-account-status"
import type { Address } from "@/lib/db-profiles"

export interface UserRow {
  id: string
  email: string
  password_hash: string
  name: string
  avatar: string
  garden_name: string
  role: string
  account_status_id?: string
  created_at?: string
}

export interface UserSafe {
  id: string
  email: string
  name: string
  avatar: string
  gardenName: string
  role: string
  accountStatusId?: string
  accountStatusLabel?: string
}

function rowToSafe(r: UserRow & { account_status_label?: string | null }): UserSafe {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    avatar: r.avatar ?? "",
    gardenName: r.garden_name ?? "",
    role: r.role ?? "user",
    accountStatusId: r.account_status_id ?? undefined,
    accountStatusLabel: r.account_status_label ?? undefined,
  }
}

export async function getUserById(id: string): Promise<UserRow | null> {
  await ensureUserAccountStatusTable().catch(() => {})
  const row = await queryOne<UserRow>(
    "SELECT id, email, password_hash, name, avatar, garden_name, role, account_status_id, created_at FROM users WHERE id = $1",
    [id]
  )
  return row ?? null
}

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  await ensureUserAccountStatusTable().catch(() => {})
  const row = await queryOne<UserRow>(
    "SELECT id, email, password_hash, name, avatar, garden_name, role, account_status_id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))",
    [email]
  )
  return row ?? null
}

export async function ensureAdmin(userId: string): Promise<UserRow | null> {
  const user = await getUserById(userId)
  return user?.role === "admin" ? user : null
}

export async function getAllUsers(): Promise<UserSafe[]> {
  await ensureUserAccountStatusTable().catch(() => {})
  const { rows } = await query<UserRow & { account_status_label?: string | null }>(
    `SELECT u.id, u.email, u.name, u.avatar, u.garden_name, u.role, u.account_status_id, s.label AS account_status_label
     FROM users u
     LEFT JOIN user_account_status s ON s.id = u.account_status_id
     ORDER BY u.id`
  )
  return rows.map(rowToSafe)
}

/** Generate next numeric-style id from existing users (for backward compatibility). */
export async function nextUserId(): Promise<string> {
  const { rows } = await query<{ id: string }>(
    "SELECT id FROM users WHERE id ~ '^[0-9]+$' ORDER BY id::int DESC LIMIT 1"
  )
  const max = rows[0] ? parseInt(rows[0].id, 10) : 0
  return String(Number.isNaN(max) ? 1 : max + 1)
}

const defaultProfile = {
  phone: "",
  address: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" },
  billing: {
    plan: "free",
    sameAsAddress: true,
    billingAddress: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" },
    cardLast4: "",
    cardBrand: "",
    billingEmail: "",
  },
}

export async function createUser(params: {
  id: string
  email: string
  password_hash: string
  name: string
  avatar: string
  garden_name: string
  role: string
  /** Defaults to enabled when omitted (e.g. admin-created users). */
  account_status_id?: string
  /** Optional profile captured at registration (merged into defaults). */
  initialProfile?: { phone?: string; address?: Partial<Address> }
  /** Optional display preferences; defaults metric / USD. */
  initialPreferences?: { unit?: string; currency?: string }
}): Promise<UserRow> {
  await ensureUserAccountStatusTable().catch(() => {})
  const accountStatus = (params.account_status_id ?? "enabled").trim()
  await query(
    `INSERT INTO users (id, email, password_hash, name, avatar, garden_name, role, account_status_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      params.id,
      params.email.trim().toLowerCase(),
      params.password_hash,
      params.name.trim(),
      params.avatar || "",
      params.garden_name.trim(),
      params.role === "admin" ? "admin" : "user",
      accountStatus,
    ]
  )
  const unit =
    params.initialPreferences?.unit === "imperial" || params.initialPreferences?.unit === "metric"
      ? params.initialPreferences.unit
      : "metric"
  const { getSystemConfig } = await import("@/lib/db-system-config")
  const { isCurrencyAllowedForSite, normalizeCurrencyCode, pickDefaultCurrency } = await import("@/lib/currency")
  const cfg = await getSystemConfig()
  const avail = cfg.userSettings.availableCurrencies
  const prefCur = params.initialPreferences?.currency
  let currency: string
  if (typeof prefCur === "string" && prefCur.trim()) {
    const c = normalizeCurrencyCode(prefCur)
    currency = isCurrencyAllowedForSite(c, avail) ? c : pickDefaultCurrency(cfg.userSettings.defaultCurrency, avail)
  } else {
    currency = pickDefaultCurrency(cfg.userSettings.defaultCurrency, avail)
  }
  await query(`INSERT INTO user_preferences (user_id, unit, currency, color_scheme) VALUES ($1, $2, $3, 'default')`, [
    params.id,
    unit,
    currency,
  ])
  const address: Address = {
    ...defaultProfile.address,
    ...(params.initialProfile?.address ?? {}),
    line1: (params.initialProfile?.address?.line1 ?? defaultProfile.address.line1).trim(),
    line2: (params.initialProfile?.address?.line2 ?? defaultProfile.address.line2 ?? "").trim(),
    city: (params.initialProfile?.address?.city ?? defaultProfile.address.city).trim(),
    state: (params.initialProfile?.address?.state ?? defaultProfile.address.state).trim(),
    postalCode: (params.initialProfile?.address?.postalCode ?? defaultProfile.address.postalCode).trim(),
    country: (params.initialProfile?.address?.country ?? defaultProfile.address.country).trim(),
  }
  const phone = params.initialProfile?.phone?.trim() ?? ""
  await query(
    `INSERT INTO user_profiles (user_id, phone, address, billing) VALUES ($1, $2, $3, $4)`,
    [params.id, phone, JSON.stringify(address), JSON.stringify(defaultProfile.billing)]
  )
  const user = await getUserById(params.id)
  if (!user) throw new Error("Failed to read created user")
  return user
}

export async function updateUser(
  id: string,
  updates: {
    email?: string
    password_hash?: string
    name?: string
    avatar?: string
    garden_name?: string
    role?: string
    account_status_id?: string
  }
): Promise<UserRow | null> {
  const current = await getUserById(id)
  if (!current) return null

  const email = updates.email !== undefined ? updates.email.trim().toLowerCase() : current.email
  const password_hash = updates.password_hash ?? current.password_hash
  const name = updates.name !== undefined ? updates.name.trim() : current.name
  const avatar = updates.avatar !== undefined ? updates.avatar.trim() : current.avatar
  const garden_name = updates.garden_name !== undefined ? updates.garden_name.trim() : current.garden_name
  const role = updates.role !== undefined ? (updates.role === "admin" ? "admin" : "user") : current.role
  const account_status_id =
    updates.account_status_id !== undefined ? updates.account_status_id.trim() : current.account_status_id ?? "enabled"

  await query(
    `UPDATE users SET email = $1, password_hash = $2, name = $3, avatar = $4, garden_name = $5, role = $6, account_status_id = $7 WHERE id = $8`,
    [email, password_hash, name, avatar, garden_name, role, account_status_id, id]
  )
  return getUserById(id)
}

export async function deleteUser(id: string): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM users WHERE id = $1", [id])
  return (rowCount ?? 0) > 0
}

export async function emailExists(email: string, excludeUserId?: string): Promise<boolean> {
  const emailNorm = email.trim().toLowerCase()
  if (excludeUserId) {
    const row = await queryOne<{ id: string }>(
      "SELECT id FROM users WHERE email = $1 AND id != $2",
      [emailNorm, excludeUserId]
    )
    return !!row
  }
  const row = await queryOne<{ id: string }>("SELECT id FROM users WHERE email = $1", [emailNorm])
  return !!row
}

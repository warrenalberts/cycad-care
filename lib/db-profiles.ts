import { query, queryOne } from "@/lib/db"

export interface Address {
  line1: string
  line2?: string
  city: string
  state: string
  postalCode: string
  country: string
}

export interface BillingInfo {
  plan: string
  sameAsAddress?: boolean
  billingAddress: Address
  cardLast4?: string
  cardBrand?: string
  billingEmail?: string
}

export interface UserProfileRow {
  user_id: string
  phone: string
  address: Address
  billing: BillingInfo
}

export async function getProfile(userId: string): Promise<UserProfileRow | null> {
  const row = await queryOne<{ user_id: string; phone: string; address: unknown; billing: unknown }>(
    "SELECT user_id, phone, address, billing FROM user_profiles WHERE user_id = $1",
    [userId]
  )
  if (!row) return null
  return {
    user_id: row.user_id,
    phone: row.phone ?? "",
    address: (row.address as Address) ?? {},
    billing: (row.billing as BillingInfo) ?? {},
  }
}

/**
 * Billing plan from `user_profiles.billing` for many users in one query (admin user list).
 * Users without a row are omitted — callers should default to `"free"`.
 */
export async function getBillingPlansByUserIds(userIds: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!userIds.length) return out
  const { rows } = await query<{ user_id: string; plan: string | null }>(
    `SELECT user_id, COALESCE(billing->>'plan', 'free') AS plan
     FROM user_profiles
     WHERE user_id = ANY($1::text[])`,
    [userIds as unknown as string[]]
  )
  for (const r of rows) {
    const p = r.plan?.trim()
    out.set(r.user_id, p && p.length > 0 ? p : "free")
  }
  return out
}

export async function updateProfile(
  userId: string,
  data: { phone?: string; address?: Partial<Address>; billing?: Partial<BillingInfo> & { billingAddress?: Partial<Address> } }
): Promise<void> {
  const current = await getProfile(userId)
  const address = data.address && current?.address
    ? { ...current.address, ...data.address }
    : (current?.address ?? { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" })
  const billing = data.billing && current?.billing
    ? {
        ...current.billing,
        ...data.billing,
        billingAddress: data.billing.billingAddress
          ? { ...current.billing.billingAddress, ...data.billing.billingAddress }
          : current.billing.billingAddress,
      }
    : (current?.billing ?? {
        plan: "free",
        sameAsAddress: true,
        billingAddress: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" },
        cardLast4: "",
        cardBrand: "",
        billingEmail: "",
      })

  await query(
    `INSERT INTO user_profiles (user_id, phone, address, billing) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, address = EXCLUDED.address, billing = EXCLUDED.billing`,
    [userId, data.phone ?? current?.phone ?? "", JSON.stringify(address), JSON.stringify(billing)]
  )
}

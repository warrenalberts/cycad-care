import { query, queryOne } from "@/lib/db"

export type SupplyType = "fertilizer" | "fungicide" | "other"

export interface GardenSupply {
  id: string
  userId: string
  name: string
  type: SupplyType
  description: string
  quantity: string
  unit: string
  createdAt: string
}

interface GardenSupplyRow {
  id: string
  user_id: string
  name: string
  type: string
  description: string
  quantity: string
  unit: string
  created_at: string
}

let suppliesTableEnsured: Promise<void> | null = null

export async function ensureGardenSuppliesTable(): Promise<void> {
  if (!suppliesTableEnsured) {
    suppliesTableEnsured = query(
      `CREATE TABLE IF NOT EXISTS garden_supplies (
        id TEXT NOT NULL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'other' CHECK (type IN ('fertilizer', 'fungicide', 'other')),
        description TEXT NOT NULL DEFAULT '',
        quantity TEXT NOT NULL DEFAULT '',
        unit TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`
    ).then(() => {})
  }
  await suppliesTableEnsured
}

function rowToSupply(r: GardenSupplyRow): GardenSupply {
  const type = r.type === "fertilizer" || r.type === "fungicide" ? r.type : "other"
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    type,
    description: r.description ?? "",
    quantity: r.quantity ?? "",
    unit: r.unit ?? "",
    createdAt: r.created_at,
  }
}

export async function getGardenSuppliesByUser(userId: string): Promise<GardenSupply[]> {
  await ensureGardenSuppliesTable()
  const { rows } = await query<GardenSupplyRow>(
    "SELECT id, user_id, name, type, description, quantity, unit, created_at FROM garden_supplies WHERE user_id = $1 ORDER BY type ASC, name ASC",
    [userId]
  )
  return rows.map(rowToSupply)
}

export async function getGardenSupplyById(id: string, userId: string): Promise<GardenSupply | null> {
  await ensureGardenSuppliesTable()
  const row = await queryOne<GardenSupplyRow>(
    "SELECT id, user_id, name, type, description, quantity, unit, created_at FROM garden_supplies WHERE id = $1 AND user_id = $2",
    [id, userId]
  )
  return row ? rowToSupply(row) : null
}

function nextId(): string {
  return `gs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function createGardenSupply(params: {
  userId: string
  name: string
  type?: SupplyType
  description?: string
  quantity?: string
  unit?: string
}): Promise<GardenSupply> {
  await ensureGardenSuppliesTable()
  const id = nextId()
  const type = params.type === "fertilizer" || params.type === "fungicide" ? params.type : "other"
  await query(
    "INSERT INTO garden_supplies (id, user_id, name, type, description, quantity, unit) VALUES ($1, $2, $3, $4, $5, $6, $7)",
    [
      id,
      params.userId,
      params.name.trim(),
      type,
      (params.description ?? "").trim(),
      (params.quantity ?? "").trim(),
      (params.unit ?? "").trim(),
    ]
  )
  const created = await getGardenSupplyById(id, params.userId)
  if (!created) throw new Error("Failed to read created supply")
  return created
}

export async function updateGardenSupply(
  id: string,
  userId: string,
  updates: { name?: string; type?: SupplyType; description?: string; quantity?: string; unit?: string }
): Promise<GardenSupply | null> {
  const current = await getGardenSupplyById(id, userId)
  if (!current) return null
  const name = updates.name !== undefined ? updates.name.trim() : current.name
  const type =
    updates.type !== undefined && (updates.type === "fertilizer" || updates.type === "fungicide")
      ? updates.type
      : updates.type === "other"
        ? "other"
        : current.type
  const description = updates.description !== undefined ? updates.description.trim() : current.description
  const quantity = updates.quantity !== undefined ? updates.quantity.trim() : current.quantity
  const unit = updates.unit !== undefined ? updates.unit.trim() : current.unit
  await query(
    "UPDATE garden_supplies SET name = $1, type = $2, description = $3, quantity = $4, unit = $5 WHERE id = $6 AND user_id = $7",
    [name, type, description, quantity, unit, id, userId]
  )
  return getGardenSupplyById(id, userId)
}

export async function deleteGardenSupply(id: string, userId: string): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM garden_supplies WHERE id = $1 AND user_id = $2", [id, userId])
  return (rowCount ?? 0) > 0
}

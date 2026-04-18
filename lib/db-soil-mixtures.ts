import { query, queryOne } from "@/lib/db"

let soilMixturesTableEnsured: Promise<void> | null = null

/** Ensures soil_mixtures table exists (idempotent). Call before using soil mixtures. */
export async function ensureSoilMixturesTable(): Promise<void> {
  if (!soilMixturesTableEnsured) {
    soilMixturesTableEnsured = query(
      `CREATE TABLE IF NOT EXISTS soil_mixtures (
        id TEXT NOT NULL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        ingredients JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`
    ).then(() => {})
  }
  await soilMixturesTableEnsured
}

export interface SoilMixtureIngredient {
  name: string
  proportion?: string
}

export interface SoilMixture {
  id: string
  userId: string
  name: string
  description: string
  ingredients: SoilMixtureIngredient[]
  createdAt: string
}

interface SoilMixtureRow {
  id: string
  user_id: string
  name: string
  description: string
  ingredients: unknown
  created_at: string
}

function rowToMixture(r: SoilMixtureRow): SoilMixture {
  const ingredients = Array.isArray(r.ingredients)
    ? (r.ingredients as SoilMixtureIngredient[]).filter(
        (x) => x != null && typeof x === "object" && typeof (x as { name?: unknown }).name === "string"
      )
    : []
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    description: r.description ?? "",
    ingredients,
    createdAt: r.created_at,
  }
}

export async function getSoilMixturesByUser(userId: string): Promise<SoilMixture[]> {
  await ensureSoilMixturesTable()
  const { rows } = await query<SoilMixtureRow>(
    "SELECT id, user_id, name, description, ingredients, created_at FROM soil_mixtures WHERE user_id = $1 ORDER BY name ASC",
    [userId]
  )
  return rows.map(rowToMixture)
}

export async function getSoilMixtureById(id: string, userId: string): Promise<SoilMixture | null> {
  await ensureSoilMixturesTable()
  const row = await queryOne<SoilMixtureRow>(
    "SELECT id, user_id, name, description, ingredients, created_at FROM soil_mixtures WHERE id = $1 AND user_id = $2",
    [id, userId]
  )
  return row ? rowToMixture(row) : null
}

function nextId(): string {
  return `sm_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function createSoilMixture(params: {
  userId: string
  name: string
  description?: string
  ingredients?: SoilMixtureIngredient[]
}): Promise<SoilMixture> {
  await ensureSoilMixturesTable()
  const id = nextId()
  await query(
    "INSERT INTO soil_mixtures (id, user_id, name, description, ingredients) VALUES ($1, $2, $3, $4, $5)",
    [
      id,
      params.userId,
      params.name.trim(),
      (params.description ?? "").trim(),
      JSON.stringify(params.ingredients ?? []),
    ]
  )
  const created = await getSoilMixtureById(id, params.userId)
  if (!created) throw new Error("Failed to read created soil mixture")
  return created
}

export async function updateSoilMixture(
  id: string,
  userId: string,
  updates: { name?: string; description?: string; ingredients?: SoilMixtureIngredient[] }
): Promise<SoilMixture | null> {
  const current = await getSoilMixtureById(id, userId)
  if (!current) return null
  const name = updates.name !== undefined ? updates.name.trim() : current.name
  const description = updates.description !== undefined ? updates.description.trim() : current.description
  const ingredients = updates.ingredients !== undefined ? updates.ingredients : current.ingredients
  await query(
    "UPDATE soil_mixtures SET name = $1, description = $2, ingredients = $3 WHERE id = $4 AND user_id = $5",
    [name, description, JSON.stringify(ingredients), id, userId]
  )
  return getSoilMixtureById(id, userId)
}

export async function deleteSoilMixture(id: string, userId: string): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM soil_mixtures WHERE id = $1 AND user_id = $2", [id, userId])
  return (rowCount ?? 0) > 0
}

import { query, queryOne } from "@/lib/db"

export interface BreedingCross {
  id: string
  userId: string
  name: string
  motherPlantId: string | null
  fatherPlantId: string | null
  pollenBankEntryId: string | null
  crossedAt: string | null
  notes: string
  createdAt: string
}

interface BreedingCrossRow {
  id: string
  user_id: string
  name: string
  mother_plant_id: string | null
  father_plant_id: string | null
  pollen_bank_entry_id: string | null
  crossed_at: string | null
  notes: string
  created_at: string
}

let tableEnsured: Promise<void> | null = null

export async function ensureBreedingCrossesTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = query(
      `CREATE TABLE IF NOT EXISTS breeding_crosses (
        id TEXT NOT NULL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        name TEXT NOT NULL DEFAULT '',
        mother_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL,
        father_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL,
        pollen_bank_entry_id TEXT,
        crossed_at DATE,
        notes TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`
    ).then(() =>
      query(
        "CREATE INDEX IF NOT EXISTS idx_breeding_crosses_user ON breeding_crosses (user_id)"
      ).then(() => {})
    )
  }
  await tableEnsured
}

function rowToCross(r: BreedingCrossRow): BreedingCross {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name ?? "",
    motherPlantId: r.mother_plant_id ?? null,
    fatherPlantId: r.father_plant_id ?? null,
    pollenBankEntryId: r.pollen_bank_entry_id ?? null,
    crossedAt: r.crossed_at ? String(r.crossed_at).slice(0, 10) : null,
    notes: r.notes ?? "",
    createdAt: r.created_at,
  }
}

function nextCrossId(): string {
  return `cross_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function listBreedingCrosses(userId: string): Promise<BreedingCross[]> {
  await ensureBreedingCrossesTable()
  const { rows } = await query<BreedingCrossRow>(
    `SELECT id, user_id, name, mother_plant_id, father_plant_id, pollen_bank_entry_id, crossed_at, notes, created_at
     FROM breeding_crosses WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  )
  return rows.map(rowToCross)
}

export async function getBreedingCrossById(id: string, userId: string): Promise<BreedingCross | null> {
  await ensureBreedingCrossesTable()
  const row = await queryOne<BreedingCrossRow>(
    `SELECT id, user_id, name, mother_plant_id, father_plant_id, pollen_bank_entry_id, crossed_at, notes, created_at
     FROM breeding_crosses WHERE id = $1 AND user_id = $2`,
    [id, userId]
  )
  return row ? rowToCross(row) : null
}

export async function createBreedingCross(params: {
  userId: string
  name?: string
  motherPlantId: string
  fatherPlantId?: string | null
  pollenBankEntryId?: string | null
  crossedAt?: string | null
  notes?: string
}): Promise<BreedingCross> {
  await ensureBreedingCrossesTable()
  const fatherPlantId = params.fatherPlantId?.trim() || null
  const pollenBankEntryId = params.pollenBankEntryId?.trim() || null
  if (!fatherPlantId && !pollenBankEntryId) {
    throw new Error("Either father plant or pollen bank entry is required")
  }
  const crossedAt =
    params.crossedAt?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(params.crossedAt.trim())
      ? params.crossedAt.trim()
      : null
  const id = nextCrossId()
  await query(
    `INSERT INTO breeding_crosses (
      id, user_id, name, mother_plant_id, father_plant_id, pollen_bank_entry_id, crossed_at, notes
    ) VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8)`,
    [
      id,
      params.userId,
      (params.name ?? "").trim(),
      params.motherPlantId.trim(),
      fatherPlantId,
      pollenBankEntryId,
      crossedAt,
      (params.notes ?? "").trim(),
    ]
  )
  const created = await getBreedingCrossById(id, params.userId)
  if (!created) throw new Error("Failed to read created cross")
  return created
}

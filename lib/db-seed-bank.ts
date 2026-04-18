import { query, queryOne } from "@/lib/db"
import { ensureBreedingCrossesTable } from "@/lib/db-breeding"
import { ensureSoilMixturesTable } from "@/lib/db-soil-mixtures"

export interface SeedBankEntry {
  id: string
  userId: string
  name: string
  species: string
  /** ISO date (YYYY-MM-DD) when seeds were obtained; used to show age */
  dateObtained: string | null
  pricePaid: string
  soilMixtureId: string | null
  notes: string
  createdAt: string
  /** purchased | self_produced | trade_received | unknown */
  origin: string
  breedingCrossId: string | null
  accession: string | null
  /** If set, seed was collected from this plant (must belong to user) */
  sourcePlantId: string | null
}

/** Postgres DATE is parsed as JS Date; `String(d).slice(0,10)` is not YYYY-MM-DD. */
function pgDateOrStringToYmd(v: unknown): string | null {
  if (v == null || v === "") return null
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null
    const y = v.getFullYear()
    const m = String(v.getMonth() + 1).padStart(2, "0")
    const d = String(v.getDate()).padStart(2, "0")
    return `${y}-${m}-${d}`
  }
  const s = String(v).trim()
  if (!s) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const prefix = s.match(/^(\d{4}-\d{2}-\d{2})/)
  return prefix ? prefix[1] : null
}

/** Accept YYYY-MM-DD, ISO prefix, or parseable date strings from clients. */
function normalizeSeedDateInput(raw: string): string | null {
  const t = raw.trim()
  if (!t) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  const iso = t.match(/^(\d{4}-\d{2}-\d{2})[T\s]/)
  if (iso) return iso[1]
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return null
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

interface SeedBankRow {
  id: string
  user_id: string
  name: string
  species: string
  date_obtained: string | null
  price_paid: string
  soil_mixture_id: string | null
  notes: string
  created_at: string
  origin?: string | null
  breeding_cross_id?: string | null
  accession?: string | null
  source_plant_id?: string | null
}

let tableEnsured: Promise<void> | null = null

export async function ensureSeedBankTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = (async () => {
      await ensureSoilMixturesTable()
      await query(
        `CREATE TABLE IF NOT EXISTS seed_bank_entries (
          id TEXT NOT NULL PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          species TEXT NOT NULL DEFAULT '',
          date_obtained DATE,
          price_paid TEXT NOT NULL DEFAULT '',
          soil_mixture_id TEXT REFERENCES soil_mixtures (id) ON DELETE SET NULL,
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`
      )
    })()
  }
  await tableEnsured
}

let lineageColumnsEnsured: Promise<void> | null = null

export async function ensureSeedBankLineageColumns(): Promise<void> {
  await ensureSeedBankTable()
  if (!lineageColumnsEnsured) {
    lineageColumnsEnsured = (async () => {
      await ensureBreedingCrossesTable()
      await query("ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'unknown'")
      await query(
        "ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS breeding_cross_id TEXT REFERENCES breeding_crosses (id) ON DELETE SET NULL"
      )
      await query("ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS accession TEXT")
      await query(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_seed_bank_user_accession ON seed_bank_entries (user_id, accession) WHERE accession IS NOT NULL AND accession <> ''"
      )
      await query(
        "ALTER TABLE seed_bank_entries ADD COLUMN IF NOT EXISTS source_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL"
      )
    })()
  }
  await lineageColumnsEnsured
}

async function requirePlantOwnedByUser(plantId: string, userId: string): Promise<void> {
  const row = await queryOne<{ id: string }>(`SELECT id FROM plants WHERE id = $1 AND user_id = $2`, [
    plantId,
    userId,
  ])
  if (!row) throw new Error("Source plant not found or access denied")
}

function rowToEntry(r: SeedBankRow): SeedBankEntry {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    species: r.species ?? "",
    dateObtained: pgDateOrStringToYmd(r.date_obtained),
    pricePaid: r.price_paid ?? "",
    soilMixtureId: r.soil_mixture_id ?? null,
    notes: r.notes ?? "",
    createdAt: r.created_at,
    origin: (r.origin ?? "unknown").trim() || "unknown",
    breedingCrossId: r.breeding_cross_id ?? null,
    accession: r.accession?.trim() || null,
    sourcePlantId: r.source_plant_id?.trim() || null,
  }
}

const SEED_SELECT =
  "id, user_id, name, species, date_obtained, price_paid, soil_mixture_id, notes, created_at, COALESCE(origin, 'unknown') AS origin, breeding_cross_id, accession, source_plant_id"

export async function getSeedBankByUser(userId: string): Promise<SeedBankEntry[]> {
  await ensureSeedBankLineageColumns()
  const { rows } = await query<SeedBankRow>(
    `SELECT ${SEED_SELECT} FROM seed_bank_entries WHERE user_id = $1 ORDER BY name ASC`,
    [userId]
  )
  return rows.map(rowToEntry)
}

export async function getSeedBankEntryById(id: string, userId: string): Promise<SeedBankEntry | null> {
  await ensureSeedBankLineageColumns()
  const row = await queryOne<SeedBankRow>(
    `SELECT ${SEED_SELECT} FROM seed_bank_entries WHERE id = $1 AND user_id = $2`,
    [id, userId]
  )
  return row ? rowToEntry(row) : null
}

function nextId(): string {
  return `seed_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function createSeedBankEntry(params: {
  userId: string
  name: string
  species?: string
  dateObtained?: string | null
  pricePaid?: string
  soilMixtureId?: string | null
  notes?: string
  origin?: string
  breedingCrossId?: string | null
  accession?: string | null
  sourcePlantId?: string | null
}): Promise<SeedBankEntry> {
  await ensureSeedBankLineageColumns()
  const id = nextId()
  const dateObtained = params.dateObtained?.trim()
    ? normalizeSeedDateInput(params.dateObtained.trim())
    : null
  const origin = (params.origin ?? "unknown").trim() || "unknown"
  const breedingCrossId = params.breedingCrossId?.trim() || null
  const accession = params.accession?.trim() || null
  const sourcePlantId = params.sourcePlantId?.trim() || null
  if (sourcePlantId) {
    await requirePlantOwnedByUser(sourcePlantId, params.userId)
  }
  await query(
    `INSERT INTO seed_bank_entries (
      id, user_id, name, species, date_obtained, price_paid, soil_mixture_id, notes, origin, breeding_cross_id, accession, source_plant_id
    ) VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12)`,
    [
      id,
      params.userId,
      params.name.trim(),
      (params.species ?? "").trim(),
      dateObtained,
      (params.pricePaid ?? "").trim(),
      params.soilMixtureId?.trim() || null,
      (params.notes ?? "").trim(),
      origin,
      breedingCrossId,
      accession,
      sourcePlantId,
    ]
  )
  const created = await getSeedBankEntryById(id, params.userId)
  if (!created) throw new Error("Failed to read created seed entry")
  return created
}

export async function updateSeedBankEntry(
  id: string,
  userId: string,
  updates: {
    name?: string
    species?: string
    dateObtained?: string | null
    pricePaid?: string
    soilMixtureId?: string | null
    notes?: string
    origin?: string
    breedingCrossId?: string | null
    accession?: string | null
    sourcePlantId?: string | null
  }
): Promise<SeedBankEntry | null> {
  const current = await getSeedBankEntryById(id, userId)
  if (!current) return null
  const name = updates.name !== undefined ? updates.name.trim() : current.name
  const species = updates.species !== undefined ? updates.species.trim() : current.species
  let dateObtained: string | null = current.dateObtained
  if (updates.dateObtained !== undefined) {
    const raw = updates.dateObtained
    if (raw === null || raw === "") {
      dateObtained = null
    } else {
      const normalized = normalizeSeedDateInput(String(raw))
      dateObtained = normalized ?? current.dateObtained
    }
  }
  const pricePaid = updates.pricePaid !== undefined ? updates.pricePaid.trim() : current.pricePaid
  const soilMixtureId =
    updates.soilMixtureId !== undefined ? (updates.soilMixtureId?.trim() || null) : current.soilMixtureId
  const notes = updates.notes !== undefined ? updates.notes.trim() : current.notes
  const origin =
    updates.origin !== undefined ? (updates.origin.trim() || "unknown") : current.origin
  const breedingCrossId =
    updates.breedingCrossId !== undefined
      ? updates.breedingCrossId?.trim() || null
      : current.breedingCrossId
  const accession =
    updates.accession !== undefined ? (updates.accession?.trim() || null) : current.accession
  let sourcePlantId = current.sourcePlantId
  if (updates.sourcePlantId !== undefined) {
    const pid = updates.sourcePlantId?.trim() || null
    if (pid) {
      await requirePlantOwnedByUser(pid, userId)
    }
    sourcePlantId = pid
  }
  await query(
    `UPDATE seed_bank_entries SET name = $1, species = $2, date_obtained = $3::date, price_paid = $4, soil_mixture_id = $5, notes = $6,
     origin = $7, breeding_cross_id = $8, accession = $9, source_plant_id = $10 WHERE id = $11 AND user_id = $12`,
    [name, species, dateObtained, pricePaid, soilMixtureId, notes, origin, breedingCrossId, accession, sourcePlantId, id, userId]
  )
  return getSeedBankEntryById(id, userId)
}

export async function deleteSeedBankEntry(id: string, userId: string): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM seed_bank_entries WHERE id = $1 AND user_id = $2", [id, userId])
  return (rowCount ?? 0) > 0
}

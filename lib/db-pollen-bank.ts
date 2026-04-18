import { query, queryOne } from "@/lib/db"
import { getPlantById } from "@/lib/db-plants"

export interface PollenBankEntry {
  id: string
  userId: string
  name: string
  /** If set, pollen was collected from this plant (must belong to user) */
  sourcePlantId: string | null
  /** ISO date (YYYY-MM-DD) when collected */
  collectedAt: string | null
  storageNotes: string
  notes: string
  createdAt: string
  accession: string | null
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
function normalizeCollectedAtInput(raw: string): string | null {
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

interface PollenBankRow {
  id: string
  user_id: string
  name: string
  source_plant_id: string | null
  collected_at: string | null
  storage_notes: string
  notes: string
  created_at: string
  accession?: string | null
}

let tableEnsured: Promise<void> | null = null

export async function ensurePollenBankTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = query(
      `CREATE TABLE IF NOT EXISTS pollen_bank_entries (
        id TEXT NOT NULL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        source_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL,
        collected_at DATE,
        storage_notes TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`
    ).then(() => {})
  }
  await tableEnsured
}

let accessionColumnEnsured: Promise<void> | null = null

export async function ensurePollenBankAccessionColumn(): Promise<void> {
  await ensurePollenBankTable()
  if (!accessionColumnEnsured) {
    accessionColumnEnsured = (async () => {
      await query("ALTER TABLE pollen_bank_entries ADD COLUMN IF NOT EXISTS accession TEXT")
      await query(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_pollen_bank_user_accession ON pollen_bank_entries (user_id, accession) WHERE accession IS NOT NULL AND accession <> ''"
      )
    })()
  }
  await accessionColumnEnsured
}

function rowToEntry(r: PollenBankRow): PollenBankEntry {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    sourcePlantId: r.source_plant_id ?? null,
    collectedAt: pgDateOrStringToYmd(r.collected_at),
    storageNotes: r.storage_notes ?? "",
    notes: r.notes ?? "",
    createdAt: r.created_at,
    accession: r.accession?.trim() || null,
  }
}

const POLLEN_SELECT =
  "id, user_id, name, source_plant_id, collected_at, storage_notes, notes, created_at, accession"

export async function getPollenBankByUser(userId: string): Promise<PollenBankEntry[]> {
  await ensurePollenBankAccessionColumn()
  const { rows } = await query<PollenBankRow>(
    `SELECT ${POLLEN_SELECT} FROM pollen_bank_entries WHERE user_id = $1 ORDER BY name ASC`,
    [userId]
  )
  return rows.map(rowToEntry)
}

export async function getPollenBankEntryById(id: string, userId: string): Promise<PollenBankEntry | null> {
  await ensurePollenBankAccessionColumn()
  const row = await queryOne<PollenBankRow>(
    `SELECT ${POLLEN_SELECT} FROM pollen_bank_entries WHERE id = $1 AND user_id = $2`,
    [id, userId]
  )
  return row ? rowToEntry(row) : null
}

function nextId(): string {
  return `pollen_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function createPollenBankEntry(params: {
  userId: string
  name: string
  sourcePlantId?: string | null
  collectedAt?: string | null
  storageNotes?: string
  notes?: string
  accession?: string | null
}): Promise<PollenBankEntry> {
  await ensurePollenBankAccessionColumn()
  const plantId = params.sourcePlantId?.trim() || null
  if (plantId) {
    const plant = await getPlantById(plantId, params.userId)
    if (!plant) throw new Error("Source plant not found or access denied")
  }
  const id = nextId()
  await query(
    "INSERT INTO pollen_bank_entries (id, user_id, name, source_plant_id, collected_at, storage_notes, notes, accession) VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8)",
    [
      id,
      params.userId,
      params.name.trim(),
      plantId,
      params.collectedAt?.trim() ? normalizeCollectedAtInput(params.collectedAt.trim()) : null,
      (params.storageNotes ?? "").trim(),
      (params.notes ?? "").trim(),
      params.accession?.trim() || null,
    ]
  )
  const created = await getPollenBankEntryById(id, params.userId)
  if (!created) throw new Error("Failed to read created pollen entry")
  return created
}

export async function updatePollenBankEntry(
  id: string,
  userId: string,
  updates: {
    name?: string
    sourcePlantId?: string | null
    collectedAt?: string | null
    storageNotes?: string
    notes?: string
    accession?: string | null
  }
): Promise<PollenBankEntry | null> {
  const current = await getPollenBankEntryById(id, userId)
  if (!current) return null
  const name = updates.name !== undefined ? updates.name.trim() : current.name
  let sourcePlantId = current.sourcePlantId
  if (updates.sourcePlantId !== undefined) {
    const pid = updates.sourcePlantId?.trim() || null
    if (pid) {
      const plant = await getPlantById(pid, userId)
      if (!plant) throw new Error("Source plant not found or access denied")
    }
    sourcePlantId = pid
  }
  let collectedAt = current.collectedAt
  if (updates.collectedAt !== undefined) {
    const raw = updates.collectedAt
    if (raw === null || raw === "") {
      collectedAt = null
    } else {
      const normalized = normalizeCollectedAtInput(String(raw))
      collectedAt = normalized ?? current.collectedAt
    }
  }
  const storageNotes = updates.storageNotes !== undefined ? updates.storageNotes.trim() : current.storageNotes
  const notes = updates.notes !== undefined ? updates.notes.trim() : current.notes
  const accession =
    updates.accession !== undefined ? (updates.accession?.trim() || null) : current.accession
  await query(
    "UPDATE pollen_bank_entries SET name = $1, source_plant_id = $2, collected_at = $3::date, storage_notes = $4, notes = $5, accession = $6 WHERE id = $7 AND user_id = $8",
    [name, sourcePlantId, collectedAt, storageNotes, notes, accession, id, userId]
  )
  return getPollenBankEntryById(id, userId)
}

export async function deletePollenBankEntry(id: string, userId: string): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM pollen_bank_entries WHERE id = $1 AND user_id = $2", [id, userId])
  return (rowCount ?? 0) > 0
}

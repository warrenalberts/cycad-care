import { query, queryOne } from "@/lib/db"
import { DROPDOWN_DOMAIN_LIST, type DropdownDomainId } from "@/lib/dropdown-domain-meta"

/** Reference tables used for user-facing dropdowns (plants, forms, etc.). */
export const LOOKUP_TABLES = DROPDOWN_DOMAIN_LIST

export type LookupTable = DropdownDomainId

export interface DropdownLookupRow {
  rowId: string
  id: string
  label: string
  effectiveFrom: string
  effectiveTo: string | null
}

export interface IdLabel {
  id: string
  label: string
}

function isLookupTable(t: string): t is LookupTable {
  return (LOOKUP_TABLES as readonly string[]).includes(t)
}

/** SQL-safe: only allowlisted names. */
function qt(table: LookupTable): string {
  if (!isLookupTable(table)) throw new Error("Invalid lookup table")
  return `"${table.replace(/"/g, '""')}"`
}

const migratedTables = new Set<string>()

async function primaryKeyColumn(table: LookupTable): Promise<string | null> {
  const row = await queryOne<{ column_name: string }>(
    `SELECT kcu.column_name
     FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu
       ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
     WHERE tc.table_schema = current_schema() AND tc.table_name = $1 AND tc.constraint_type = 'PRIMARY KEY'
     LIMIT 1`,
    [table]
  )
  return row?.column_name ?? null
}

/**
 * Migrate lookup tables from (id PK) to (row_id UUID PK) + effective_from / effective_to.
 * Idempotent; safe to call on every request until complete.
 */
export async function ensureDropdownLookupMigrations(): Promise<void> {
  for (const t of LOOKUP_TABLES) {
    if (migratedTables.has(t)) continue
    await migrateOneTable(t)
    migratedTables.add(t)
  }
}

async function migrateOneTable(table: LookupTable): Promise<void> {
  if (table === "plant_species") {
    await query(`
      CREATE TABLE IF NOT EXISTS plant_species (
        id TEXT NOT NULL PRIMARY KEY,
        label TEXT NOT NULL
      )
    `)
  }

  const pkCol = await primaryKeyColumn(table)
  if (pkCol === "row_id") return

  const t = qt(table)

  await query(`ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS row_id UUID`)
  await query(`UPDATE ${t} SET row_id = gen_random_uuid() WHERE row_id IS NULL`)
  await query(`ALTER TABLE ${t} ALTER COLUMN row_id SET DEFAULT gen_random_uuid()`)
  await query(`ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS effective_from DATE NOT NULL DEFAULT CURRENT_DATE`)
  await query(`ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS effective_to DATE`)

  await query(`ALTER TABLE ${t} ALTER COLUMN row_id SET NOT NULL`)

  await query(`ALTER TABLE ${t} DROP CONSTRAINT IF EXISTS ${table}_pkey`)
  await query(`ALTER TABLE ${t} ADD PRIMARY KEY (row_id)`)

  await query(`CREATE INDEX IF NOT EXISTS idx_${table}_id_eff ON ${t} (id, effective_from DESC)`)
}

function normalizeDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** Active options for a calendar date (inclusive start, exclusive end for effective_to). */
export async function getActiveLookups(table: LookupTable, asOf: Date): Promise<IdLabel[]> {
  await ensureDropdownLookupMigrations()
  const day = normalizeDate(asOf)
  const { rows } = await query<IdLabel>(
    `SELECT DISTINCT ON (id) id, label
     FROM ${qt(table)}
     WHERE effective_from <= $1::date AND (effective_to IS NULL OR effective_to > $1::date)
     ORDER BY id, effective_from DESC`,
    [day]
  )
  return rows
}

export async function listAllLookupRows(table: LookupTable): Promise<DropdownLookupRow[]> {
  await ensureDropdownLookupMigrations()
  const { rows } = await query<{
    row_id: string
    id: string
    label: string
    effective_from: Date | string
    effective_to: Date | string | null
  }>(
    `SELECT row_id::text AS row_id, id, label, effective_from, effective_to
     FROM ${qt(table)}
     ORDER BY id ASC, effective_from ASC, row_id::text ASC`
  )
  return rows.map((r) => ({
    rowId: r.row_id,
    id: r.id,
    label: r.label,
    effectiveFrom:
      typeof r.effective_from === "string"
        ? r.effective_from.slice(0, 10)
        : (r.effective_from as Date).toISOString().slice(0, 10),
    effectiveTo:
      r.effective_to == null
        ? null
        : typeof r.effective_to === "string"
          ? r.effective_to.slice(0, 10)
          : (r.effective_to as Date).toISOString().slice(0, 10),
  }))
}

export async function getActiveRowId(table: LookupTable, optionId: string, asOf: Date): Promise<string | null> {
  await ensureDropdownLookupMigrations()
  const day = normalizeDate(asOf)
  const row = await queryOne<{ row_id: string }>(
    `SELECT row_id::text AS row_id
     FROM ${qt(table)}
     WHERE id = $1 AND effective_from <= $2::date AND (effective_to IS NULL OR effective_to > $2::date)
     ORDER BY effective_from DESC
     LIMIT 1`,
    [optionId, day]
  )
  return row?.row_id ?? null
}

export async function createLookupRow(
  table: LookupTable,
  params: { id: string; label: string; effectiveFrom: string; effectiveTo: string | null }
): Promise<DropdownLookupRow> {
  await ensureDropdownLookupMigrations()
  const id = params.id.trim()
  const label = params.label.trim()
  if (!id || !label) throw new Error("id and label are required")
  const t = qt(table)
  const { rows } = await query<{
    row_id: string
    id: string
    label: string
    effective_from: Date
    effective_to: Date | null
  }>(
    `INSERT INTO ${t} (id, label, effective_from, effective_to)
     VALUES ($1, $2, $3::date, $4::date)
     RETURNING row_id::text AS row_id, id, label, effective_from, effective_to`,
    [id, label, params.effectiveFrom, params.effectiveTo]
  )
  const r = rows[0]
  if (!r) throw new Error("Insert failed")
  return {
    rowId: r.row_id,
    id: r.id,
    label: r.label,
    effectiveFrom: r.effective_from.toISOString().slice(0, 10),
    effectiveTo: r.effective_to ? r.effective_to.toISOString().slice(0, 10) : null,
  }
}

export async function updateLookupRow(
  table: LookupTable,
  rowId: string,
  params: { label?: string; effectiveFrom?: string; effectiveTo?: string | null }
): Promise<DropdownLookupRow | null> {
  await ensureDropdownLookupMigrations()
  const t = qt(table)
  const current = await queryOne<{
    row_id: string
    id: string
    label: string
    effective_from: Date
    effective_to: Date | null
  }>(
    `SELECT row_id::text AS row_id, id, label, effective_from, effective_to FROM ${t} WHERE row_id = $1::uuid`,
    [rowId]
  )
  if (!current) return null

  const label = params.label !== undefined ? params.label.trim() : current.label
  const effFrom =
    params.effectiveFrom !== undefined ? params.effectiveFrom : current.effective_from.toISOString().slice(0, 10)
  let effTo: string | null
  if (params.effectiveTo !== undefined) {
    effTo = params.effectiveTo
  } else {
    effTo = current.effective_to ? current.effective_to.toISOString().slice(0, 10) : null
  }

  if (!label) throw new Error("label is required")

  const { rows } = await query<{
    row_id: string
    id: string
    label: string
    effective_from: Date
    effective_to: Date | null
  }>(
    `UPDATE ${t} SET label = $2, effective_from = $3::date, effective_to = $4::date
     WHERE row_id = $1::uuid
     RETURNING row_id::text AS row_id, id, label, effective_from, effective_to`,
    [rowId, label, effFrom, effTo]
  )
  const r = rows[0]
  if (!r) return null
  return {
    rowId: r.row_id,
    id: r.id,
    label: r.label,
    effectiveFrom: r.effective_from.toISOString().slice(0, 10),
    effectiveTo: r.effective_to ? r.effective_to.toISOString().slice(0, 10) : null,
  }
}

export async function deleteLookupRow(table: LookupTable, rowId: string): Promise<DropdownLookupRow | null> {
  await ensureDropdownLookupMigrations()
  const t = qt(table)
  const row = await queryOne<{
    row_id: string
    id: string
    label: string
    effective_from: Date
    effective_to: Date | null
  }>(
    `DELETE FROM ${t} WHERE row_id = $1::uuid
     RETURNING row_id::text AS row_id, id, label, effective_from, effective_to`,
    [rowId]
  )
  if (!row) return null
  return {
    rowId: row.row_id,
    id: row.id,
    label: row.label,
    effectiveFrom: row.effective_from.toISOString().slice(0, 10),
    effectiveTo: row.effective_to ? row.effective_to.toISOString().slice(0, 10) : null,
  }
}

/** Delete every version row sharing the same option id (admin "remove option" from legacy UI). */
export async function deleteAllLookupRowsByOptionId(table: LookupTable, optionId: string): Promise<number> {
  await ensureDropdownLookupMigrations()
  const { rowCount } = await query(`DELETE FROM ${qt(table)} WHERE id = $1`, [optionId])
  return rowCount ?? 0
}

export async function updateActiveLookupLabel(table: LookupTable, optionId: string, label: string, asOf: Date): Promise<boolean> {
  const rowId = await getActiveRowId(table, optionId, asOf)
  if (!rowId) return false
  await updateLookupRow(table, rowId, { label })
  return true
}

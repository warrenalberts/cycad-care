import { query, queryOne } from "@/lib/db"

export interface SpeciesPriceRow {
  id: string
  speciesId: string
  effectiveFrom: string
  pricePerCm: string
  note: string | null
  createdAt: string
  createdBy: string | null
}

export interface SpeciesPriceSummary {
  speciesId: string
  pricePerCm: string | null
  effectiveFrom: string | null
}

let speciesPricingTableEnsured: Promise<void> | null = null

export async function ensurePlantSpeciesPricingTable(): Promise<void> {
  if (!speciesPricingTableEnsured) {
    speciesPricingTableEnsured = query(`
      CREATE TABLE IF NOT EXISTS plant_species_price_per_cm (
        id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
        species_id TEXT NOT NULL,
        effective_from DATE NOT NULL,
        price_per_cm NUMERIC(18, 8) NOT NULL,
        note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        created_by TEXT,
        CONSTRAINT plant_species_price_per_cm_nonneg CHECK (price_per_cm >= 0)
      )
    `)
      .then(() =>
        query(
          `CREATE INDEX IF NOT EXISTS idx_plant_species_price_species_eff
           ON plant_species_price_per_cm (species_id, effective_from DESC)`
        )
      )
      .then(() =>
        query(
          `ALTER TABLE plant_species_price_per_cm DROP CONSTRAINT IF EXISTS plant_species_price_per_cm_one_per_day`
        )
      )
      .then(() =>
        query(
          `CREATE INDEX IF NOT EXISTS idx_plant_species_price_species_eff_created
           ON plant_species_price_per_cm (species_id, effective_from DESC, created_at DESC)`
        )
      )
      .then(() => {})
  }
  await speciesPricingTableEnsured
}

function rowFromDb(r: {
  id: string
  species_id: string
  effective_from: Date | string
  price_per_cm: string | number
  note: string | null
  created_at: Date | string
  created_by: string | null
}): SpeciesPriceRow {
  const eff = r.effective_from instanceof Date ? r.effective_from.toISOString().slice(0, 10) : String(r.effective_from).slice(0, 10)
  const ca = r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
  return {
    id: r.id,
    speciesId: r.species_id,
    effectiveFrom: eff,
    pricePerCm: String(r.price_per_cm),
    note: r.note,
    createdAt: ca,
    createdBy: r.created_by,
  }
}

/** All dated rows for a species, newest effective_from first. */
export async function listSpeciesPriceHistory(speciesId: string): Promise<SpeciesPriceRow[]> {
  await ensurePlantSpeciesPricingTable()
  const sid = speciesId.trim()
  if (!sid) return []
  const { rows } = await query<{
    id: string
    species_id: string
    effective_from: Date | string
    price_per_cm: string | number
    note: string | null
    created_at: Date | string
    created_by: string | null
  }>(
    `SELECT id::text, species_id, effective_from, price_per_cm, note, created_at, created_by
     FROM plant_species_price_per_cm
     WHERE species_id = $1
     ORDER BY effective_from DESC, created_at DESC`,
    [sid]
  )
  return rows.map(rowFromDb)
}

/** Latest applicable rate per species id (as of calendar date, inclusive). */
export async function listCurrentSpeciesPricesAsOf(asOf: string, speciesIds: string[]): Promise<SpeciesPriceSummary[]> {
  await ensurePlantSpeciesPricingTable()
  if (speciesIds.length === 0) return []
  const { rows } = await query<{ species_id: string; price_per_cm: string | number; effective_from: Date | string }>(
    `SELECT DISTINCT ON (species_id) species_id, price_per_cm, effective_from
     FROM plant_species_price_per_cm
     WHERE species_id = ANY($1::text[]) AND effective_from <= $2::date
     ORDER BY species_id, effective_from DESC, created_at DESC`,
    [speciesIds, asOf.slice(0, 10)]
  )
  const map = new Map(
    rows.map((r) => {
      const eff = r.effective_from instanceof Date ? r.effective_from.toISOString().slice(0, 10) : String(r.effective_from).slice(0, 10)
      return [
        r.species_id,
        { speciesId: r.species_id, pricePerCm: String(r.price_per_cm), effectiveFrom: eff } satisfies SpeciesPriceSummary,
      ] as const
    })
  )
  return speciesIds.map((id) => map.get(id) ?? { speciesId: id, pricePerCm: null, effectiveFrom: null })
}

export async function insertSpeciesPriceRow(input: {
  speciesId: string
  effectiveFrom: string
  pricePerCm: number
  note?: string | null
  createdBy?: string | null
}): Promise<SpeciesPriceRow> {
  await ensurePlantSpeciesPricingTable()
  const sid = input.speciesId.trim()
  const day = input.effectiveFrom.trim().slice(0, 10)
  if (!sid || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new Error("speciesId and effectiveFrom (YYYY-MM-DD) are required")
  }
  if (!Number.isFinite(input.pricePerCm) || input.pricePerCm < 0) {
    throw new Error("pricePerCm must be a non-negative number")
  }
  const { rows } = await query<{
    id: string
    species_id: string
    effective_from: Date | string
    price_per_cm: string | number
    note: string | null
    created_at: Date | string
    created_by: string | null
  }>(
    `INSERT INTO plant_species_price_per_cm (species_id, effective_from, price_per_cm, note, created_by)
     VALUES ($1, $2::date, $3, $4, $5)
     RETURNING id::text, species_id, effective_from, price_per_cm, note, created_at, created_by`,
    [sid, day, input.pricePerCm, input.note?.trim() || null, input.createdBy ?? null]
  )
  const r = rows[0]
  if (!r) throw new Error("Insert failed")
  return rowFromDb(r)
}

/** Rate in display currency units per cm for a species on a date, or null if none. */
export async function getSpeciesPricePerCm(speciesId: string, asOf: Date): Promise<number | null> {
  await ensurePlantSpeciesPricingTable()
  const sid = speciesId.trim()
  if (!sid) return null
  const day = asOf.toISOString().slice(0, 10)
  const row = await queryOne<{ price_per_cm: string }>(
    `SELECT price_per_cm::text
     FROM plant_species_price_per_cm
     WHERE species_id = $1 AND effective_from <= $2::date
     ORDER BY effective_from DESC, created_at DESC
     LIMIT 1`,
    [sid, day]
  )
  if (!row?.price_per_cm) return null
  const n = Number(row.price_per_cm)
  return Number.isFinite(n) ? n : null
}

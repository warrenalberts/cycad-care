import { query, queryOne } from "@/lib/db"
import { ensureSoilMixturesTable } from "@/lib/db-soil-mixtures"
import { getGardenById } from "@/lib/db-gardens"

export type SunExposure =
  | ""
  | "full_sun"
  | "morning_sun"
  | "afternoon_sun"
  | "partial_shade"
  | "shade"

export interface GardenBed {
  id: string
  userId: string
  gardenId: string
  name: string
  soilMixtureId: string | null
  sunExposure: SunExposure
  createdAt: string
}

interface GardenBedRow {
  id: string
  user_id: string
  garden_id: string | null
  name: string
  soil_mixture_id: string | null
  sun_exposure: string
  created_at: string
}

let bedsTableEnsured: Promise<void> | null = null

export async function ensureGardenBedsTable(): Promise<void> {
  if (!bedsTableEnsured) {
    bedsTableEnsured = (async () => {
      await ensureSoilMixturesTable()
      await query(
        `CREATE TABLE IF NOT EXISTS garden_beds (
          id TEXT NOT NULL PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          garden_id TEXT REFERENCES gardens (id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          soil_mixture_id TEXT REFERENCES soil_mixtures (id) ON DELETE SET NULL,
          sun_exposure TEXT NOT NULL DEFAULT '' CHECK (sun_exposure IN ('', 'full_sun', 'morning_sun', 'afternoon_sun', 'partial_shade', 'shade')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`
      )
      await query(
        "ALTER TABLE garden_beds ADD COLUMN IF NOT EXISTS garden_id TEXT REFERENCES gardens (id) ON DELETE CASCADE"
      )
    })()
  }
  await bedsTableEnsured
}

const VALID_SUN: SunExposure[] = ["", "full_sun", "morning_sun", "afternoon_sun", "partial_shade", "shade"]

function toSunExposure(s: string | null | undefined): SunExposure {
  if (s != null && VALID_SUN.includes(s as SunExposure)) return s as SunExposure
  return ""
}

function rowToBed(r: GardenBedRow): GardenBed {
  return {
    id: r.id,
    userId: r.user_id,
    gardenId: r.garden_id ?? "",
    name: r.name,
    soilMixtureId: r.soil_mixture_id ?? null,
    sunExposure: toSunExposure(r.sun_exposure),
    createdAt: r.created_at,
  }
}

/** Returns all beds for the user (every garden). */
export async function getGardenBedsByUser(userId: string): Promise<GardenBed[]> {
  await ensureGardenBedsTable()
  const { rows } = await query<GardenBedRow>(
    "SELECT id, user_id, garden_id, name, soil_mixture_id, sun_exposure, created_at FROM garden_beds WHERE user_id = $1 ORDER BY name ASC",
    [userId]
  )
  return rows.map(rowToBed)
}

/** Returns beds for a specific garden. Verifies the garden belongs to the user. */
export async function getGardenBedsByGarden(userId: string, gardenId: string): Promise<GardenBed[]> {
  await ensureGardenBedsTable()
  const garden = await getGardenById(userId, gardenId)
  if (!garden) return []
  const { rows } = await query<GardenBedRow>(
    "SELECT id, user_id, garden_id, name, soil_mixture_id, sun_exposure, created_at FROM garden_beds WHERE user_id = $1 AND garden_id = $2 ORDER BY name ASC",
    [userId, gardenId]
  )
  return rows.map(rowToBed)
}

export async function getGardenBedById(id: string, userId: string): Promise<GardenBed | null> {
  await ensureGardenBedsTable()
  const row = await queryOne<GardenBedRow>(
    "SELECT id, user_id, garden_id, name, soil_mixture_id, sun_exposure, created_at FROM garden_beds WHERE id = $1 AND user_id = $2",
    [id, userId]
  )
  return row ? rowToBed(row) : null
}

function nextId(): string {
  return `bed_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function createGardenBed(params: {
  userId: string
  gardenId: string
  name: string
  soilMixtureId?: string | null
  sunExposure?: SunExposure
}): Promise<GardenBed> {
  await ensureGardenBedsTable()
  const garden = await getGardenById(params.userId, params.gardenId)
  if (!garden) throw new Error("Garden not found or access denied")
  const id = nextId()
  const sunExposure = params.sunExposure != null ? toSunExposure(params.sunExposure) : ""
  await query(
    "INSERT INTO garden_beds (id, user_id, garden_id, name, soil_mixture_id, sun_exposure) VALUES ($1, $2, $3, $4, $5, $6)",
    [
      id,
      params.userId,
      params.gardenId,
      params.name.trim(),
      params.soilMixtureId?.trim() || null,
      sunExposure,
    ]
  )
  const created = await getGardenBedById(id, params.userId)
  if (!created) throw new Error("Failed to read created bed")
  return created
}

export async function updateGardenBed(
  id: string,
  userId: string,
  updates: { name?: string; soilMixtureId?: string | null; sunExposure?: SunExposure }
): Promise<GardenBed | null> {
  const current = await getGardenBedById(id, userId)
  if (!current) return null
  const name = updates.name !== undefined ? updates.name.trim() : current.name
  const soilMixtureId = updates.soilMixtureId !== undefined ? (updates.soilMixtureId?.trim() || null) : current.soilMixtureId
  const sunExposure = updates.sunExposure !== undefined ? toSunExposure(updates.sunExposure) : current.sunExposure
  await query(
    "UPDATE garden_beds SET name = $1, soil_mixture_id = $2, sun_exposure = $3 WHERE id = $4 AND user_id = $5",
    [name, soilMixtureId, sunExposure, id, userId]
  )
  return getGardenBedById(id, userId)
}

export async function deleteGardenBed(id: string, userId: string): Promise<boolean> {
  const { rowCount } = await query(
    "DELETE FROM garden_beds WHERE id = $1 AND user_id = $2",
    [id, userId]
  )
  return (rowCount ?? 0) > 0
}

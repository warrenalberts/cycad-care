import { query, queryOne } from "@/lib/db"

export interface GardenPosition {
  plantId: string
  x: number
  y: number
  zoneLabel: string
}

export interface Garden {
  id: string
  userId: string
  name: string
  width: number
  height: number
  plantPositions: GardenPosition[]
  /** Optional aerial/overhead image URL (e.g. data URL) used as map background */
  backgroundImageUrl?: string | null
}

let backgroundImageColumnEnsured: Promise<void> | null = null

async function ensureBackgroundImageColumn(): Promise<void> {
  if (!backgroundImageColumnEnsured) {
    backgroundImageColumnEnsured = query(
      "ALTER TABLE gardens ADD COLUMN IF NOT EXISTS background_image_url TEXT"
    ).then(() => {})
  }
  await backgroundImageColumnEnsured
}

async function nextGardenId(): Promise<string> {
  const { rows } = await query<{ max: string }>(
    "SELECT COALESCE(MAX(id::text), '0') AS max FROM gardens WHERE id ~ '^[0-9]+$'"
  )
  const max = parseInt(rows[0]?.max ?? "0", 10)
  return String(Number.isNaN(max) ? 1 : max + 1)
}

export async function getGardensByUser(userId: string): Promise<Garden[]> {
  await ensureBackgroundImageColumn()
  const { rows } = await query<{ id: string; user_id: string; name: string; width: number; height: number; background_image_url: string | null }>(
    "SELECT id, user_id, name, width, height, background_image_url FROM gardens WHERE user_id = $1 ORDER BY id",
    [userId]
  )
  const positionsByGarden = await query<{ garden_id: string; plant_id: string; x: number; y: number; zone_label: string }>(
    "SELECT garden_id, plant_id, x, y, zone_label FROM garden_plant_positions WHERE garden_id = ANY($1)",
    [rows.map((r) => r.id)]
  )
  const posMap = new Map<string, GardenPosition[]>()
  for (const p of positionsByGarden.rows) {
    const list = posMap.get(p.garden_id) ?? []
    list.push({ plantId: p.plant_id, x: p.x, y: p.y, zoneLabel: p.zone_label })
    posMap.set(p.garden_id, list)
  }
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    name: r.name,
    width: r.width,
    height: r.height,
    plantPositions: posMap.get(r.id) ?? [],
    backgroundImageUrl: r.background_image_url ?? undefined,
  }))
}

export async function getGardenById(userId: string, gardenId: string): Promise<Garden | null> {
  await ensureBackgroundImageColumn()
  const garden = await queryOne<{ id: string; user_id: string; name: string; width: number; height: number; background_image_url: string | null }>(
    "SELECT id, user_id, name, width, height, background_image_url FROM gardens WHERE id = $1 AND user_id = $2",
    [gardenId, userId]
  )
  if (!garden) return null
  const { rows: positions } = await query<{ plant_id: string; x: number; y: number; zone_label: string }>(
    "SELECT plant_id, x, y, zone_label FROM garden_plant_positions WHERE garden_id = $1",
    [gardenId]
  )
  return {
    id: garden.id,
    userId: garden.user_id,
    name: garden.name,
    width: garden.width,
    height: garden.height,
    plantPositions: positions.map((p) => ({ plantId: p.plant_id, x: p.x, y: p.y, zoneLabel: p.zone_label })),
    backgroundImageUrl: garden.background_image_url ?? undefined,
  }
}

export async function createGarden(
  userId: string,
  params: { name: string; width: number; height: number }
): Promise<Garden> {
  const id = await nextGardenId()
  await query(
    "INSERT INTO gardens (id, user_id, name, width, height) VALUES ($1, $2, $3, $4, $5)",
    [id, userId, params.name, params.width, params.height]
  )
  const g = await getGardenById(userId, id)
  if (!g) throw new Error("Failed to read created garden")
  return g
}

export async function updateGarden(
  userId: string,
  gardenId: string,
  updates: { name?: string; width?: number; height?: number; plantPositions?: GardenPosition[]; backgroundImageUrl?: string | null }
): Promise<Garden | null> {
  const current = await getGardenById(userId, gardenId)
  if (!current) return null

  await ensureBackgroundImageColumn()

  let name = current.name
  let width = current.width
  let height = current.height
  let backgroundImageUrl: string | null = current.backgroundImageUrl ?? null
  if (updates.name !== undefined) name = updates.name.trim()
  if (updates.width !== undefined && updates.width >= 200) width = updates.width
  if (updates.height !== undefined && updates.height >= 200) height = updates.height
  if (updates.backgroundImageUrl !== undefined) backgroundImageUrl = updates.backgroundImageUrl === "" ? null : updates.backgroundImageUrl

  await query(
    "UPDATE gardens SET name = $1, width = $2, height = $3, background_image_url = $4 WHERE id = $5 AND user_id = $6",
    [name, width, height, backgroundImageUrl, gardenId, userId]
  )

  if (updates.plantPositions !== undefined) {
    await query("DELETE FROM garden_plant_positions WHERE garden_id = $1", [gardenId])
    for (let i = 0; i < updates.plantPositions.length; i++) {
      const p = updates.plantPositions[i]
      await query(
        "INSERT INTO garden_plant_positions (garden_id, plant_id, x, y, zone_label) VALUES ($1, $2, $3, $4, $5)",
        [gardenId, p.plantId, p.x, p.y, p.zoneLabel ?? String(i + 1)]
      )
    }
  }

  return getGardenById(userId, gardenId)
}

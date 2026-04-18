import { query, queryOne } from "@/lib/db"
import { getSystemConfig } from "@/lib/db-system-config"
import { ensureSeedBankTable } from "@/lib/db-seed-bank"

/**
 * Bind value for Postgres `DATE` columns.
 * - Rejects `''` (forms send empty string for optional dates).
 * - `node-pg` often returns `DATE` as a JS `Date`; `String(date)` becomes `"... GMT+0200"` which Postgres rejects.
 */
function pgDateParam(v: string | number | Date | undefined | null): string | null {
  if (v === undefined || v === null) return null
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10)
  }
  const t = String(v).trim()
  if (!t.length) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  const parsed = new Date(t)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10)
}

/** Normalize `growth_records[].date` to `YYYY-MM-DD` (handles `Date` from driver / bad strings). */
function normalizeGrowthRecordsDates(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return []
  return raw.map((rec) => {
    if (rec == null || typeof rec !== "object") return rec
    const o = rec as Record<string, unknown>
    if (!("date" in o)) return rec
    const ymd = pgDateParam(o.date as string | Date | null | undefined)
    return ymd ? { ...o, date: ymd } : rec
  })
}

export interface PlantRow {
  id: string
  user_id: string
  garden_id: string | null
  name: string
  species: string
  images: unknown
  status: string
  location: string
  date_planted: string | null
  last_watered: string | null
  watering_schedule: string
  sunlight: string
  height: string
  width: string
  category: string
  source: string | null
  purchase_date: string | null
  purchase_price: string | null
  market_value: string | null
  for_sale: boolean
  sale_visibility: string | null
  offspring: unknown
  events: unknown
  documents: unknown
  growth_records: unknown
  flowering_records: unknown
  leaf_sprout_records: unknown
  history: unknown
  historic_photos: unknown
  primary_image_index: number | null
  notes_records?: unknown
  created_at: string
  accession?: string | null
  germinated_from_seed_bank_entry_id?: string | null
  vegetative_parent_plant_id?: string | null
  vegetative_offshoot_type_id?: string | null
  vegetated_detached_at?: string | null
  clonal_lineage_root_plant_id?: string | null
}

export interface PlantRecord {
  id: string
  userId: string
  gardenId?: string
  name: string
  species: string
  images: string[]
  status: string
  location: string
  datePlanted: string
  lastWatered: string
  wateringSchedule: string
  sunlight: string
  height: string
  width: string
  category: string
  source?: string
  purchaseDate?: string
  purchasePrice?: number
  marketValue?: number
  forSale?: boolean
  saleVisibility?: string
  offspring?: unknown[]
  events?: unknown[]
  documents?: unknown[]
  growthRecords?: unknown[]
  floweringRecords?: unknown[]
  leafSproutRecords?: unknown[]
  history?: unknown[]
  historicPhotos?: unknown[]
  primaryImageIndex?: number
  notesRecords?: { id: string; date: string; content: string }[]
  /** Normalized list of images with upload date and optional note; derived from images column */
  imageRecords?: { url: string; uploadedAt: string; note?: string }[]
  accession?: string
  germinatedFromSeedBankEntryId?: string
  vegetativeParentPlantId?: string
  vegetativeOffshootTypeId?: string
  vegetatedDetachedAt?: string
  clonalLineageRootPlantId?: string
  [key: string]: unknown
}

function normalizeImageRecords(raw: unknown): { url: string; uploadedAt: string; note?: string }[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    if (typeof item === "string") return { url: item, uploadedAt: "" }
    if (item != null && typeof item === "object" && "url" in item && typeof (item as { url: unknown }).url === "string") {
      const o = item as { url: string; uploadedAt?: string; note?: string }
      return {
        url: o.url,
        uploadedAt: typeof o.uploadedAt === "string" ? o.uploadedAt : "",
        note: typeof o.note === "string" ? o.note : undefined,
      }
    }
    return { url: "", uploadedAt: "" }
  }).filter((r) => r.url.length > 0)
}

function rowToPlant(r: PlantRow): PlantRecord {
  const imageRecords = normalizeImageRecords(r.images)
  return {
    id: r.id,
    userId: r.user_id,
    gardenId: r.garden_id ?? undefined,
    name: r.name,
    species: r.species,
    images: imageRecords.map((rec) => rec.url),
    imageRecords,
    status: r.status,
    location: r.location,
    datePlanted: pgDateParam(r.date_planted as string | Date | null | undefined) ?? "",
    lastWatered: pgDateParam(r.last_watered as string | Date | null | undefined) ?? "",
    wateringSchedule: r.watering_schedule,
    sunlight: r.sunlight,
    height: r.height,
    width: r.width ?? "",
    category: r.category,
    source: r.source ?? undefined,
    purchaseDate: pgDateParam(r.purchase_date as string | Date | null | undefined) ?? undefined,
    purchasePrice: r.purchase_price != null ? Number(r.purchase_price) : undefined,
    marketValue: r.market_value != null ? Number(r.market_value) : undefined,
    forSale: r.for_sale,
    saleVisibility: r.sale_visibility ?? undefined,
    offspring: Array.isArray(r.offspring) ? r.offspring : [],
    events: Array.isArray(r.events) ? r.events : [],
    documents: Array.isArray(r.documents) ? r.documents : [],
    growthRecords: normalizeGrowthRecordsDates(r.growth_records),
    floweringRecords: Array.isArray(r.flowering_records) ? r.flowering_records : [],
    leafSproutRecords: Array.isArray(r.leaf_sprout_records) ? r.leaf_sprout_records : [],
    history: Array.isArray(r.history) ? r.history : [],
    historicPhotos: Array.isArray(r.historic_photos) ? r.historic_photos : [],
    primaryImageIndex: typeof r.primary_image_index === "number" ? r.primary_image_index : 0,
    notesRecords: Array.isArray((r as PlantRow & { notes_records?: unknown }).notes_records)
      ? (r as PlantRow & { notes_records: { id: string; date: string; content: string }[] }).notes_records
      : [],
    accession: r.accession?.trim() || undefined,
    germinatedFromSeedBankEntryId: r.germinated_from_seed_bank_entry_id?.trim() || undefined,
    vegetativeParentPlantId: r.vegetative_parent_plant_id?.trim() || undefined,
    vegetativeOffshootTypeId: r.vegetative_offshoot_type_id?.trim() || undefined,
    vegetatedDetachedAt: pgDateParam(r.vegetated_detached_at as string | Date | null | undefined) ?? undefined,
    clonalLineageRootPlantId: r.clonal_lineage_root_plant_id?.trim() || undefined,
  }
}

let plantLineageColumnsEnsured: Promise<void> | null = null

/** Adds germplasm / lineage columns on plants (idempotent). */
export async function ensurePlantLineageColumns(): Promise<void> {
  if (!plantLineageColumnsEnsured) {
    plantLineageColumnsEnsured = (async () => {
      await ensureSeedBankTable()
      await query("ALTER TABLE plants ADD COLUMN IF NOT EXISTS accession TEXT")
      await query(
        "ALTER TABLE plants ADD COLUMN IF NOT EXISTS germinated_from_seed_bank_entry_id TEXT REFERENCES seed_bank_entries (id) ON DELETE SET NULL"
      )
      await query(
        "ALTER TABLE plants ADD COLUMN IF NOT EXISTS vegetative_parent_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL"
      )
      await query("ALTER TABLE plants ADD COLUMN IF NOT EXISTS vegetative_offshoot_type_id TEXT")
      await query("ALTER TABLE plants ADD COLUMN IF NOT EXISTS vegetated_detached_at DATE")
      await query(
        "ALTER TABLE plants ADD COLUMN IF NOT EXISTS clonal_lineage_root_plant_id TEXT REFERENCES plants (id) ON DELETE SET NULL"
      )
      await query(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_plants_user_accession ON plants (user_id, accession) WHERE accession IS NOT NULL AND accession <> ''"
      )
    })()
  }
  await plantLineageColumnsEnsured
}

const PLANT_LINEAGE_SELECT = `, accession, germinated_from_seed_bank_entry_id, vegetative_parent_plant_id, vegetative_offshoot_type_id, vegetated_detached_at, clonal_lineage_root_plant_id`

/** Next accession in {prefix}-NNNN form for this user (unique per user). Prefix from admin germplasm settings unless overridden. */
export async function allocateNextPlantAccession(userId: string, prefixOverride?: string): Promise<string> {
  await ensurePlantLineageColumns()
  let prefix = prefixOverride?.trim()
  if (!prefix) {
    const cfg = await getSystemConfig()
    prefix = cfg.germplasmSettings.plantAccessionPrefix
  }
  const esc = prefix.replace(/[^A-Za-z0-9]/g, "") || "GT"
  const pat = `^${esc}-([0-9]+)$`
  const { rows } = await query<{ maxn: number | null }>(
    `SELECT MAX((regexp_match(p.accession, $2))[1]::int) AS maxn
     FROM plants p WHERE p.user_id = $1 AND p.accession ~ $2`,
    [userId, pat]
  )
  const n = (rows[0]?.maxn ?? 0) + 1
  return `${esc}-${String(n).padStart(4, "0")}`
}

async function resolvePlantAccession(plant: PlantRecord): Promise<string> {
  const manual = typeof plant.accession === "string" && plant.accession.trim()
  if (manual) return plant.accession.trim()
  return allocateNextPlantAccession(plant.userId)
}

let primaryImageIndexColumnEnsured: Promise<void> | null = null

/** Ensures plants.primary_image_index exists (idempotent). Call before using primaryImageIndex. */
export async function ensurePrimaryImageIndexColumn(): Promise<void> {
  if (!primaryImageIndexColumnEnsured) {
    primaryImageIndexColumnEnsured = query(
      "ALTER TABLE plants ADD COLUMN IF NOT EXISTS primary_image_index INTEGER NOT NULL DEFAULT 0"
    ).then(() => {})
  }
  await primaryImageIndexColumnEnsured
}

let notesRecordsColumnEnsured: Promise<void> | null = null

/** Ensures plants.notes_records exists (idempotent). Call before using notesRecords. */
export async function ensureNotesRecordsColumn(): Promise<void> {
  if (!notesRecordsColumnEnsured) {
    notesRecordsColumnEnsured = query(
      "ALTER TABLE plants ADD COLUMN IF NOT EXISTS notes_records JSONB NOT NULL DEFAULT '[]'"
    ).then(() => {})
  }
  await notesRecordsColumnEnsured
}

let widthColumnEnsured: Promise<void> | null = null

/** Ensures plants.width exists (idempotent). */
export async function ensureWidthColumn(): Promise<void> {
  if (!widthColumnEnsured) {
    widthColumnEnsured = query(
      "ALTER TABLE plants ADD COLUMN IF NOT EXISTS width TEXT NOT NULL DEFAULT ''"
    ).then(() => {})
  }
  await widthColumnEnsured
}

async function nextPlantId(): Promise<string> {
  const { rows } = await query<{ max: string }>(
    "SELECT COALESCE(MAX(id::text), '0') AS max FROM plants WHERE id ~ '^[0-9]+$'"
  )
  const max = parseInt(rows[0]?.max ?? "0", 10)
  return String(Number.isNaN(max) ? 1 : max + 1)
}

export async function getPlantsByUser(userId: string, gardenId?: string): Promise<PlantRecord[]> {
  await ensurePlantLineageColumns()
  await ensurePrimaryImageIndexColumn()
  await ensureNotesRecordsColumn()
  await ensureWidthColumn()
  let text = `SELECT id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered,
    watering_schedule, sunlight, height, COALESCE(width, '') AS width, category, source, purchase_date, purchase_price, market_value,
    for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records,
    history, historic_photos, COALESCE(primary_image_index, 0) AS primary_image_index, COALESCE(notes_records, '[]'::jsonb) AS notes_records, created_at
    ${PLANT_LINEAGE_SELECT} FROM plants WHERE user_id = $1`
  const values: string[] = [userId]
  if (gardenId && gardenId !== "all") {
    text += " AND (garden_id = $2 OR (garden_id IS NULL AND $2 = '1'))"
    values.push(gardenId)
  }
  text += " ORDER BY created_at DESC"
  const { rows } = await query<PlantRow>(text, values)
  return rows.map(rowToPlant)
}

export async function getPlantById(plantId: string, userId: string): Promise<PlantRecord | null> {
  await ensurePlantLineageColumns()
  await ensurePrimaryImageIndexColumn()
  await ensureNotesRecordsColumn()
  await ensureWidthColumn()
  const row = await queryOne<PlantRow>(
    `SELECT id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered,
     watering_schedule, sunlight, height, COALESCE(width, '') AS width, category, source, purchase_date, purchase_price, market_value,
     for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records,
     history, historic_photos, COALESCE(primary_image_index, 0) AS primary_image_index, COALESCE(notes_records, '[]'::jsonb) AS notes_records, created_at
     ${PLANT_LINEAGE_SELECT} FROM plants WHERE id = $1 AND user_id = $2`,
    [plantId, userId]
  )
  return row ? rowToPlant(row) : null
}

/** Plants registered as vegetative children of this parent (same user). */
export async function listVegetativeChildren(parentPlantId: string, userId: string): Promise<PlantRecord[]> {
  await ensurePlantLineageColumns()
  await ensurePrimaryImageIndexColumn()
  await ensureNotesRecordsColumn()
  await ensureWidthColumn()
  const { rows } = await query<PlantRow>(
    `SELECT id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered,
     watering_schedule, sunlight, height, COALESCE(width, '') AS width, category, source, purchase_date, purchase_price, market_value,
     for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records,
     history, historic_photos, COALESCE(primary_image_index, 0) AS primary_image_index, COALESCE(notes_records, '[]'::jsonb) AS notes_records, created_at
     ${PLANT_LINEAGE_SELECT}
     FROM plants WHERE user_id = $1 AND vegetative_parent_plant_id = $2 ORDER BY created_at ASC`,
    [userId, parentPlantId]
  )
  return rows.map(rowToPlant)
}

/** Suggested accession for a new offset: `{parentAccession}-O{n+1}` among existing siblings. */
export async function allocateNextOffsetAccession(
  userId: string,
  parentPlantId: string,
  parentAccession: string
): Promise<string> {
  const children = await listVegetativeChildren(parentPlantId, userId)
  const escaped = parentAccession.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const re = new RegExp(`^${escaped}-O(\\d+)$`)
  let max = 0
  for (const c of children) {
    const acc = c.accession?.trim()
    if (!acc) continue
    const m = acc.match(re)
    if (m) max = Math.max(max, parseInt(m[1], 10))
  }
  return `${parentAccession}-O${max + 1}`
}

export async function createPlant(plant: PlantRecord): Promise<PlantRecord> {
  const idStr = plant.id != null ? String(plant.id) : ""
  const id = idStr && /^[0-9]+$/.test(idStr) ? idStr : await nextPlantId()
  const insertImageRecords = Array.isArray(plant.imageRecords) && plant.imageRecords.length > 0
    ? plant.imageRecords
    : (Array.isArray(plant.images) ? (plant.images as string[]).map((url) => ({ url, uploadedAt: "" })) : [])
  await ensureWidthColumn()
  await ensurePlantLineageColumns()
  const accession = await resolvePlantAccession({ ...plant, userId: plant.userId })
  const germinatedFrom = plant.germinatedFromSeedBankEntryId?.trim() || null
  const vegParent = plant.vegetativeParentPlantId?.trim() || null
  const vegType = plant.vegetativeOffshootTypeId?.trim() || null
  const vegDetached = pgDateParam(plant.vegetatedDetachedAt as string | Date | null | undefined)
  const clonalRoot = plant.clonalLineageRootPlantId?.trim() || null
  await ensureNotesRecordsColumn()
  const notesRecordsJson = JSON.stringify(Array.isArray(plant.notesRecords) ? plant.notesRecords : [])
  await query(
    `INSERT INTO plants (
      id, user_id, garden_id, name, species, images, status, location, date_planted, last_watered,
      watering_schedule, sunlight, height, width, category, source, purchase_date, purchase_price, market_value,
      for_sale, sale_visibility, offspring, events, documents, growth_records, flowering_records, leaf_sprout_records,
      history, historic_photos, notes_records,
      accession, germinated_from_seed_bank_entry_id, vegetative_parent_plant_id, vegetative_offshoot_type_id, vegetated_detached_at, clonal_lineage_root_plant_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36)`,
    [
      id,
      plant.userId,
      plant.gardenId ?? null,
      plant.name ?? "",
      plant.species ?? "",
      JSON.stringify(insertImageRecords),
      plant.status ?? "",
      plant.location ?? "",
      pgDateParam(plant.datePlanted),
      pgDateParam(plant.lastWatered),
      plant.wateringSchedule ?? "",
      plant.sunlight ?? "",
      plant.height ?? "",
      plant.width ?? "",
      plant.category ?? "",
      plant.source ?? null,
      pgDateParam(plant.purchaseDate),
      plant.purchasePrice ?? null,
      plant.marketValue ?? null,
      plant.forSale ?? false,
      plant.saleVisibility ?? null,
      JSON.stringify(plant.offspring ?? []),
      JSON.stringify(plant.events ?? []),
      JSON.stringify(plant.documents ?? []),
      JSON.stringify(plant.growthRecords ?? []),
      JSON.stringify(plant.floweringRecords ?? []),
      JSON.stringify(plant.leafSproutRecords ?? []),
      JSON.stringify(plant.history ?? []),
      JSON.stringify(plant.historicPhotos ?? []),
      notesRecordsJson,
      accession,
      germinatedFrom,
      vegParent,
      vegType,
      vegDetached,
      clonalRoot,
    ]
  )
  const created = await getPlantById(id, plant.userId)
  if (!created) throw new Error("Failed to read created plant")
  return created
}

export async function updatePlant(
  plantId: string,
  userId: string,
  updates: Partial<PlantRecord> & { history?: unknown[]; historicPhotos?: unknown[] }
): Promise<PlantRecord | null> {
  const current = await getPlantById(plantId, userId)
  if (!current) return null

  const merged = { ...current, ...updates }
  await ensureNotesRecordsColumn()
  const notesRecords = Array.isArray(merged.notesRecords) ? merged.notesRecords : (merged as PlantRecord).notesRecords
  const notesRecordsJson = JSON.stringify(notesRecords ?? [])

  const patchHas = (key: string) => Object.prototype.hasOwnProperty.call(updates, key)
  let imageRecordsToStore: { url: string; uploadedAt: string; note?: string }[]
  if (patchHas("imageRecords")) {
    imageRecordsToStore = normalizeImageRecords(updates.imageRecords)
  } else if (patchHas("images")) {
    const urls = Array.isArray(updates.images)
      ? (updates.images as string[]).filter((u): u is string => typeof u === "string" && u.length > 0)
      : []
    const byUrl = new Map((current.imageRecords ?? []).map((r) => [r.url, r]))
    imageRecordsToStore = urls.map((url) => byUrl.get(url) ?? { url, uploadedAt: "" })
  } else {
    imageRecordsToStore =
      current.imageRecords && current.imageRecords.length > 0
        ? current.imageRecords
        : normalizeImageRecords(current.images)
  }

  const primaryRaw =
    typeof merged.primaryImageIndex === "number" && Number.isInteger(merged.primaryImageIndex)
      ? merged.primaryImageIndex
      : 0
  const maxPi = Math.max(0, imageRecordsToStore.length - 1)
  const primaryIndex = imageRecordsToStore.length === 0 ? 0 : Math.min(maxPi, Math.max(0, primaryRaw))

  const imagesJson = JSON.stringify(imageRecordsToStore)
  await ensureWidthColumn()
  await ensurePlantLineageColumns()
  const accession =
    merged.accession !== undefined && merged.accession !== null
      ? String(merged.accession).trim() || null
      : current.accession ?? null
  const germinatedFrom =
    merged.germinatedFromSeedBankEntryId !== undefined
      ? merged.germinatedFromSeedBankEntryId?.trim() || null
      : current.germinatedFromSeedBankEntryId ?? null
  const vegParent =
    merged.vegetativeParentPlantId !== undefined
      ? merged.vegetativeParentPlantId?.trim() || null
      : current.vegetativeParentPlantId ?? null
  const vegType =
    merged.vegetativeOffshootTypeId !== undefined
      ? merged.vegetativeOffshootTypeId?.trim() || null
      : current.vegetativeOffshootTypeId ?? null
  let vegDetached: string | null =
    merged.vegetatedDetachedAt !== undefined
      ? pgDateParam(merged.vegetatedDetachedAt as string | Date | null | undefined)
      : pgDateParam(current.vegetatedDetachedAt as string | Date | null | undefined)
  const clonalRoot =
    merged.clonalLineageRootPlantId !== undefined
      ? merged.clonalLineageRootPlantId?.trim() || null
      : current.clonalLineageRootPlantId ?? null

  /** Patches may set fields to `undefined` (JSON omits keys but client spread can overwrite with undefined); pg rejects undefined bind params. */
  const str = (next: string | undefined | null, cur: string | undefined | null, fallback = "") => {
    if (next !== undefined && next !== null) return String(next)
    if (cur !== undefined && cur !== null) return String(cur)
    return fallback
  }

  await ensurePrimaryImageIndexColumn()
  await query(
    `UPDATE plants SET
      name = $1, species = $2, images = $3, status = $4, location = $5, date_planted = $6, last_watered = $7,
      watering_schedule = $8, sunlight = $9, height = $10, width = $11, category = $12, source = $13,
      purchase_date = $14, purchase_price = $15, market_value = $16, for_sale = $17, sale_visibility = $18,
      offspring = $19, events = $20, documents = $21, growth_records = $22, flowering_records = $23,
      leaf_sprout_records = $24, history = $25, historic_photos = $26, garden_id = $27, primary_image_index = $28,
      notes_records = $29,
      accession = $30, germinated_from_seed_bank_entry_id = $31, vegetative_parent_plant_id = $32,
      vegetative_offshoot_type_id = $33, vegetated_detached_at = $34::date, clonal_lineage_root_plant_id = $35
    WHERE id = $36 AND user_id = $37`,
    [
      str(merged.name, current.name),
      str(merged.species, current.species),
      imagesJson,
      str(merged.status, current.status),
      str(merged.location, current.location),
      pgDateParam(merged.datePlanted),
      pgDateParam(merged.lastWatered),
      str(merged.wateringSchedule, current.wateringSchedule),
      str(merged.sunlight, current.sunlight),
      str(merged.height, current.height),
      str(merged.width, current.width, ""),
      str(merged.category, current.category),
      merged.source ?? null,
      pgDateParam(merged.purchaseDate),
      merged.purchasePrice ?? null,
      merged.marketValue ?? null,
      merged.forSale ?? false,
      merged.saleVisibility ?? null,
      JSON.stringify(merged.offspring ?? []),
      JSON.stringify(merged.events ?? []),
      JSON.stringify(merged.documents ?? []),
      JSON.stringify(merged.growthRecords ?? []),
      JSON.stringify(merged.floweringRecords ?? []),
      JSON.stringify(merged.leafSproutRecords ?? []),
      JSON.stringify(merged.history ?? []),
      JSON.stringify(merged.historicPhotos ?? []),
      merged.gardenId ?? null,
      primaryIndex,
      notesRecordsJson,
      accession,
      germinatedFrom,
      vegParent,
      vegType,
      vegDetached,
      clonalRoot,
      plantId,
      userId,
    ]
  )
  return getPlantById(plantId, userId)
}

/** Get plants for sale visible to viewerUserId (everyone or seller's friends). */
export async function getPlantsForSale(viewerUserId: string): Promise<(PlantRecord & { seller?: { id: string; name: string } })[]> {
  const { rows } = await query<PlantRow & { user_name?: string }>(
    `SELECT p.*, u.name AS user_name FROM plants p
     JOIN users u ON u.id = p.user_id
     WHERE p.for_sale = true AND p.user_id != $1`,
    [viewerUserId]
  )
  const { rows: sellerFriendsRows } = await query<{ user_id: string }>(
    "SELECT user_id FROM friends WHERE friend_id = $1",
    [viewerUserId]
  )
  const sellerIdsWhoHaveViewerAsFriend = new Set(sellerFriendsRows.map((r) => r.user_id))
  const visible = rows.filter((r) => {
    const visibility = r.sale_visibility ?? "friends"
    if (visibility === "everyone") return true
    return sellerIdsWhoHaveViewerAsFriend.has(r.user_id)
  })
  return visible.map((r) => ({
    ...rowToPlant(r),
    seller: { id: r.user_id, name: (r as { user_name?: string }).user_name ?? "Unknown" },
  }))
}

import { query, queryOne } from "@/lib/db"
import {
  createLookupRow,
  deleteAllLookupRowsByOptionId,
  ensureDropdownLookupMigrations,
  getActiveLookups,
  getActiveRowId,
  updateActiveLookupLabel,
  updateLookupRow,
} from "@/lib/db-dropdown-lookups"

export interface IdLabel {
  id: string
  label: string
}

// Plant statuses (effective-dated rows; see lib/db-dropdown-lookups.ts)
export async function getPlantStatuses(asOf: Date = new Date()): Promise<IdLabel[]> {
  return getActiveLookups("plant_statuses", asOf)
}

export async function createPlantStatus(id: string, label: string): Promise<IdLabel> {
  const row = await createLookupRow("plant_statuses", {
    id,
    label,
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: null,
  })
  return { id: row.id, label: row.label }
}

export async function updatePlantStatus(id: string, label: string): Promise<void> {
  const ok = await updateActiveLookupLabel("plant_statuses", id, label.trim(), new Date())
  if (!ok) throw new Error("Status not found")
}

export async function deletePlantStatus(id: string): Promise<boolean> {
  const n = await deleteAllLookupRowsByOptionId("plant_statuses", id)
  return n > 0
}

// Plant categories
export async function getPlantCategories(asOf: Date = new Date()): Promise<IdLabel[]> {
  return getActiveLookups("plant_categories", asOf)
}

export async function createPlantCategory(id: string, label: string): Promise<IdLabel> {
  const row = await createLookupRow("plant_categories", {
    id,
    label,
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: null,
  })
  return { id: row.id, label: row.label }
}

export async function updatePlantCategory(id: string, label: string): Promise<void> {
  const ok = await updateActiveLookupLabel("plant_categories", id, label.trim(), new Date())
  if (!ok) throw new Error("Category not found")
}

export async function deletePlantCategory(id: string): Promise<boolean> {
  const n = await deleteAllLookupRowsByOptionId("plant_categories", id)
  return n > 0
}

// Plant sunlight
export async function getPlantSunlight(asOf: Date = new Date()): Promise<IdLabel[]> {
  return getActiveLookups("plant_sunlight", asOf)
}

export async function createPlantSunlight(id: string, label: string): Promise<IdLabel> {
  const row = await createLookupRow("plant_sunlight", {
    id,
    label,
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: null,
  })
  return { id: row.id, label: row.label }
}

export async function updatePlantSunlight(id: string, label: string): Promise<void> {
  const ok = await updateActiveLookupLabel("plant_sunlight", id, label.trim(), new Date())
  if (!ok) throw new Error("Sunlight option not found")
}

export async function deletePlantSunlight(id: string): Promise<boolean> {
  const n = await deleteAllLookupRowsByOptionId("plant_sunlight", id)
  return n > 0
}

// Plant offshoot types
export async function getPlantOffshootTypes(asOf: Date = new Date()): Promise<IdLabel[]> {
  return getActiveLookups("plant_offshoot_types", asOf)
}

export async function createPlantOffshootType(id: string, label: string): Promise<IdLabel> {
  const row = await createLookupRow("plant_offshoot_types", {
    id,
    label,
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: null,
  })
  return { id: row.id, label: row.label }
}

export async function updatePlantOffshootType(id: string, label: string): Promise<void> {
  const ok = await updateActiveLookupLabel("plant_offshoot_types", id, label.trim(), new Date())
  if (!ok) throw new Error("Offshoot type not found")
}

export async function deletePlantOffshootType(id: string): Promise<boolean> {
  const n = await deleteAllLookupRowsByOptionId("plant_offshoot_types", id)
  return n > 0
}

// Default species seed (used when table is empty so config page always has data)
const DEFAULT_PLANT_SPECIES: IdLabel[] = [
  { id: "solanum-lycopersicum", label: "Solanum lycopersicum" },
  { id: "capsicum-annuum", label: "Capsicum annuum" },
  { id: "ocimum-basilicum", label: "Ocimum basilicum" },
  { id: "petroselinum-crispum", label: "Petroselinum crispum" },
  { id: "rosmarinus-officinalis", label: "Rosmarinus officinalis" },
  { id: "other", label: "Other" },
]

// Plant species
export async function getPlantSpecies(asOf: Date = new Date()): Promise<IdLabel[]> {
  return getActiveLookups("plant_species", asOf)
}

/** If plant_species has no rows, insert default species (idempotent). */
export async function seedPlantSpeciesIfEmpty(): Promise<void> {
  await ensureDropdownLookupMigrations()
  const row = await queryOne<{ c: string }>("SELECT COUNT(*)::text AS c FROM plant_species")
  if (row && Number(row.c) > 0) return
  for (const { id, label } of DEFAULT_PLANT_SPECIES) {
    await query(
      `INSERT INTO plant_species (id, label, effective_from, effective_to)
       SELECT $1, $2, CURRENT_DATE, NULL
       WHERE NOT EXISTS (SELECT 1 FROM plant_species s WHERE s.id = $1)`,
      [id, label]
    )
  }
}

export interface PlantSpeciesAdminRow extends IdLabel {
  rowId: string
  effectiveFrom: string
  effectiveTo: string | null
}

/** Active species option per id as of `asOf`, including row id and validity dates (admin / plant config). */
export async function listPlantSpeciesForAdmin(asOf: Date = new Date()): Promise<PlantSpeciesAdminRow[]> {
  await ensureDropdownLookupMigrations()
  const day = asOf.toISOString().slice(0, 10)
  const { rows } = await query<{
    row_id: string
    id: string
    label: string
    effective_from: Date | string
    effective_to: Date | string | null
  }>(
    `SELECT DISTINCT ON (id) row_id::text AS row_id, id, label, effective_from, effective_to
     FROM plant_species
     WHERE effective_from <= $1::date AND (effective_to IS NULL OR effective_to > $1::date)
     ORDER BY id ASC, effective_from DESC`,
    [day]
  )
  return rows.map((r) => {
    const effFrom =
      r.effective_from instanceof Date
        ? r.effective_from.toISOString().slice(0, 10)
        : String(r.effective_from).slice(0, 10)
    const effTo =
      r.effective_to == null
        ? null
        : r.effective_to instanceof Date
          ? r.effective_to.toISOString().slice(0, 10)
          : String(r.effective_to).slice(0, 10)
    return { id: r.id, label: r.label, rowId: r.row_id, effectiveFrom: effFrom, effectiveTo: effTo }
  })
}

export async function createPlantSpecies(
  id: string,
  label: string,
  opts?: { effectiveFrom?: string; effectiveTo?: string | null }
): Promise<IdLabel> {
  const from = (opts?.effectiveFrom ?? new Date().toISOString().slice(0, 10)).trim().slice(0, 10)
  let to: string | null = null
  if (opts?.effectiveTo != null && String(opts.effectiveTo).trim() !== "") {
    to = String(opts.effectiveTo).trim().slice(0, 10)
  }
  const row = await createLookupRow("plant_species", {
    id,
    label,
    effectiveFrom: from,
    effectiveTo: to,
  })
  return { id: row.id, label: row.label }
}

export async function updatePlantSpecies(
  id: string,
  params: { label: string; effectiveFrom?: string; effectiveTo?: string | null },
  asOf: Date = new Date()
): Promise<void> {
  const rowId = await getActiveRowId("plant_species", id, asOf)
  if (!rowId) throw new Error("Species not found")
  await updateLookupRow("plant_species", rowId, {
    label: params.label.trim(),
    effectiveFrom: params.effectiveFrom,
    effectiveTo: params.effectiveTo,
  })
}

export async function deletePlantSpecies(id: string): Promise<boolean> {
  const n = await deleteAllLookupRowsByOptionId("plant_species", id)
  return n > 0
}

// Dynamic tier: -1 = unlimited; menuItems = which sidebar views this tier can access (admin/tiers always admin-only)
export interface TierDef {
  id: string
  name: string
  maxPlants: number
  maxImagesPerPlant: number
  /** View ids the tier can access: dashboard, garden, tasks, reporting, marketplace, friends, bulk */
  menuItems: string[]
  /** Price amount in currency units (e.g. 99 for R99). 0 or omitted = free tier. */
  amount?: number
  /** Currency code (e.g. ZAR). */
  currency?: string
  /** Billing interval for paid tiers. Empty or omitted = free tier. */
  frequency?: "monthly" | "yearly" | ""
}

export const DEFAULT_TIERS: TierDef[] = [
  { id: "free", name: "Free", maxPlants: 5, maxImagesPerPlant: 1, menuItems: ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds"], amount: 0, currency: "ZAR", frequency: "" },
  { id: "monthly", name: "Monthly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds", "bulk"], amount: 99, currency: "ZAR", frequency: "monthly" },
  { id: "yearly", name: "Yearly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds", "bulk"], amount: 999, currency: "ZAR", frequency: "yearly" },
]

// Legacy shape (for migration from old tier_limits object)
interface LegacyTierLimits {
  free?: { maxPlants?: number; maxImagesPerPlant?: number }
  monthly?: { maxPlants?: number; maxImagesPerPlant?: number }
  yearly?: { maxPlants?: number; maxImagesPerPlant?: number }
}

function migrateTierLimits(raw: unknown): TierDef[] {
  if (Array.isArray(raw) && raw.length > 0 && raw.every((t) => t && typeof t.id === "string")) {
    return raw.map((t: TierDef) => {
      const def = DEFAULT_TIERS.find((d) => d.id === t.id)
      const rawAmount = (t as TierDef).amount
      const amount =
        typeof rawAmount === "number" && rawAmount >= 0
          ? rawAmount
          : (Number(rawAmount) || (def?.amount ?? 0))
      const rawFreq = (t as TierDef).frequency
      const frequency = rawFreq === "monthly" || rawFreq === "yearly" ? rawFreq : (def?.frequency ?? "")
      return {
        id: String(t.id),
        name: String(t.name ?? t.id),
        maxPlants: typeof t.maxPlants === "number" ? t.maxPlants : -1,
        maxImagesPerPlant: typeof t.maxImagesPerPlant === "number" ? t.maxImagesPerPlant : -1,
        menuItems: Array.isArray(t.menuItems) ? t.menuItems.filter((v) => typeof v === "string") : (def ?? DEFAULT_TIERS[0]!).menuItems,
        amount,
        currency: typeof (t as TierDef).currency === "string" && (t as TierDef).currency?.trim() ? (t as TierDef).currency?.trim() : (def?.currency ?? "ZAR"),
        frequency,
      }
    })
  }
  const leg = raw as LegacyTierLimits | undefined
  if (leg && typeof leg === "object") {
    return DEFAULT_TIERS.map((d) => ({
      id: d.id,
      name: d.name,
      maxPlants: (leg[d.id as keyof LegacyTierLimits] as { maxPlants?: number } | undefined)?.maxPlants ?? d.maxPlants,
      maxImagesPerPlant: (leg[d.id as keyof LegacyTierLimits] as { maxImagesPerPlant?: number } | undefined)?.maxImagesPerPlant ?? d.maxImagesPerPlant,
      menuItems: d.menuItems,
      amount: d.amount ?? 0,
      currency: d.currency ?? "ZAR",
      frequency: d.frequency ?? "",
    }))
  }
  return DEFAULT_TIERS
}

// Site config (single row id=1)
export interface SmtpConfig {
  enabled?: boolean
  useTls?: boolean
  username?: string
  fromEmail?: string
  password?: string
  host?: string
  port?: number
}

export interface SiteConfigRow {
  branding: { appName?: string; tagline?: string; appIconKey?: string }
  payment_gateway: Record<string, unknown>
  tier_limits: TierDef[]
  smtp?: SmtpConfig
}

const DEFAULT_TIER_LIMITS_JSON = JSON.stringify(DEFAULT_TIERS)
const DEFAULT_SMTP_JSON = JSON.stringify({ enabled: false, useTls: true, username: "", fromEmail: "", host: "", port: 587 })

let tierLimitsColumnEnsured: Promise<void> | null = null
let smtpColumnEnsured: Promise<void> | null = null

/** Escape a string for use inside SQL single-quoted literal (double single quotes). */
function escapeSqlLiteral(s: string): string {
  return s.replace(/'/g, "''")
}

function ensureTierLimitsColumn(): Promise<void> {
  if (!tierLimitsColumnEnsured) {
    const literal = escapeSqlLiteral(DEFAULT_TIER_LIMITS_JSON)
    tierLimitsColumnEnsured = query(
      `ALTER TABLE site_config ADD COLUMN IF NOT EXISTS tier_limits JSONB NOT NULL DEFAULT '${literal}'::jsonb`
    ).then(() => {})
  }
  return tierLimitsColumnEnsured
}

function ensureSmtpColumn(): Promise<void> {
  if (!smtpColumnEnsured) {
    const literal = escapeSqlLiteral(DEFAULT_SMTP_JSON)
    smtpColumnEnsured = query(
      `ALTER TABLE site_config ADD COLUMN IF NOT EXISTS smtp JSONB NOT NULL DEFAULT '${literal}'::jsonb`
    ).then(() => {})
  }
  return smtpColumnEnsured
}

function isTierLimitsMissingError(err: unknown): boolean {
  const msg = typeof (err as { message?: string })?.message === "string" ? (err as { message: string }).message : ""
  return /tier_limits.*does not exist|column.*tier_limits/i.test(msg)
}

function isSmtpMissingError(err: unknown): boolean {
  const msg = typeof (err as { message?: string })?.message === "string" ? (err as { message: string }).message : ""
  return /smtp.*does not exist|column.*smtp/i.test(msg)
}

export async function getSiteConfig(): Promise<SiteConfigRow | null> {
  try {
    await ensureTierLimitsColumn()
    await ensureSmtpColumn()
  } catch {
    // ALTER may fail (e.g. permission); continue and try SELECT
  }
  try {
    const row = await queryOne<{ branding: unknown; payment_gateway: unknown; tier_limits: unknown; smtp?: unknown }>(
      "SELECT branding, payment_gateway, COALESCE(tier_limits, $1::jsonb) AS tier_limits, COALESCE(smtp, $2::jsonb) AS smtp FROM site_config WHERE id = 1",
      [DEFAULT_TIER_LIMITS_JSON, DEFAULT_SMTP_JSON]
    )
    if (!row) return null
    const tier_limits = migrateTierLimits(row.tier_limits)
    return {
      branding: (row.branding as SiteConfigRow["branding"]) ?? {},
      payment_gateway: (row.payment_gateway as Record<string, unknown>) ?? {},
      tier_limits,
      smtp: (row.smtp as SmtpConfig | undefined) ?? {},
    }
  } catch (err) {
    if (!isTierLimitsMissingError(err)) throw err
    const row = await queryOne<{ branding: unknown; payment_gateway: unknown }>(
      "SELECT branding, payment_gateway FROM site_config WHERE id = 1"
    )
    if (!row) return null
    return {
      branding: (row.branding as SiteConfigRow["branding"]) ?? {},
      payment_gateway: (row.payment_gateway as Record<string, unknown>) ?? {},
      tier_limits: DEFAULT_TIERS,
      smtp: {},
    }
  }
}

export async function updateSiteConfig(updates: {
  branding?: { appName?: string; tagline?: string; appIconKey?: string }
  payment_gateway?: Record<string, unknown>
  tier_limits?: TierDef[]
  smtp?: SmtpConfig
}): Promise<SiteConfigRow> {
  const current = await getSiteConfig()
  const branding = updates.branding && current
    ? { ...current.branding, ...updates.branding }
    : (current?.branding ?? { appName: "GreenThumb", tagline: "Garden Portal", appIconKey: "Leaf" })
  const payment_gateway = updates.payment_gateway && current
    ? { ...current.payment_gateway, ...updates.payment_gateway }
    : (current?.payment_gateway ?? {})
  const tier_limits = updates.tier_limits ?? current?.tier_limits ?? DEFAULT_TIERS
  const smtp =
    updates.smtp !== undefined
      ? { ...(current?.smtp ?? {}), ...updates.smtp }
      : (current?.smtp ?? {})

  const savingTierLimits = updates.tier_limits !== undefined
  try {
    await ensureTierLimitsColumn()
    await ensureSmtpColumn()
  } catch (alterErr) {
    if (savingTierLimits) throw alterErr
    // ignore ALTER errors when not saving tiers; fallback UPDATE may still work
  }
  if (!current) {
    try {
      await query(
        `INSERT INTO site_config (id, branding, payment_gateway) VALUES (1, $1, $2)
         ON CONFLICT (id) DO UPDATE SET branding = EXCLUDED.branding, payment_gateway = EXCLUDED.payment_gateway`,
        [JSON.stringify(branding), JSON.stringify(payment_gateway)]
      )
    } catch {
      // table may have extra required columns; continue to UPDATE
    }
  }
  try {
    const { rowCount } = await query(
      `UPDATE site_config SET branding = $1, payment_gateway = $2, tier_limits = $3, smtp = $4 WHERE id = 1`,
      [JSON.stringify(branding), JSON.stringify(payment_gateway), JSON.stringify(tier_limits), JSON.stringify(smtp)]
    )
    if (savingTierLimits && (rowCount === 0 || rowCount === undefined)) {
      await query(
        `INSERT INTO site_config (id, branding, payment_gateway) VALUES (1, $1, $2)
         ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify(branding), JSON.stringify(payment_gateway)]
      )
      await query(
        `UPDATE site_config SET branding = $1, payment_gateway = $2, tier_limits = $3, smtp = $4 WHERE id = 1`,
        [JSON.stringify(branding), JSON.stringify(payment_gateway), JSON.stringify(tier_limits), JSON.stringify(smtp)]
      )
    }
  } catch (err) {
    if (isTierLimitsMissingError(err)) {
      if (savingTierLimits) {
        throw new Error(
          "tier_limits column is missing. Run: psql $DATABASE_URL -f schema/002_tier_limits.sql"
        )
      }
      try {
        await query(
          `UPDATE site_config SET branding = $1, payment_gateway = $2, smtp = $3 WHERE id = 1`,
          [JSON.stringify(branding), JSON.stringify(payment_gateway), JSON.stringify(smtp)]
        )
      } catch (err2) {
        if (isSmtpMissingError(err2)) {
          await query(
            `UPDATE site_config SET branding = $1, payment_gateway = $2 WHERE id = 1`,
            [JSON.stringify(branding), JSON.stringify(payment_gateway)]
          )
        } else {
          throw err2
        }
      }
    } else if (isSmtpMissingError(err)) {
      await query(
        `UPDATE site_config SET branding = $1, payment_gateway = $2, tier_limits = $3 WHERE id = 1`,
        [JSON.stringify(branding), JSON.stringify(payment_gateway), JSON.stringify(tier_limits)]
      )
    } else {
      throw err
    }
  }
  return { branding, payment_gateway, tier_limits, smtp }
}

/** Resolve tier by plan id (user's billing.plan). Returns first tier if not found. */
export function getTierFromPlan(tiers: TierDef[], planId: string): TierDef {
  const t = tiers.find((x) => x.id === planId)
  return t ?? tiers[0] ?? DEFAULT_TIERS[0]!
}

// Plant event types
export interface PlantEventTypeRow {
  id: string
  label: string
  fields: string[]
}

export async function getPlantEventTypes(): Promise<PlantEventTypeRow[]> {
  const { rows } = await query<{ id: string; label: string; fields: unknown }>(
    "SELECT id, label, fields FROM plant_event_types ORDER BY id"
  )
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    fields: Array.isArray(r.fields) ? (r.fields as string[]) : [],
  }))
}

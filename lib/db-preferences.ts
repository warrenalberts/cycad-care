import { query, queryOne } from "@/lib/db"
import { normalizeColorScheme, type ColorSchemeId } from "@/lib/color-schemes"

export type UnitPreference = "metric" | "imperial"
/** ISO 4217 code; allowed values come from site `user_settings.availableCurrencies`. */
export type CurrencyPreference = string

export interface UserPreferencesRow {
  user_id: string
  unit: UnitPreference
  currency: string
  color_scheme: ColorSchemeId
}

const DEFAULTS: UserPreferencesRow = {
  user_id: "",
  unit: "metric",
  currency: "USD",
  color_scheme: "default",
}

/** Thrown when `color_scheme` is missing in DB but a non-default scheme was requested. */
export class PreferencesSchemaError extends Error {
  readonly statusCode = 503
  constructor(message: string) {
    super(message)
    this.name = "PreferencesSchemaError"
  }
}

function pgErrorCode(e: unknown): string | undefined {
  if (e != null && typeof e === "object" && "code" in e) {
    return String((e as { code: unknown }).code)
  }
  return undefined
}

function isMissingColorSchemeColumnError(e: unknown): boolean {
  if (pgErrorCode(e) !== "42703") return false
  const msg = e instanceof Error ? e.message : String(e)
  return msg.includes("color_scheme")
}

/**
 * null = not yet determined (probe with real SQL).
 * true = column exists (SELECT / UPSERT with color_scheme works).
 * false = column missing (use legacy 3-column SQL only).
 */
let colorSchemeSupport: boolean | null = null

export function resetPreferencesSchemaCache() {
  colorSchemeSupport = null
}

export async function getPreferences(userId: string): Promise<{
  unit: UnitPreference
  currency: string
  colorScheme: ColorSchemeId
}> {
  if (colorSchemeSupport === false) {
    const row = await queryOne<{ unit: string; currency: string }>(
      "SELECT unit, currency FROM user_preferences WHERE user_id = $1",
      [userId]
    )
    if (!row) {
      return { unit: DEFAULTS.unit, currency: DEFAULTS.currency, colorScheme: DEFAULTS.color_scheme }
    }
    return {
      unit: row.unit as UnitPreference,
      currency: row.currency || DEFAULTS.currency,
      colorScheme: "default",
    }
  }

  if (colorSchemeSupport === true) {
    const row = await queryOne<{ unit: string; currency: string; color_scheme?: string | null }>(
      "SELECT unit, currency, color_scheme FROM user_preferences WHERE user_id = $1",
      [userId]
    )
    if (!row) {
      return { unit: DEFAULTS.unit, currency: DEFAULTS.currency, colorScheme: DEFAULTS.color_scheme }
    }
    return {
      unit: row.unit as UnitPreference,
      currency: row.currency || DEFAULTS.currency,
      colorScheme: normalizeColorScheme(row.color_scheme),
    }
  }

  try {
    const row = await queryOne<{ unit: string; currency: string; color_scheme?: string | null }>(
      "SELECT unit, currency, color_scheme FROM user_preferences WHERE user_id = $1",
      [userId]
    )
    colorSchemeSupport = true
    if (!row) {
      return { unit: DEFAULTS.unit, currency: DEFAULTS.currency, colorScheme: DEFAULTS.color_scheme }
    }
    return {
      unit: row.unit as UnitPreference,
      currency: row.currency || DEFAULTS.currency,
      colorScheme: normalizeColorScheme(row.color_scheme),
    }
  } catch (e) {
    if (!isMissingColorSchemeColumnError(e)) throw e
    colorSchemeSupport = false
    const row = await queryOne<{ unit: string; currency: string }>(
      "SELECT unit, currency FROM user_preferences WHERE user_id = $1",
      [userId]
    )
    if (!row) {
      return { unit: DEFAULTS.unit, currency: DEFAULTS.currency, colorScheme: DEFAULTS.color_scheme }
    }
    return {
      unit: row.unit as UnitPreference,
      currency: row.currency || DEFAULTS.currency,
      colorScheme: "default",
    }
  }
}

export async function updatePreferences(
  userId: string,
  prefs: { unit?: UnitPreference; currency?: string; colorScheme?: ColorSchemeId }
): Promise<{ unit: UnitPreference; currency: string; colorScheme: ColorSchemeId }> {
  const current = await getPreferences(userId)
  const unit = (prefs.unit ?? current.unit) as UnitPreference
  const currency = (prefs.currency ?? current.currency) as string
  const colorScheme = prefs.colorScheme !== undefined ? normalizeColorScheme(prefs.colorScheme) : current.colorScheme

  const upsertWithColumn = () =>
    query(
      `INSERT INTO user_preferences (user_id, unit, currency, color_scheme) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET
         unit = EXCLUDED.unit,
         currency = EXCLUDED.currency,
         color_scheme = EXCLUDED.color_scheme`,
      [userId, unit, currency, colorScheme]
    )

  const upsertWithoutColumn = () =>
    query(
      `INSERT INTO user_preferences (user_id, unit, currency) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET unit = EXCLUDED.unit, currency = EXCLUDED.currency`,
      [userId, unit, currency]
    )

  if (colorSchemeSupport === false) {
    if (colorScheme !== "default") {
      throw new PreferencesSchemaError(
        "This server’s database is missing the color_scheme column. Apply migration schema/023_user_preferences_color_scheme.sql (e.g. pnpm db:migrate:color-scheme), then try again."
      )
    }
    await upsertWithoutColumn()
    return { unit, currency, colorScheme: "default" }
  }

  try {
    await upsertWithColumn()
    colorSchemeSupport = true
  } catch (e) {
    if (!isMissingColorSchemeColumnError(e)) throw e
    colorSchemeSupport = false
    if (colorScheme !== "default") {
      throw new PreferencesSchemaError(
        "This server’s database is missing the color_scheme column. Apply migration schema/023_user_preferences_color_scheme.sql (e.g. pnpm db:migrate:color-scheme), then try again."
      )
    }
    await upsertWithoutColumn()
    return { unit, currency, colorScheme: "default" }
  }

  return { unit, currency, colorScheme }
}

import { query, queryOne } from "@/lib/db"
import { DEFAULT_GERMLASM_SETTINGS, normalizeGermplasmSettings } from "@/lib/germplasm-settings"
import type { GermplasmSettings } from "@/lib/germplasm-settings"
import {
  DEFAULT_AVAILABLE_CURRENCIES,
  normalizeAvailableCurrencies,
  pickDefaultCurrency,
} from "@/lib/currency"
import type { SiteFxConfig } from "@/lib/fx"

export interface UserSettings {
  /** New self-serve registrations get this account status. Null = use built-in default (`pending` if present, else `enabled`). */
  defaultRegistrationStatusId: string | null
  /** Default display currency for new users (registration + admin-created users without explicit currency). */
  defaultCurrency: string
  /** ISO 4217 codes users may choose in Preferences / registration. */
  availableCurrencies: string[]
  /**
   * ISO 4217: plant prices and reporting totals are stored in this currency (ledger).
   * Must be one of `availableCurrencies`.
   */
  ledgerCurrency: string
  /**
   * Units of each available currency per 1 unit of `ledgerCurrency`.
   * Example: ledger USD, ZAR = 18.5 → 1 USD = 18.5 ZAR.
   */
  fxRatesPerLedgerUnit: Record<string, number>
}

export interface SystemConfigRow {
  id: number
  texts: Record<string, string>
  colors: Record<string, string>
  germplasm_settings?: unknown
  user_settings?: unknown
  updated_at: string
}

export interface SystemConfig {
  texts: Record<string, string>
  colors: Record<string, string>
  germplasmSettings: GermplasmSettings
  userSettings: UserSettings
  updatedAt: string
}

/** Managed in Admin → Branding (`site_config`), not here */
const TEXT_KEYS_IN_SITE_BRANDING = new Set(["appName", "tagline"])

function stripTextsDelegatedToBranding(texts: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(texts)) {
    if (!TEXT_KEYS_IN_SITE_BRANDING.has(k)) out[k] = v
  }
  return out
}

const DEFAULT_TEXTS: Record<string, string> = {
  dashboardTitle: "Dashboard",
  gardenTitle: "Garden View",
  tasksTitle: "Tasks & Reminders",
  reportingTitle: "Reporting",
  marketplaceTitle: "Marketplace",
  friendsTitle: "Friends",
  loginTitle: "Sign in",
  sidebarFooter: "",
}

function defaultFxRatesMap(codes: readonly string[]): Record<string, number> {
  return Object.fromEntries(codes.map((c) => [c.trim().toUpperCase(), 1]))
}

const DEFAULT_USER_SETTINGS: UserSettings = {
  defaultRegistrationStatusId: null,
  defaultCurrency: "USD",
  availableCurrencies: [...DEFAULT_AVAILABLE_CURRENCIES],
  ledgerCurrency: "USD",
  fxRatesPerLedgerUnit: defaultFxRatesMap(DEFAULT_AVAILABLE_CURRENCIES),
}

function normalizeUserSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_USER_SETTINGS }
  const o = raw as Record<string, unknown>
  let defaultRegistrationStatusId: string | null = null
  const id = o.defaultRegistrationStatusId
  if (typeof id === "string" && id.trim()) defaultRegistrationStatusId = id.trim()
  else defaultRegistrationStatusId = null

  const available = normalizeAvailableCurrencies(o.availableCurrencies)
  const defaultCurrency = pickDefaultCurrency(o.defaultCurrency, available)

  const ledgerRaw = typeof o.ledgerCurrency === "string" ? o.ledgerCurrency.trim().toUpperCase() : ""
  const ledgerCurrency = ledgerRaw && available.includes(ledgerRaw) ? ledgerRaw : defaultCurrency

  const rawFx = o.fxRatesPerLedgerUnit && typeof o.fxRatesPerLedgerUnit === "object" ? (o.fxRatesPerLedgerUnit as Record<string, unknown>) : {}
  const fxRatesPerLedgerUnit: Record<string, number> = {}
  for (const c of available) {
    const code = c.trim().toUpperCase()
    const v = rawFx[code] ?? rawFx[c]
    const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN
    fxRatesPerLedgerUnit[code] = code === ledgerCurrency ? 1 : Number.isFinite(n) && n > 0 ? n : 1
  }
  fxRatesPerLedgerUnit[ledgerCurrency] = 1

  return {
    defaultRegistrationStatusId,
    defaultCurrency,
    availableCurrencies: available,
    ledgerCurrency,
    fxRatesPerLedgerUnit,
  }
}

/** FX config for clients (preferences, formatting). */
export function siteFxFromUserSettings(us: UserSettings): SiteFxConfig {
  const ledger = us.ledgerCurrency.trim().toUpperCase()
  const rates: Record<string, number> = {}
  for (const c of us.availableCurrencies) {
    const code = c.trim().toUpperCase()
    const v = us.fxRatesPerLedgerUnit[code]
    rates[code] = code === ledger ? 1 : typeof v === "number" && v > 0 && Number.isFinite(v) ? v : 1
  }
  rates[ledger] = 1
  return { ledgerCurrency: ledger, ratesPerLedgerUnit: rates }
}

const DEFAULT_COLORS: Record<string, string> = {
  primary: "hsl(142, 76%, 36%)",
  primaryForeground: "hsl(0, 0%, 100%)",
  background: "hsl(0, 0%, 100%)",
  foreground: "hsl(222, 47%, 11%)",
  muted: "hsl(210, 40%, 96%)",
  mutedForeground: "hsl(215, 16%, 47%)",
  accent: "hsl(210, 40%, 96%)",
  accentForeground: "hsl(222, 47%, 11%)",
  border: "hsl(214, 32%, 91%)",
  card: "hsl(0, 0%, 100%)",
  cardForeground: "hsl(222, 47%, 11%)",
  destructive: "hsl(0, 84%, 60%)",
}

let systemConfigTableEnsured: Promise<void> | null = null

function ensureSystemConfigTable(): Promise<void> {
  if (!systemConfigTableEnsured) {
    systemConfigTableEnsured = query(`
      CREATE TABLE IF NOT EXISTS system_config (
        id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        texts JSONB NOT NULL DEFAULT '{}',
        colors JSONB NOT NULL DEFAULT '{}',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)
      .then(() => query("ALTER TABLE system_config ADD COLUMN IF NOT EXISTS germplasm_settings JSONB NOT NULL DEFAULT '{}'"))
      .then(() =>
        query(
          "ALTER TABLE system_config ADD COLUMN IF NOT EXISTS user_settings JSONB NOT NULL DEFAULT '{\"defaultRegistrationStatusId\": null}'"
        )
      )
      .then(() => {})
  }
  return systemConfigTableEnsured
}

function rowToGermplasmSettings(row: SystemConfigRow | undefined): GermplasmSettings {
  return normalizeGermplasmSettings(row?.germplasm_settings ?? {})
}

export async function getSystemConfig(): Promise<SystemConfig> {
  await ensureSystemConfigTable()
  const row = await queryOne<SystemConfigRow>(
    "SELECT id, texts, colors, COALESCE(germplasm_settings, '{}'::jsonb) AS germplasm_settings, COALESCE(user_settings, '{}'::jsonb) AS user_settings, updated_at FROM system_config WHERE id = 1"
  )
  if (!row) {
    await query(
      "INSERT INTO system_config (id, texts, colors, germplasm_settings, user_settings) VALUES (1, $1::jsonb, $2::jsonb, $3::jsonb, $4::jsonb) ON CONFLICT (id) DO NOTHING",
      [
        JSON.stringify(DEFAULT_TEXTS),
        JSON.stringify(DEFAULT_COLORS),
        JSON.stringify(DEFAULT_GERMLASM_SETTINGS),
        JSON.stringify(DEFAULT_USER_SETTINGS),
      ]
    )
    const inserted = await queryOne<SystemConfigRow>(
      "SELECT id, texts, colors, COALESCE(germplasm_settings, '{}'::jsonb) AS germplasm_settings, COALESCE(user_settings, '{}'::jsonb) AS user_settings, updated_at FROM system_config WHERE id = 1"
    )
    const r =
      inserted ??
      ({
        texts: DEFAULT_TEXTS,
        colors: DEFAULT_COLORS,
        germplasm_settings: {},
        updated_at: new Date().toISOString(),
      } as SystemConfigRow)
    return {
      texts: stripTextsDelegatedToBranding(
        typeof r.texts === "object" && r.texts !== null
          ? { ...DEFAULT_TEXTS, ...(r.texts as Record<string, string>) }
          : { ...DEFAULT_TEXTS },
      ),
      colors: typeof r.colors === "object" && r.colors !== null ? (r.colors as Record<string, string>) : { ...DEFAULT_COLORS },
      germplasmSettings: rowToGermplasmSettings(r),
      userSettings: normalizeUserSettings(r.user_settings),
      updatedAt: r.updated_at ?? new Date().toISOString(),
    }
  }
  return {
    texts: stripTextsDelegatedToBranding({
      ...DEFAULT_TEXTS,
      ...(typeof row.texts === "object" && row.texts !== null ? (row.texts as Record<string, string>) : {}),
    }),
    colors: { ...DEFAULT_COLORS, ...(typeof row.colors === "object" && row.colors !== null ? (row.colors as Record<string, string>) : {}) },
    germplasmSettings: rowToGermplasmSettings(row),
    userSettings: normalizeUserSettings(row.user_settings),
    updatedAt: row.updated_at,
  }
}

export async function updateSystemConfig(updates: {
  texts?: Record<string, string>
  colors?: Record<string, string>
  germplasmSettings?: Partial<GermplasmSettings>
  userSettings?: Partial<UserSettings>
}): Promise<SystemConfig> {
  await ensureSystemConfigTable()
  const current = await getSystemConfig()
  const texts = updates.texts
    ? stripTextsDelegatedToBranding({ ...current.texts, ...updates.texts })
    : current.texts
  const colors = updates.colors ? { ...current.colors, ...updates.colors } : current.colors
  const germplasmSettings =
    updates.germplasmSettings !== undefined
      ? normalizeGermplasmSettings({ ...current.germplasmSettings, ...updates.germplasmSettings })
      : current.germplasmSettings
  const userSettings =
    updates.userSettings !== undefined
      ? normalizeUserSettings({ ...current.userSettings, ...updates.userSettings })
      : current.userSettings
  await query(
    `INSERT INTO system_config (id, texts, colors, germplasm_settings, user_settings, updated_at) VALUES (1, $1::jsonb, $2::jsonb, $3::jsonb, $4::jsonb, now())
     ON CONFLICT (id) DO UPDATE SET texts = $1::jsonb, colors = $2::jsonb, germplasm_settings = $3::jsonb, user_settings = $4::jsonb, updated_at = now()`,
    [JSON.stringify(texts), JSON.stringify(colors), JSON.stringify(germplasmSettings), JSON.stringify(userSettings)]
  )
  return getSystemConfig()
}

export { DEFAULT_TEXTS, DEFAULT_COLORS, DEFAULT_USER_SETTINGS }
// Do not re-export GermplasmSettings here — import from @/lib/germplasm-settings instead.
// A second `export type { GermplasmSettings } from "..."` causes Turbopack "exported multiple times".

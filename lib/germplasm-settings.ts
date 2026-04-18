/** Defaults and validation for admin-managed germplasm / lineage behaviour. */

export interface GermplasmSettings {
  /** Prefix for auto-generated plant accessions (e.g. GT → GT-0001). Alphanumeric, 1–12 chars. */
  plantAccessionPrefix: string
  /** When false, plant detail hides the Lineage & custody panel (QR and accession in Basic info remain). */
  lineageUiEnabled: boolean
}

export const DEFAULT_GERMLASM_SETTINGS: GermplasmSettings = {
  plantAccessionPrefix: "GT",
  lineageUiEnabled: true,
}

/** Normalize and validate settings from JSON/admin input. */
export function normalizeGermplasmSettings(raw: unknown): GermplasmSettings {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  let prefix =
    typeof o.plantAccessionPrefix === "string" && o.plantAccessionPrefix.trim()
      ? o.plantAccessionPrefix.trim().toUpperCase()
      : DEFAULT_GERMLASM_SETTINGS.plantAccessionPrefix
  if (!/^[A-Z0-9]{1,12}$/.test(prefix)) {
    prefix = DEFAULT_GERMLASM_SETTINGS.plantAccessionPrefix
  }
  const lineageUiEnabled =
    typeof o.lineageUiEnabled === "boolean"
      ? o.lineageUiEnabled
      : DEFAULT_GERMLASM_SETTINGS.lineageUiEnabled
  return { plantAccessionPrefix: prefix, lineageUiEnabled }
}

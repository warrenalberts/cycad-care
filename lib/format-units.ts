import type { UnitPreference } from "@/lib/preferences-context"
import { formatCurrencyAmount, getCurrencySymbol as getCurrencySymbolForCode } from "@/lib/currency"
import type { SiteFxConfig } from "@/lib/fx"
import { convertLedgerAmountToDisplay } from "@/lib/fx"

const CM_PER_IN = 2.54

/**
 * Parse a height/size string like "45 cm", "12 in", "1.5 m", "2 ft" into numeric value in cm.
 * With `implicitUnit`, a bare number like "45" is treated as cm (metric) or inches (imperial).
 */
export function heightStringToCm(value: string, implicitUnit?: UnitPreference): number | null {
  if (!value || typeof value !== "string") return null
  const trimmed = value.trim()
  const match = trimmed.match(/^([\d.,]+)\s*(cm|in|m|ft|mm)\s*$/i)
  if (match) {
    const num = parseFloat(match[1].replace(",", "."))
    if (Number.isNaN(num)) return null
    const unit = match[2].toLowerCase()
    switch (unit) {
      case "cm":
        return num
      case "mm":
        return num / 10
      case "m":
        return num * 100
      case "in":
        return num * CM_PER_IN
      case "ft":
        return num * 30.48
      default:
        return null
    }
  }
  if (implicitUnit) {
    const bare = trimmed.match(/^([\d.,]+)$/)
    if (bare) {
      const num = parseFloat(bare[1].replace(",", "."))
      if (Number.isNaN(num)) return null
      return implicitUnit === "imperial" ? num * CM_PER_IN : num
    }
  }
  return null
}

/**
 * Format a length in cm to the target unit (e.g. for tooltips).
 */
export function formatLengthFromCm(cm: number, unit: UnitPreference): string {
  if (unit === "imperial") {
    const totalInches = cm / CM_PER_IN
    if (totalInches >= 12) {
      const ft = Math.floor(totalInches / 12)
      const inRem = Math.round(totalInches % 12)
      return inRem > 0 ? `${ft} ft ${inRem} in` : `${ft} ft`
    }
    return `${Math.round(totalInches * 10) / 10} in`
  }
  if (cm >= 100) return `${(cm / 100).toFixed(1)} m`
  return `${Math.round(cm * 10) / 10} cm`
}

/**
 * Format a height or size string (e.g. "45 cm", "12 in") for display using the user's unit preference.
 */
export function formatHeight(heightString: string | undefined, unit: UnitPreference): string {
  if (!heightString?.trim()) return "—"
  const cm = heightStringToCm(heightString)
  if (cm === null) return heightString
  return formatLengthFromCm(cm, unit)
}

/**
 * Format a size string (e.g. "8 cm") for display - same as height.
 */
export function formatSize(sizeString: string | undefined, unit: UnitPreference): string {
  return formatHeight(sizeString, unit)
}

/**
 * Format a numeric amount stored in **ledger** currency for display in `currency`
 * (user preference). When `fx` is omitted or null, `amount` is shown as-is.
 */
export function formatCurrency(
  amount: number | undefined | null,
  currency: string,
  fx?: SiteFxConfig | null
): string {
  const forDisplay = fx != null ? convertLedgerAmountToDisplay(amount, currency, fx) : amount
  return formatCurrencyAmount(forDisplay, currency)
}

/** Currency symbol for labels, e.g. "Purchase Price ($)" */
export function getCurrencySymbol(currency: string): string {
  return getCurrencySymbolForCode(currency)
}

/** Placeholder for height input based on unit preference */
export function getHeightPlaceholder(unit: UnitPreference): string {
  return unit === "imperial" ? "e.g. 18 in" : "e.g. 45 cm"
}

/** Placeholder for size input (offspring) based on unit preference */
export function getSizePlaceholder(unit: UnitPreference): string {
  return unit === "imperial" ? "e.g. 3 in" : "e.g. 8 cm"
}

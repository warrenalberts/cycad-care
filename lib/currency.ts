/** Shared currency helpers — ISO 4217 codes, site-configurable lists. */

export const DEFAULT_AVAILABLE_CURRENCIES: readonly string[] = ["USD", "EUR", "GBP"]

export function normalizeCurrencyCode(raw: string): string {
  return raw.trim().toUpperCase()
}

export function isIso4217CurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code)
}

/** Normalize admin/user input into a deduped list; falls back to defaults if empty. */
export function normalizeAvailableCurrencies(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_AVAILABLE_CURRENCIES]
  const out: string[] = []
  const seen = new Set<string>()
  for (const x of raw) {
    if (typeof x !== "string") continue
    const c = normalizeCurrencyCode(x)
    if (!isIso4217CurrencyCode(c)) continue
    if (seen.has(c)) continue
    seen.add(c)
    out.push(c)
    if (out.length >= 40) break
  }
  return out.length > 0 ? out : [...DEFAULT_AVAILABLE_CURRENCIES]
}

/** Ensure default is one of `available` (non-empty). */
export function pickDefaultCurrency(requested: unknown, available: string[]): string {
  if (!available.length) return "USD"
  if (typeof requested === "string") {
    const c = normalizeCurrencyCode(requested)
    if (isIso4217CurrencyCode(c) && available.includes(c)) return c
  }
  return available[0]
}

export function getCurrencySymbol(code: string): string {
  const c = normalizeCurrencyCode(code)
  if (!isIso4217CurrencyCode(c)) return c || "?"
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: c,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0)
    const sym = parts.find((p) => p.type === "currency")?.value
    if (sym) return sym
  } catch {
    /* invalid for Intl */
  }
  return c
}

/**
 * Format a numeric amount (no conversion — display only).
 */
export function formatCurrencyAmount(amount: number | null | undefined, code: string): string {
  if (amount == null || Number.isNaN(amount)) return "—"
  const c = normalizeCurrencyCode(code)
  if (!isIso4217CurrencyCode(c)) return "—"
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: c,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${getCurrencySymbol(c)}${amount.toFixed(2)}`
  }
}

/** Label for dropdowns: "USD — US dollar" */
export function currencyOptionLabel(code: string): string {
  const c = normalizeCurrencyCode(code)
  if (!isIso4217CurrencyCode(c)) return c
  try {
    const name = new Intl.DisplayNames(["en"], { type: "currency" }).of(c)
    return name ? `${c} — ${name}` : c
  } catch {
    return c
  }
}

export function isCurrencyAllowedForSite(code: string, available: string[]): boolean {
  const c = normalizeCurrencyCode(code)
  return isIso4217CurrencyCode(c) && available.includes(c)
}

/**
 * Site-wide FX: monetary amounts in the DB are stored in `ledgerCurrency`.
 * `ratesPerLedgerUnit[c]` = how many units of currency `c` equal **1** unit of `ledgerCurrency`.
 * Example: ledger USD, ZAR = 18.5 → 1 USD = 18.5 ZAR. Stored 100 (USD) → display ZAR: 1850.
 */

export interface SiteFxConfig {
  ledgerCurrency: string
  ratesPerLedgerUnit: Record<string, number>
}

/** Round for numeric inputs (avoid long floats). */
export function formatAmountForInput(n: number): string {
  if (!Number.isFinite(n)) return ""
  const rounded = Math.round(n * 10000) / 10000
  if (Math.abs(rounded - Math.round(rounded)) < 1e-8) return String(Math.round(rounded))
  return rounded.toFixed(2).replace(/\.?0+$/, "")
}

export function convertLedgerAmountToDisplay(
  amount: number | null | undefined,
  displayCurrency: string,
  fx: SiteFxConfig | null
): number | null {
  if (amount == null || Number.isNaN(amount)) return null
  if (!fx) return amount
  const disp = displayCurrency.trim().toUpperCase()
  const led = fx.ledgerCurrency.trim().toUpperCase()
  if (disp === led) return amount
  const rd = fx.ratesPerLedgerUnit[disp]
  const rl = fx.ratesPerLedgerUnit[led] ?? 1
  if (typeof rd !== "number" || !Number.isFinite(rd) || rd <= 0) return amount
  if (typeof rl !== "number" || !Number.isFinite(rl) || rl <= 0) return amount
  return (amount * rd) / rl
}

export function convertDisplayAmountToLedger(
  amount: number,
  displayCurrency: string,
  fx: SiteFxConfig | null
): number {
  if (!fx || Number.isNaN(amount)) return amount
  const disp = displayCurrency.trim().toUpperCase()
  const led = fx.ledgerCurrency.trim().toUpperCase()
  if (disp === led) return amount
  const rd = fx.ratesPerLedgerUnit[disp]
  const rl = fx.ratesPerLedgerUnit[led] ?? 1
  if (typeof rd !== "number" || !Number.isFinite(rd) || rd <= 0) return amount
  if (typeof rl !== "number" || !Number.isFinite(rl) || rl <= 0) return amount
  return (amount * rl) / rd
}

/** Ledger amount → display numeric string for form inputs (user display currency). */
export function ledgerAmountToDisplayInputString(
  amount: number | undefined | null,
  displayCurrency: string,
  fx: SiteFxConfig | null
): string {
  if (amount == null || Number.isNaN(Number(amount))) return ""
  const d = convertLedgerAmountToDisplay(amount, displayCurrency, fx)
  if (d == null || Number.isNaN(d)) return ""
  return formatAmountForInput(d)
}

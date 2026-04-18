import { describe, it, expect } from "vitest"
import {
  convertLedgerAmountToDisplay,
  convertDisplayAmountToLedger,
  formatAmountForInput,
} from "@/lib/fx"

describe("fx", () => {
  const fx = { ledgerCurrency: "USD", ratesPerLedgerUnit: { USD: 1, ZAR: 18.5, EUR: 0.92 } }

  it("converts ledger USD to ZAR for display", () => {
    expect(convertLedgerAmountToDisplay(100, "ZAR", fx)).toBeCloseTo(1850, 5)
  })

  it("leaves ledger currency unchanged", () => {
    expect(convertLedgerAmountToDisplay(100, "USD", fx)).toBe(100)
  })

  it("round-trips display → ledger", () => {
    const ledger = 50
    const z = convertLedgerAmountToDisplay(ledger, "ZAR", fx)!
    const back = convertDisplayAmountToLedger(z, "ZAR", fx)
    expect(back).toBeCloseTo(ledger, 8)
  })

  it("formatAmountForInput trims trailing zeros", () => {
    expect(formatAmountForInput(12)).toBe("12")
    expect(formatAmountForInput(12.5)).toBe("12.5")
  })
})

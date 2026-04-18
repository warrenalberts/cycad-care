import { describe, it, expect } from "vitest"
import {
  normalizeAvailableCurrencies,
  pickDefaultCurrency,
  normalizeCurrencyCode,
  isIso4217CurrencyCode,
} from "./currency"

describe("currency", () => {
  it("normalizes available list and dedupes", () => {
    expect(normalizeAvailableCurrencies(["usd", "EUR", "usd", "AB", "toolong"])).toEqual(["USD", "EUR"])
  })

  it("falls back when empty", () => {
    expect(normalizeAvailableCurrencies([])).toEqual(["USD", "EUR", "GBP"])
    expect(normalizeAvailableCurrencies(null)).toEqual(["USD", "EUR", "GBP"])
  })

  it("pickDefaultCurrency", () => {
    const a = ["ZAR", "USD"]
    expect(pickDefaultCurrency("ZAR", a)).toBe("ZAR")
    expect(pickDefaultCurrency("XXX", a)).toBe("ZAR")
    expect(pickDefaultCurrency(undefined, a)).toBe("ZAR")
  })

  it("normalizeCurrencyCode", () => {
    expect(normalizeCurrencyCode("  zar ")).toBe("ZAR")
  })

  it("isIso4217CurrencyCode", () => {
    expect(isIso4217CurrencyCode("USD")).toBe(true)
    expect(isIso4217CurrencyCode("US")).toBe(false)
  })
})

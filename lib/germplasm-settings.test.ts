import { describe, it, expect } from "vitest"
import { normalizeGermplasmSettings, DEFAULT_GERMLASM_SETTINGS } from "./germplasm-settings"

describe("normalizeGermplasmSettings", () => {
  it("uses defaults for empty input", () => {
    expect(normalizeGermplasmSettings(null)).toEqual(DEFAULT_GERMLASM_SETTINGS)
    expect(normalizeGermplasmSettings({})).toEqual(DEFAULT_GERMLASM_SETTINGS)
  })

  it("uppercases valid prefix", () => {
    expect(normalizeGermplasmSettings({ plantAccessionPrefix: "ab12" }).plantAccessionPrefix).toBe("AB12")
  })

  it("falls back when prefix invalid", () => {
    expect(normalizeGermplasmSettings({ plantAccessionPrefix: "bad-prefix!" }).plantAccessionPrefix).toBe("GT")
    expect(normalizeGermplasmSettings({ plantAccessionPrefix: "" }).plantAccessionPrefix).toBe("GT")
  })

  it("preserves lineageUiEnabled boolean", () => {
    expect(normalizeGermplasmSettings({ lineageUiEnabled: false }).lineageUiEnabled).toBe(false)
    expect(normalizeGermplasmSettings({ lineageUiEnabled: true }).lineageUiEnabled).toBe(true)
  })
})

import { describe, it, expect } from "vitest"
import { heightStringToCm, formatLengthFromCm } from "./format-units"

describe("format-units", () => {
  describe("heightStringToCm", () => {
    it("parses cm", () => {
      expect(heightStringToCm("45 cm")).toBe(45)
      expect(heightStringToCm("10.5 cm")).toBe(10.5)
    })

    it("parses m", () => {
      expect(heightStringToCm("1 m")).toBe(100)
    })

    it("parses in and ft", () => {
      expect(heightStringToCm("12 in")).toBeCloseTo(30.48, 1)
      expect(heightStringToCm("1 ft")).toBeCloseTo(30.48, 1)
    })

    it("returns null for invalid input", () => {
      expect(heightStringToCm("")).toBeNull()
      expect(heightStringToCm("abc")).toBeNull()
      expect(heightStringToCm("45")).toBeNull()
    })

    it("infers bare number from unit preference", () => {
      expect(heightStringToCm("45", "metric")).toBe(45)
      expect(heightStringToCm("12", "imperial")).toBeCloseTo(30.48, 1)
    })
  })

  describe("formatLengthFromCm", () => {
    it("formats metric", () => {
      expect(formatLengthFromCm(45, "metric")).toMatch(/45 cm/)
      expect(formatLengthFromCm(150, "metric")).toMatch(/1\.5 m/)
    })

    it("formats imperial", () => {
      expect(formatLengthFromCm(30.48, "imperial")).toMatch(/1 ft/)
    })
  })
})

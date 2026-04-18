import { describe, it, expect } from "vitest"
import { hashPassword, verifyPassword, isHashed } from "./password-utils"

describe("password-utils", () => {
  describe("hashPassword", () => {
    it("returns a string starting with pbkdf2 prefix", () => {
      const hashed = hashPassword("mypassword")
      expect(hashed.startsWith("pbkdf2$")).toBe(true)
    })
    it("produces different hashes for the same password", () => {
      const a = hashPassword("same")
      const b = hashPassword("same")
      expect(a).not.toBe(b)
    })
  })
  describe("verifyPassword", () => {
    it("returns true for correct password", () => {
      const hashed = hashPassword("secret123")
      expect(verifyPassword("secret123", hashed)).toBe(true)
    })
    it("returns false for wrong password", () => {
      const hashed = hashPassword("secret123")
      expect(verifyPassword("wrong", hashed)).toBe(false)
    })
    it("accepts legacy plain text", () => {
      expect(verifyPassword("demo", "demo")).toBe(true)
      expect(verifyPassword("other", "demo")).toBe(false)
    })
  })
  describe("isHashed", () => {
    it("returns true for pbkdf2 hashes", () => {
      expect(isHashed(hashPassword("x"))).toBe(true)
    })
    it("returns false for plain text", () => {
      expect(isHashed("demo")).toBe(false)
    })
  })
})

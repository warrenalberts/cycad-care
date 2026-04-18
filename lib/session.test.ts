import { describe, it, expect } from "vitest"
import { createSessionToken, verifySessionToken } from "./session"

describe("session", () => {
  const payload = {
    userId: "user-1",
    email: "test@example.com",
    exp: Math.floor(Date.now() / 1000) + 3600,
  }

  describe("createSessionToken", () => {
    it("returns a string with a dot (payload.signature)", () => {
      const token = createSessionToken(payload)
      expect(token).toContain(".")
      expect(token.split(".")).toHaveLength(2)
    })
  })

  describe("verifySessionToken", () => {
    it("returns payload for valid token", () => {
      const token = createSessionToken(payload)
      const decoded = verifySessionToken(token)
      expect(decoded).not.toBeNull()
      expect(decoded?.userId).toBe(payload.userId)
      expect(decoded?.email).toBe(payload.email)
      expect(decoded?.exp).toBe(payload.exp)
    })

    it("returns null for expired token", () => {
      const expiredPayload = {
        ...payload,
        exp: Math.floor(Date.now() / 1000) - 60,
      }
      const token = createSessionToken(expiredPayload)
      expect(verifySessionToken(token)).toBeNull()
    })

    it("returns null for tampered token", () => {
      const token = createSessionToken(payload)
      const parts = token.split(".")
      const tampered = parts[0] + "." + (parts[1].slice(0, -1) + "x")
      expect(verifySessionToken(tampered)).toBeNull()
    })

    it("returns null for invalid format", () => {
      expect(verifySessionToken("")).toBeNull()
      expect(verifySessionToken("nodot")).toBeNull()
    })
  })
})

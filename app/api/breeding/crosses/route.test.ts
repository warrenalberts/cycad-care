import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { GET, POST } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-breeding", () => ({
  listBreedingCrosses: vi.fn(),
  createBreedingCross: vi.fn(),
}))
vi.mock("@/lib/db-plants", () => ({
  getPlantById: vi.fn(),
}))
vi.mock("@/lib/db-pollen-bank", () => ({
  getPollenBankEntryById: vi.fn(),
}))
vi.mock("@/lib/audit", () => ({
  appendAudit: vi.fn().mockResolvedValue(undefined),
}))

import { requireSession } from "@/lib/session"
import { listBreedingCrosses, createBreedingCross } from "@/lib/db-breeding"
import { getPlantById } from "@/lib/db-plants"
import { getPollenBankEntryById } from "@/lib/db-pollen-bank"
import { appendAudit } from "@/lib/audit"

const validSession = { session: { userId: "user-1", email: "u@u.com", exp: 9999999999 } } as any

const motherPlant = { id: "m1", userId: "user-1", name: "Mother", species: "sp" } as any
const fatherPlant = { id: "f1", userId: "user-1", name: "Father", species: "sp" } as any

describe("/api/breeding/crosses", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(requireSession).mockReturnValue(validSession)
  })

  describe("GET", () => {
    it("returns 401 when no session", async () => {
      vi.mocked(requireSession).mockReturnValue({
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      })
      const res = await GET(new Request("http://localhost/api/breeding/crosses"))
      expect(res.status).toBe(401)
      expect(listBreedingCrosses).not.toHaveBeenCalled()
    })

    it("returns crosses for user", async () => {
      const crosses = [{ id: "c1", userId: "user-1", name: "", motherPlantId: "m1", fatherPlantId: null, pollenBankEntryId: null, crossedAt: null, notes: "", createdAt: "" }]
      vi.mocked(listBreedingCrosses).mockResolvedValue(crosses as any)
      const res = await GET(new Request("http://localhost/api/breeding/crosses"))
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.crosses).toEqual(crosses)
    })
  })

  describe("POST", () => {
    it("returns 401 when no session", async () => {
      vi.mocked(requireSession).mockReturnValue({
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      })
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1", fatherPlantId: "f1" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(401)
    })

    it("returns 400 when mother plant id missing", async () => {
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fatherPlantId: "f1" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(400)
      const data = await res.json()
      expect(data.error).toBe("Mother plant is required")
    })

    it("returns 404 when mother not found", async () => {
      vi.mocked(getPlantById).mockResolvedValue(null)
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1", fatherPlantId: "f1" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(404)
    })

    it("returns 404 when father not found", async () => {
      vi.mocked(getPlantById).mockImplementation(async (id: string) => {
        if (id === "m1") return motherPlant
        return null
      })
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1", fatherPlantId: "f1" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(404)
      const data = await res.json()
      expect(data.error).toBe("Father plant not found")
    })

    it("returns 404 when pollen entry not found", async () => {
      vi.mocked(getPlantById).mockResolvedValue(motherPlant)
      vi.mocked(getPollenBankEntryById).mockResolvedValue(null)
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1", pollenBankEntryId: "pollen-x" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(404)
      const data = await res.json()
      expect(data.error).toBe("Pollen bank entry not found")
    })

    it("returns 400 when neither father nor pollen provided", async () => {
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      vi.mocked(getPlantById).mockResolvedValue(motherPlant)
      vi.mocked(createBreedingCross).mockRejectedValue(
        new Error("Either father plant or pollen bank entry is required")
      )
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(400)
      const data = await res.json()
      expect(data.error).toContain("Either father plant or pollen bank entry is required")
      errSpy.mockRestore()
    })

    it("returns 200 and creates cross with father plant", async () => {
      vi.mocked(getPlantById).mockImplementation(async (id: string) => {
        if (id === "m1") return motherPlant
        if (id === "f1") return fatherPlant
        return null
      })
      const created = {
        id: "cross-1",
        userId: "user-1",
        name: "X",
        motherPlantId: "m1",
        fatherPlantId: "f1",
        pollenBankEntryId: null,
        crossedAt: null,
        notes: "",
        createdAt: "2025-01-01",
      }
      vi.mocked(createBreedingCross).mockResolvedValue(created as any)
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1", fatherPlantId: "f1", name: "X" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.cross.id).toBe("cross-1")
      expect(createBreedingCross).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "user-1",
          motherPlantId: "m1",
          fatherPlantId: "f1",
          pollenBankEntryId: null,
        })
      )
      expect(appendAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          entity_type: "breeding_cross",
          entity_id: "cross-1",
          action: "create",
        })
      )
    })

    it("returns 200 with pollen bank only", async () => {
      vi.mocked(getPlantById).mockResolvedValue(motherPlant)
      vi.mocked(getPollenBankEntryById).mockResolvedValue({ id: "pol1", userId: "user-1", name: "P" } as any)
      const created = {
        id: "cross-2",
        userId: "user-1",
        name: "",
        motherPlantId: "m1",
        fatherPlantId: null,
        pollenBankEntryId: "pol1",
        crossedAt: null,
        notes: "",
        createdAt: "2025-01-01",
      }
      vi.mocked(createBreedingCross).mockResolvedValue(created as any)
      const req = new Request("http://localhost/api/breeding/crosses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherPlantId: "m1", pollenBankEntryId: "pol1" }),
      })
      const res = await POST(req)
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.cross.pollenBankEntryId).toBe("pol1")
    })
  })
})

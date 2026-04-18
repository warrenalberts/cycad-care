import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { POST } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-seed-bank", () => ({
  getSeedBankEntryById: vi.fn(),
}))
vi.mock("@/lib/db-plants", () => ({
  createPlant: vi.fn(),
  getPlantsByUser: vi.fn(),
}))
vi.mock("@/lib/db-profiles", () => ({
  getProfile: vi.fn(),
}))
vi.mock("@/lib/db-site-data", () => ({
  getSiteConfig: vi.fn(),
  getTierFromPlan: vi.fn(),
}))
vi.mock("@/lib/audit", () => ({
  appendAudit: vi.fn().mockResolvedValue(undefined),
}))

import { requireSession } from "@/lib/session"
import { getSeedBankEntryById } from "@/lib/db-seed-bank"
import { createPlant, getPlantsByUser } from "@/lib/db-plants"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"

const validSession = { session: { userId: "user-1", email: "u@u.com", exp: 9999999999 } } as any
const tierFree = { id: "free", name: "Free", maxPlants: 1, maxImagesPerPlant: 1, menuItems: [] }
const tierUnlimited = { id: "monthly", name: "Monthly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: [] }

const seedLot = {
  id: "seed-1",
  userId: "user-1",
  name: "Packet A",
  species: "Species x",
  dateObtained: null,
  pricePaid: "",
  soilMixtureId: null,
  notes: "",
  createdAt: "",
  origin: "purchased",
  breedingCrossId: null,
  accession: null,
  sourcePlantId: null,
}

describe("POST /api/germplasm/germinate", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(requireSession).mockReturnValue(validSession)
    vi.mocked(getProfile).mockResolvedValue({
      user_id: "user-1",
      billing: { plan: "free", sameAsAddress: true, billingAddress: {} as any },
    } as any)
    vi.mocked(getSiteConfig).mockResolvedValue({ tier_limits: [tierFree, tierUnlimited] } as any)
    vi.mocked(getTierFromPlan).mockImplementation((_tiers: unknown[], planId: string) =>
      planId === "free" ? tierFree : tierUnlimited
    )
    vi.mocked(getSeedBankEntryById).mockResolvedValue(seedLot as any)
    vi.mocked(getPlantsByUser).mockResolvedValue([])
    vi.mocked(createPlant).mockResolvedValue({
      id: "new-plant",
      userId: "user-1",
      name: "Packet A",
      species: "Species x",
      germinatedFromSeedBankEntryId: "seed-1",
    } as any)
  })

  it("returns 401 without session", async () => {
    vi.mocked(requireSession).mockReturnValue({
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    })
    const req = new Request("http://localhost/api/germplasm/germinate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seedBankEntryId: "seed-1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
    expect(createPlant).not.toHaveBeenCalled()
  })

  it("returns 400 when seedBankEntryId missing", async () => {
    const req = new Request("http://localhost/api/germplasm/germinate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("seedBankEntryId required")
  })

  it("returns 404 when seed lot not found", async () => {
    vi.mocked(getSeedBankEntryById).mockResolvedValue(null)
    const req = new Request("http://localhost/api/germplasm/germinate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seedBankEntryId: "missing" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(404)
  })

  it("returns 403 when at max plants for tier", async () => {
    vi.mocked(getPlantsByUser).mockResolvedValue([{ id: "p1" } as any])
    const req = new Request("http://localhost/api/germplasm/germinate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seedBankEntryId: "seed-1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toContain("Your plan allows up to 1 plants")
    expect(createPlant).not.toHaveBeenCalled()
  })

  it("returns 200 and sets germinatedFromSeedBankEntryId on created plant", async () => {
    vi.mocked(getPlantsByUser).mockResolvedValue([])
    const req = new Request("http://localhost/api/germplasm/germinate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seedBankEntryId: "seed-1", name: "My seedling", datePlanted: "2025-06-01" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.plant.id).toBe("new-plant")
    expect(createPlant).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        germinatedFromSeedBankEntryId: "seed-1",
        name: "My seedling",
        datePlanted: "2025-06-01",
      })
    )
    expect(appendAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "germinate_from_seed",
        entity_id: "new-plant",
      })
    )
  })

  it("returns 500 with friendly message on unique constraint error", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(createPlant).mockRejectedValue(new Error('duplicate key value violates unique constraint "idx_plants_user_accession"'))
    const req = new Request("http://localhost/api/germplasm/germinate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seedBankEntryId: "seed-1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(500)
    const data = await res.json()
    expect(data.error).toBe("Accession or unique constraint conflict")
    errSpy.mockRestore()
  })
})

import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { POST } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-plants", () => ({
  getPlantsByUser: vi.fn(),
  createPlant: vi.fn(),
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
import { getPlantsByUser, createPlant } from "@/lib/db-plants"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"

const validSession = { session: { userId: "user-1", email: "u@u.com", exp: 9999999999 } } as any
const tierFree = { id: "free", name: "Free", maxPlants: 2, maxImagesPerPlant: 1, menuItems: [] }
const tierUnlimited = { id: "monthly", name: "Monthly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: [] }

describe("POST /api/plants/save", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(requireSession).mockReturnValue(validSession)
    vi.mocked(getProfile).mockResolvedValue({
      user_id: "user-1",
      phone: "",
      address: {},
      billing: { plan: "free", sameAsAddress: true, billingAddress: {} as any },
    } as any)
    vi.mocked(getSiteConfig).mockResolvedValue({ tier_limits: [tierFree, tierUnlimited] } as any)
    vi.mocked(getTierFromPlan).mockImplementation((tiers: unknown[], planId: string) => {
      if (planId === "free") return tierFree
      return tierUnlimited
    })
    vi.mocked(getPlantsByUser).mockResolvedValue([])
    vi.mocked(createPlant).mockResolvedValue({
      id: "plant-1",
      userId: "user-1",
      name: "Rose",
      species: "",
      gardenId: null,
      status: null,
      category: null,
      lastWatered: null,
      forSale: false,
      images: [],
      createdAt: "",
      updatedAt: "",
    } as any)
  })

  it("returns 401 when no session", async () => {
    vi.mocked(requireSession).mockReturnValue({
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    })
    const req = new Request("http://localhost/api/plants/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plant: { name: "Rose", species: "", userId: "user-1" } }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
    expect(createPlant).not.toHaveBeenCalled()
  })

  it("returns 403 when user at max plants for tier", async () => {
    vi.mocked(getPlantsByUser).mockResolvedValue([
      { id: "p1", userId: "user-1", name: "A", species: "", gardenId: null } as any,
      { id: "p2", userId: "user-1", name: "B", species: "", gardenId: null } as any,
    ])
    const req = new Request("http://localhost/api/plants/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plant: { name: "Rose", species: "", userId: "user-1" } }),
    })
    const res = await POST(req)
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toContain("Your plan allows up to 2 plants")
    expect(createPlant).not.toHaveBeenCalled()
  })

  it("returns 200 and creates plant when under limit", async () => {
    vi.mocked(getPlantsByUser).mockResolvedValue([
      { id: "p1", userId: "user-1", name: "A", species: "", gardenId: null } as any,
    ])
    const req = new Request("http://localhost/api/plants/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plant: { name: "Rose", species: "", userId: "user-1" } }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.plant).toBeDefined()
    expect(createPlant).toHaveBeenCalled()
  })

  it("returns 400 when no plant in body", async () => {
    const req = new Request("http://localhost/api/plants/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("No plant data provided")
    expect(createPlant).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { POST } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-plants", () => ({
  getPlantById: vi.fn(),
  getPlantsByUser: vi.fn(),
  createPlant: vi.fn(),
  allocateNextOffsetAccession: vi.fn(),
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
import { getPlantById, getPlantsByUser, createPlant, allocateNextOffsetAccession } from "@/lib/db-plants"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"

const validSession = { session: { userId: "user-1", email: "u@u.com", exp: 9999999999 } } as any
const tierFree = { id: "free", name: "Free", maxPlants: 2, maxImagesPerPlant: 1, menuItems: [] }
const tierUnlimited = { id: "monthly", name: "Monthly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: [] }

const parent = {
  id: "parent-1",
  userId: "user-1",
  name: "Parent",
  species: "Sp",
  accession: "GT-0001",
  status: "healthy",
  location: "Bench",
  wateringSchedule: "",
  sunlight: "",
  category: "cat",
  gardenId: "g1",
} as any

describe("POST /api/germplasm/vegetative-offset", () => {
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
    vi.mocked(getPlantById).mockResolvedValue(parent)
    vi.mocked(getPlantsByUser).mockResolvedValue([])
    vi.mocked(allocateNextOffsetAccession).mockResolvedValue("GT-0001-O1")
    vi.mocked(createPlant).mockResolvedValue({
      id: "child-1",
      userId: "user-1",
      name: "Parent offset",
      vegetativeParentPlantId: "parent-1",
      accession: "GT-0001-O1",
    } as any)
  })

  it("returns 401 without session", async () => {
    vi.mocked(requireSession).mockReturnValue({
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    })
    const req = new Request("http://localhost/api/germplasm/vegetative-offset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentPlantId: "parent-1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it("returns 400 when parentPlantId missing", async () => {
    const req = new Request("http://localhost/api/germplasm/vegetative-offset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "x" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("parentPlantId required")
  })

  it("returns 404 when parent not found", async () => {
    vi.mocked(getPlantById).mockResolvedValue(null)
    const req = new Request("http://localhost/api/germplasm/vegetative-offset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentPlantId: "parent-1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(404)
  })

  it("returns 403 when at max plants", async () => {
    vi.mocked(getPlantsByUser).mockResolvedValue([{ id: "a" } as any, { id: "b" } as any])
    const req = new Request("http://localhost/api/germplasm/vegetative-offset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentPlantId: "parent-1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(403)
    expect(createPlant).not.toHaveBeenCalled()
  })

  it("returns 200 and links vegetative parent and clonal root", async () => {
    const req = new Request("http://localhost/api/germplasm/vegetative-offset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parentPlantId: "parent-1",
        vegetativeOffshootTypeId: "pup",
        vegetatedDetachedAt: "2025-03-01",
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(allocateNextOffsetAccession).toHaveBeenCalledWith("user-1", "parent-1", "GT-0001")
    expect(createPlant).toHaveBeenCalledWith(
      expect.objectContaining({
        vegetativeParentPlantId: "parent-1",
        clonalLineageRootPlantId: "parent-1",
        vegetatedDetachedAt: "2025-03-01",
        vegetativeOffshootTypeId: "pup",
        accession: "GT-0001-O1",
      })
    )
  })

  it("uses manual accession when provided", async () => {
    const req = new Request("http://localhost/api/germplasm/vegetative-offset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentPlantId: "parent-1", accession: "CUSTOM-1" }),
    })
    await POST(req)
    expect(allocateNextOffsetAccession).not.toHaveBeenCalled()
    expect(createPlant).toHaveBeenCalledWith(expect.objectContaining({ accession: "CUSTOM-1" }))
  })
})

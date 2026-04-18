import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextResponse } from "next/server"
import { GET } from "./route"

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
}))
vi.mock("@/lib/db-plants", () => ({
  getPlantById: vi.fn(),
  listVegetativeChildren: vi.fn(),
}))
vi.mock("@/lib/db-seed-bank", () => ({
  getSeedBankEntryById: vi.fn(),
}))
vi.mock("@/lib/db-breeding", () => ({
  getBreedingCrossById: vi.fn(),
}))
vi.mock("@/lib/db-pollen-bank", () => ({
  getPollenBankEntryById: vi.fn(),
}))
vi.mock("@/lib/db-dispositions", () => ({
  listDispositionsForItem: vi.fn(),
}))

import { requireSession } from "@/lib/session"
import { getPlantById, listVegetativeChildren } from "@/lib/db-plants"
import { getSeedBankEntryById } from "@/lib/db-seed-bank"
import { getBreedingCrossById } from "@/lib/db-breeding"
import { getPollenBankEntryById } from "@/lib/db-pollen-bank"
import { listDispositionsForItem } from "@/lib/db-dispositions"

const validSession = { session: { userId: "user-1", email: "u@u.com", exp: 9999999999 } } as any

const basePlant = {
  id: "plant-1",
  userId: "user-1",
  name: "Test",
  species: "Sp",
  images: [],
  status: "",
  location: "",
  datePlanted: "",
  lastWatered: "",
  wateringSchedule: "",
  sunlight: "",
  height: "",
  width: "",
  category: "",
} as any

describe("GET /api/plants/[id]/lineage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(requireSession).mockReturnValue(validSession)
    vi.mocked(getPlantById).mockResolvedValue({ ...basePlant })
    vi.mocked(listVegetativeChildren).mockResolvedValue([])
    vi.mocked(listDispositionsForItem).mockResolvedValue([])
  })

  const params = Promise.resolve({ id: "plant-1" })

  it("returns 401 without session", async () => {
    vi.mocked(requireSession).mockReturnValue({
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    })
    const res = await GET(new Request("http://localhost/api/plants/plant-1/lineage"), { params })
    expect(res.status).toBe(401)
  })

  it("returns 404 when plant not found", async () => {
    vi.mocked(getPlantById).mockResolvedValue(null)
    const res = await GET(new Request("http://localhost/api/plants/plant-1/lineage"), { params })
    expect(res.status).toBe(404)
  })

  it("returns lineage bundle with nulls when no provenance links", async () => {
    const res = await GET(new Request("http://localhost/api/plants/plant-1/lineage"), { params })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.seedLot).toBeNull()
    expect(data.seedSourcePlant).toBeNull()
    expect(data.cross).toBeNull()
    expect(data.crossParents).toEqual({ mother: null, father: null, pollen: null })
    expect(data.vegetativeParent).toBeNull()
    expect(data.vegetativeChildren).toEqual([])
    expect(data.dispositions).toEqual([])
    expect(listVegetativeChildren).toHaveBeenCalledWith("plant-1", "user-1")
    expect(listDispositionsForItem).toHaveBeenCalledWith("user-1", "plant", "plant-1")
  })

  it("loads seed lot and cross when germinated from seed with breeding link", async () => {
    vi.mocked(getPlantById).mockResolvedValue({
      ...basePlant,
      germinatedFromSeedBankEntryId: "seed-1",
    })
    vi.mocked(getSeedBankEntryById).mockResolvedValue({
      id: "seed-1",
      breedingCrossId: "cross-1",
      name: "Lot",
      origin: "self_produced",
    } as any)
    vi.mocked(getBreedingCrossById).mockResolvedValue({
      id: "cross-1",
      motherPlantId: "m1",
      fatherPlantId: "f1",
      pollenBankEntryId: null,
      crossedAt: "2025-01-01",
      notes: "n",
    } as any)
    vi.mocked(getPlantById).mockImplementation(async (id: string, uid: string) => {
      if (uid !== "user-1") return null
      if (id === "plant-1")
        return { ...basePlant, id: "plant-1", germinatedFromSeedBankEntryId: "seed-1" }
      if (id === "m1") return { ...basePlant, id: "m1", name: "Mom" }
      if (id === "f1") return { ...basePlant, id: "f1", name: "Dad" }
      return null
    })
    const res = await GET(new Request("http://localhost/api/plants/plant-1/lineage"), { params })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.seedLot?.id).toBe("seed-1")
    expect(data.cross?.id).toBe("cross-1")
    expect(data.crossParents.mother?.name).toBe("Mom")
    expect(data.crossParents.father?.name).toBe("Dad")
  })

  it("loads vegetative parent when set", async () => {
    vi.mocked(getPlantById).mockImplementation(async (id: string) => {
      if (id === "plant-1")
        return { ...basePlant, id: "plant-1", vegetativeParentPlantId: "par-1" }
      if (id === "par-1") return { ...basePlant, id: "par-1", name: "Parent plant" }
      return null
    })
    const res = await GET(new Request("http://localhost/api/plants/plant-1/lineage"), { params })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.vegetativeParent?.id).toBe("par-1")
    expect(data.vegetativeParent?.name).toBe("Parent plant")
  })

  it("loads pollen from cross when pollenBankEntryId set", async () => {
    vi.mocked(getPlantById).mockResolvedValue({
      ...basePlant,
      germinatedFromSeedBankEntryId: "seed-1",
    })
    vi.mocked(getSeedBankEntryById).mockResolvedValue({
      id: "seed-1",
      breedingCrossId: "cross-1",
    } as any)
    vi.mocked(getBreedingCrossById).mockResolvedValue({
      id: "cross-1",
      motherPlantId: "m1",
      fatherPlantId: null,
      pollenBankEntryId: "pol-1",
    } as any)
    vi.mocked(getPlantById).mockImplementation(async (id: string) => {
      if (id === "plant-1")
        return { ...basePlant, germinatedFromSeedBankEntryId: "seed-1" }
      if (id === "m1") return { ...basePlant, id: "m1", name: "Mom" }
      return null
    })
    vi.mocked(getPollenBankEntryById).mockResolvedValue({ id: "pol-1", name: "Pollen vial" } as any)
    const res = await GET(new Request("http://localhost/api/plants/plant-1/lineage"), { params })
    const data = await res.json()
    expect(data.crossParents.pollen?.name).toBe("Pollen vial")
  })
})

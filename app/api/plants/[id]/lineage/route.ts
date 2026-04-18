import { NextResponse } from "next/server"
import { getBreedingCrossById } from "@/lib/db-breeding"
import { listDispositionsForItem } from "@/lib/db-dispositions"
import { getPlantById, listVegetativeChildren } from "@/lib/db-plants"
import { getPollenBankEntryById } from "@/lib/db-pollen-bank"
import { getSeedBankEntryById } from "@/lib/db-seed-bank"
import { requireSession } from "@/lib/session"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id: plantId } = await params
  if (!plantId) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 })
  }
  const plant = await getPlantById(plantId, userId)
  if (!plant) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }
  let seedLot: Awaited<ReturnType<typeof getSeedBankEntryById>> = null
  let seedSourcePlant: { id: string; name: string; accession?: string } | null = null
  let cross: Awaited<ReturnType<typeof getBreedingCrossById>> = null
  if (plant.germinatedFromSeedBankEntryId) {
    seedLot = await getSeedBankEntryById(plant.germinatedFromSeedBankEntryId, userId)
    if (seedLot?.sourcePlantId) {
      const src = await getPlantById(seedLot.sourcePlantId, userId)
      if (src) {
        seedSourcePlant = { id: src.id, name: src.name, accession: src.accession }
      }
    }
    if (seedLot?.breedingCrossId) {
      cross = await getBreedingCrossById(seedLot.breedingCrossId, userId)
    }
  }
  let motherFromCross: Awaited<ReturnType<typeof getPlantById>> = null
  let fatherFromCross: Awaited<ReturnType<typeof getPlantById>> = null
  let pollenFromCross: Awaited<ReturnType<typeof getPollenBankEntryById>> = null
  if (cross) {
    if (cross.motherPlantId) {
      motherFromCross = await getPlantById(cross.motherPlantId, userId)
    }
    if (cross.fatherPlantId) {
      fatherFromCross = await getPlantById(cross.fatherPlantId, userId)
    }
    if (cross.pollenBankEntryId) {
      pollenFromCross = await getPollenBankEntryById(cross.pollenBankEntryId, userId)
    }
  }
  let vegetativeParent: Awaited<ReturnType<typeof getPlantById>> = null
  if (plant.vegetativeParentPlantId) {
    vegetativeParent = await getPlantById(plant.vegetativeParentPlantId, userId)
  }
  const vegetativeChildren = await listVegetativeChildren(plantId, userId)
  const dispositions = await listDispositionsForItem(userId, "plant", plantId)
  return NextResponse.json({
    seedLot,
    seedSourcePlant,
    cross,
    crossParents: {
      mother: motherFromCross,
      father: fatherFromCross,
      pollen: pollenFromCross,
    },
    vegetativeParent,
    vegetativeChildren,
    dispositions,
  })
}

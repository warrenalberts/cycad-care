import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import {
  allocateNextOffsetAccession,
  createPlant,
  getPlantById,
  getPlantsByUser,
} from "@/lib/db-plants"
import type { PlantRecord } from "@/lib/db-plants"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      parentPlantId: string
      name?: string
      species?: string
      gardenId?: string
      vegetativeOffshootTypeId?: string
      vegetatedDetachedAt?: string | null
      accession?: string | null
    }
    if (!body.parentPlantId?.trim()) {
      return NextResponse.json({ error: "parentPlantId required" }, { status: 400 })
    }
    const parent = await getPlantById(body.parentPlantId.trim(), userId)
    if (!parent) {
      return NextResponse.json({ error: "Parent plant not found" }, { status: 404 })
    }
    const profile = await getProfile(userId)
    const planId = (profile?.billing?.plan as string) ?? "free"
    const config = await getSiteConfig()
    const tier = getTierFromPlan(config?.tier_limits ?? [], planId)
    if (typeof tier.maxPlants === "number" && tier.maxPlants >= 0) {
      const existing = await getPlantsByUser(userId, undefined)
      if (existing.length >= tier.maxPlants) {
        return NextResponse.json(
          { error: `Your plan allows up to ${tier.maxPlants} plants.` },
          { status: 403 }
        )
      }
    }
    const parentAcc = parent.accession?.trim()
    let accession: string | undefined
    if (body.accession != null && String(body.accession).trim()) {
      accession = String(body.accession).trim()
    } else if (parentAcc) {
      accession = await allocateNextOffsetAccession(userId, parent.id, parentAcc)
    }
    const detached =
      body.vegetatedDetachedAt?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(body.vegetatedDetachedAt.trim())
        ? body.vegetatedDetachedAt.trim()
        : undefined
    const plantPayload: PlantRecord = {
      id: "",
      userId,
      name: (body.name ?? `${parent.name} offset`).trim(),
      species: (body.species ?? parent.species ?? "").trim(),
      images: [],
      status: parent.status ?? "",
      location: parent.location ?? "",
      datePlanted: detached ?? "",
      lastWatered: "",
      wateringSchedule: parent.wateringSchedule ?? "",
      sunlight: parent.sunlight ?? "",
      height: "",
      width: "",
      category: parent.category ?? "",
      vegetativeParentPlantId: parent.id,
      vegetativeOffshootTypeId: body.vegetativeOffshootTypeId?.trim() || undefined,
      vegetatedDetachedAt: detached,
      clonalLineageRootPlantId: parent.clonalLineageRootPlantId ?? parent.id,
      gardenId: body.gardenId?.trim() || parent.gardenId,
      accession,
    }
    const created = await createPlant(plantPayload)
    await appendAudit({
      user_id: String(userId),
      entity_type: "plant",
      entity_id: String(created.id),
      action: "vegetative_offset",
      details: { parentPlantId: parent.id, accession: created.accession ?? null },
    })
    return NextResponse.json({ plant: created })
  } catch (e) {
    console.error(e)
    const msg =
      e instanceof Error && e.message.includes("unique")
        ? "Accession conflict — choose another accession"
        : "Failed to register offset"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

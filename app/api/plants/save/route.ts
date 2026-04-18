import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { createPlant, getPlantsByUser } from "@/lib/db-plants"
import type { PlantRecord } from "@/lib/db-plants"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = await request.json()
    const { plant: rawPlant } = body as { plant: PlantRecord }

    if (!rawPlant) {
      return NextResponse.json({ error: "No plant data provided" }, { status: 400 })
    }

    const profile = await getProfile(userId)
    const planId = (profile?.billing?.plan as string) ?? "free"
    const config = await getSiteConfig()
    const tier = getTierFromPlan(config?.tier_limits ?? [], planId)
    if (typeof tier.maxPlants === "number" && tier.maxPlants >= 0) {
      const existing = await getPlantsByUser(userId, undefined)
      if (existing.length >= tier.maxPlants) {
        return NextResponse.json(
          { error: `Your plan allows up to ${tier.maxPlants} plants. Upgrade to add more.` },
          { status: 403 }
        )
      }
    }
    const maxImages = typeof tier.maxImagesPerPlant === "number" && tier.maxImagesPerPlant >= 0
      ? tier.maxImagesPerPlant
      : undefined
    const images = Array.isArray(rawPlant.images) ? rawPlant.images : []
    const trimmedImages = maxImages !== undefined ? images.slice(0, maxImages) : images
    const plant = { ...rawPlant, userId, images: trimmedImages }
    const created = await createPlant(plant)

    await appendAudit({
      user_id: String(userId),
      entity_type: "plant",
      entity_id: String(created.id),
      action: "create",
      details: {
        name: created.name,
        species: created.species,
        gardenId: created.gardenId ?? null,
        height: created.height ?? null,
        width: created.width ?? null,
      },
    })

    return NextResponse.json({ success: true, plant: created })
  } catch (error) {
    console.error("Error saving plant:", error)
    return NextResponse.json({ error: "Failed to save plant" }, { status: 500 })
  }
}

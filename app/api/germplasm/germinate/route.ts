import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { createPlant, getPlantsByUser } from "@/lib/db-plants"
import type { PlantRecord } from "@/lib/db-plants"
import { getSeedBankEntryById } from "@/lib/db-seed-bank"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      seedBankEntryId: string
      name?: string
      gardenId?: string
      datePlanted?: string
    }
    if (!body.seedBankEntryId?.trim()) {
      return NextResponse.json({ error: "seedBankEntryId required" }, { status: 400 })
    }
    const seed = await getSeedBankEntryById(body.seedBankEntryId.trim(), userId)
    if (!seed) {
      return NextResponse.json({ error: "Seed lot not found" }, { status: 404 })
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
    const plantPayload: PlantRecord = {
      id: "",
      userId,
      name: (body.name ?? seed.name).trim() || seed.name,
      species: seed.species ?? "",
      images: [],
      status: "",
      location: "",
      datePlanted: body.datePlanted?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(body.datePlanted.trim())
        ? body.datePlanted.trim()
        : "",
      lastWatered: "",
      wateringSchedule: "",
      sunlight: "",
      height: "",
      width: "",
      category: "",
      germinatedFromSeedBankEntryId: seed.id,
      gardenId: body.gardenId?.trim() || undefined,
    }
    const created = await createPlant(plantPayload)
    await appendAudit({
      user_id: String(userId),
      entity_type: "plant",
      entity_id: String(created.id),
      action: "germinate_from_seed",
      details: { seedBankEntryId: seed.id, name: created.name },
    })
    return NextResponse.json({ plant: created })
  } catch (e) {
    console.error(e)
    const msg =
      e instanceof Error && e.message.includes("unique")
        ? "Accession or unique constraint conflict"
        : "Failed to create plant from seed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

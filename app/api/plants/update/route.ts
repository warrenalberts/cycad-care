import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { ensurePrimaryImageIndexColumn, getPlantById, updatePlant } from "@/lib/db-plants"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

function jsonError(message: string, status: number) {
  return new NextResponse(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

export async function POST(request: Request) {
  try {
    const auth = requireSession(request)
    if ("response" in auth) return auth.response
    const userId = auth.session.userId

    const { id, updates } = (await request.json()) as {
      id: string
      updates: Record<string, unknown>
    }

    if (!id) {
      return jsonError("Missing id", 400)
    }

    if (updates && typeof updates.primaryImageIndex === "number") {
      await ensurePrimaryImageIndexColumn()
    }

    const current = await getPlantById(id, userId)
    if (!current) {
      return jsonError("Plant not found", 404)
    }

    let appliedUpdates = { ...updates }
    const profile = await getProfile(userId)
    const planId = (profile?.billing?.plan as string) ?? "free"
    const config = await getSiteConfig()
    const tier = getTierFromPlan(config?.tier_limits ?? [], planId)
    if (typeof tier.maxImagesPerPlant === "number" && tier.maxImagesPerPlant >= 0) {
      if (Array.isArray(updates.imageRecords)) {
        appliedUpdates = { ...updates, imageRecords: (updates.imageRecords as { url: string; uploadedAt: string; note?: string }[]).slice(0, tier.maxImagesPerPlant) }
      } else if (Array.isArray(updates.images)) {
        appliedUpdates = { ...updates, images: (updates.images as unknown[]).slice(0, tier.maxImagesPerPlant) }
      }
    }

    const updateDate = new Date().toISOString().split("T")[0]
    const historicPhotos = [...(current.historicPhotos ?? [])]
    if (current.images?.length) {
      historicPhotos.push({ date: updateDate, images: current.images })
    }
    const history = [...(current.history ?? [])]
    const changes = Object.entries(appliedUpdates)
      .filter(([key, value]) => key !== "images" && key !== "imageRecords" && current[key as keyof typeof current] !== value)
      .map(([key, value]) => ({ field: key, oldValue: current[key as keyof typeof current], newValue: value }))
    if (changes.length) history.push({ date: updateDate, changes })
    const keptHistory = history.slice(-50)
    const keptPhotos = historicPhotos.slice(-20)

    const updated = await updatePlant(id, userId, {
      ...appliedUpdates,
      history: keptHistory,
      historicPhotos: keptPhotos,
    })
    if (!updated) return jsonError("Plant not found", 404)

    const changeSummary = Object.entries(updates)
      .filter(([k]) => k !== "images" && k !== "imageRecords")
      .map(([key, value]) => ({ field: key, oldValue: current[key as keyof typeof current], newValue: value }))
    await appendAudit({
      user_id: String(userId),
      entity_type: "plant",
      entity_id: String(id),
      action: "update",
      details: {
        name: updated.name,
        gardenId: updated.gardenId ?? null,
        changes: changeSummary,
      },
    })

    return NextResponse.json({ plant: updated })
  } catch (error) {
    const raw =
      typeof (error as { message?: unknown })?.message === "string"
        ? (error as { message: string }).message
        : error instanceof Error
          ? error.message
          : String(error ?? "Failed to update plant")
    const message = typeof raw === "string" && raw.length > 0 ? raw : "Failed to update plant"
    console.error("Error updating plant:", error)
    return jsonError(message, 500)
  }
}

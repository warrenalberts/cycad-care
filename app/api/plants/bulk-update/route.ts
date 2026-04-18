import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan } from "@/lib/db-site-data"
import { getPlantById, updatePlant } from "@/lib/db-plants"
import { appendAudit } from "@/lib/audit"

const ALLOWED_BULK_KEYS = ["status", "category", "lastWatered"] as const

/** POST - Bulk update plants. Requires tier that includes "bulk" in menuItems. */
export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const profile = await getProfile(userId)
  const planId = (profile?.billing?.plan as string) ?? "free"
  const config = await getSiteConfig()
  const tier = getTierFromPlan(config?.tier_limits ?? [], planId)
  if (!tier.menuItems?.includes("bulk")) {
    return NextResponse.json(
      { error: "Bulk operations are not included in your plan." },
      { status: 403 }
    )
  }

  try {
    const body = (await request.json()) as { plantIds?: string[]; updates?: Record<string, unknown> }
    const { plantIds = [], updates = {} } = body

    if (!Array.isArray(plantIds) || plantIds.length === 0) {
      return NextResponse.json({ error: "plantIds must be a non-empty array" }, { status: 400 })
    }

    const allowedUpdates: Record<string, unknown> = {}
    for (const key of ALLOWED_BULK_KEYS) {
      if (updates[key] !== undefined) allowedUpdates[key] = updates[key]
    }
    if (Object.keys(allowedUpdates).length === 0) {
      return NextResponse.json({ error: "updates must include at least one of: status, category, lastWatered" }, { status: 400 })
    }

    const today = new Date().toISOString().split("T")[0]
    const updated: string[] = []
    const notFound: string[] = []

    for (const id of plantIds) {
      const current = await getPlantById(id, userId)
      if (!current) {
        notFound.push(id)
        continue
      }
      const historicPhotos = [...(current.historicPhotos ?? [])]
      if (current.images?.length) {
        historicPhotos.push({ date: today, images: current.images })
      }
      const history = [...(current.history ?? [])]
      const changes = Object.entries(allowedUpdates)
        .filter(([key, value]) => current[key as keyof typeof current] !== value)
        .map(([key, value]) => ({ field: key, oldValue: current[key as keyof typeof current], newValue: value }))
      if (changes.length) history.push({ date: today, changes })
      const keptHistory = history.slice(-50)
      const keptPhotos = historicPhotos.slice(-20)

      const updatedPlant = await updatePlant(id, userId, {
        ...allowedUpdates,
        history: keptHistory,
        historicPhotos: keptPhotos,
      })
      if (updatedPlant) updated.push(id)
    }

    await appendAudit({
      user_id: userId,
      entity_type: "bulk",
      entity_id: "plants",
      action: "bulk_update",
      details: { plantIds: updated, updates: allowedUpdates, notFound },
    })

    return NextResponse.json({ updated, notFound })
  } catch (error) {
    console.error("Bulk update error:", error)
    return NextResponse.json({ error: "Bulk update failed" }, { status: 500 })
  }
}

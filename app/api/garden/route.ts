import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getGardensByUser, getGardenById, createGarden, updateGarden } from "@/lib/db-gardens"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const { searchParams } = new URL(request.url)
  const gardenId = searchParams.get("gardenId")

  try {
    if (gardenId) {
      const garden = await getGardenById(userId, gardenId)
      return NextResponse.json({ garden })
    }
    const gardens = await getGardensByUser(userId)
    return NextResponse.json({ gardens })
  } catch (error) {
    console.error("Error reading garden layout:", error)
    return NextResponse.json({ gardens: [], error: "Failed to read garden layout" })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as { name: string; width?: number; height?: number }
    const { name, width = 1000, height = 600 } = body

    if (!name?.trim()) {
      return NextResponse.json({ error: "name required" }, { status: 400 })
    }

    const newGarden = await createGarden(userId, { name: name.trim(), width, height })

    await appendAudit({
      user_id: String(userId),
      entity_type: "garden",
      entity_id: newGarden.id,
      action: "create",
      details: { name: newGarden.name, width: newGarden.width, height: newGarden.height },
    })

    return NextResponse.json({ garden: newGarden })
  } catch (error) {
    console.error("Error creating garden:", error)
    return NextResponse.json(
      { error: "Failed to create garden" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as {
      gardenId: string
      name?: string
      width?: number
      height?: number
      plantPositions?: Array<{ plantId: string; x: number; y: number; zoneLabel?: string }>
      backgroundImageUrl?: string | null
    }
    const { gardenId, name, width, height, plantPositions, backgroundImageUrl } = body

    if (!gardenId) {
      return NextResponse.json({ error: "gardenId required" }, { status: 400 })
    }

    const before = await getGardenById(userId, gardenId)
    if (!before) {
      return NextResponse.json({ error: "Garden not found" }, { status: 404 })
    }

    const updates: { name?: string; width?: number; height?: number; plantPositions?: { plantId: string; x: number; y: number; zoneLabel: string }[]; backgroundImageUrl?: string | null } = {}
    if (name !== undefined) updates.name = name.trim()
    if (width !== undefined && width >= 200) updates.width = width
    if (height !== undefined && height >= 200) updates.height = height
    if (plantPositions !== undefined) {
      updates.plantPositions = plantPositions.map((p, i) => ({
        plantId: p.plantId,
        x: p.x,
        y: p.y,
        zoneLabel: p.zoneLabel ?? String(i + 1),
      }))
    }
    if (backgroundImageUrl !== undefined) updates.backgroundImageUrl = backgroundImageUrl

    const garden = await updateGarden(userId, gardenId, updates)
    if (!garden) return NextResponse.json({ error: "Garden not found" }, { status: 404 })

    const details: Record<string, unknown> = {}
    if (name !== undefined) details.name = { old: before.name, new: garden.name }
    if (width !== undefined && width >= 200) details.width = { old: before.width, new: garden.width }
    if (height !== undefined && height >= 200) details.height = { old: before.height, new: garden.height }
    if (plantPositions !== undefined)
      details.plantPositionsCount = { old: before.plantPositions.length, new: garden.plantPositions.length }
    if (backgroundImageUrl !== undefined)
      details.backgroundImageUrl = {
        old: before.backgroundImageUrl ? "set" : null,
        new: garden.backgroundImageUrl ? "set" : null,
      }
    await appendAudit({
      user_id: String(userId),
      entity_type: "garden",
      entity_id: String(gardenId),
      action: "update",
      details: Object.keys(details).length ? details : { updated: true },
    })

    return NextResponse.json({ garden })
  } catch (error) {
    console.error("Error updating garden:", error)
    return NextResponse.json(
      { error: "Failed to update garden" },
      { status: 500 }
    )
  }
}

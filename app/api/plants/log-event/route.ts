import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getPlantById, updatePlant } from "@/lib/db-plants"
import { getPlantEventTypes } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as {
      plantId?: string
      eventTypeId?: string
      date?: string
      number?: number
    }
    const { plantId, eventTypeId, date, number } = body

    if (!plantId || !eventTypeId || !date) {
      return NextResponse.json(
        { error: "plantId, eventTypeId and date are required" },
        { status: 400 }
      )
    }

    const eventTypes = await getPlantEventTypes()
    const eventType = eventTypes.find((e) => e.id === eventTypeId)
    if (!eventType) {
      return NextResponse.json({ error: "Unknown event type" }, { status: 400 })
    }

    if (eventType.fields.includes("number") && (number === undefined || number === null)) {
      return NextResponse.json(
        { error: `Event type "${eventType.label}" requires a number` },
        { status: 400 }
      )
    }

    const plant = await getPlantById(plantId, userId)
    if (!plant) {
      return NextResponse.json({ error: "Plant not found" }, { status: 404 })
    }

    const loggedAt = new Date().toISOString()
    const eventPayload: { type: string; date: string; number?: number; loggedAt: string } = {
      type: eventTypeId,
      date,
      loggedAt,
    }
    if (eventType.fields.includes("number") && number !== undefined && number !== null) {
      eventPayload.number = Number(number)
    }

    const events = [...(plant.events ?? []), eventPayload]
    const historyEntry = {
      date: loggedAt.split("T")[0],
      type: "event",
      eventType: eventTypeId,
      eventLabel: eventType.label,
      details: eventPayload,
    }
    const history = [...(plant.history ?? []), historyEntry].slice(-100)

    const count = eventPayload.number ?? 1
    const recordEntry = { date, count }

    const updates: { events: typeof events; history: typeof history; leafSproutRecords?: { date: string; count: number }[]; floweringRecords?: { date: string; count: number }[] } = { events, history }

    if (eventTypeId === "new-flush") {
      const leafSproutRecords = [...(plant.leafSproutRecords ?? []), recordEntry].sort((a, b) =>
        (a.date || "").localeCompare(b.date || "")
      )
      updates.leafSproutRecords = leafSproutRecords
    } else if (eventTypeId === "cone") {
      const floweringRecords = [...(plant.floweringRecords ?? []), recordEntry].sort((a, b) =>
        (a.date || "").localeCompare(b.date || "")
      )
      updates.floweringRecords = floweringRecords
    }

    const updated = await updatePlant(plantId, userId, updates)
    if (!updated) return NextResponse.json({ error: "Plant not found" }, { status: 404 })

    await appendAudit({
      user_id: String(userId),
      entity_type: "plant",
      entity_id: String(plantId),
      action: "event",
      details: {
        name: plant.name,
        gardenId: plant.gardenId ?? null,
        eventType: eventTypeId,
        eventLabel: eventType.label,
        date,
        number: eventPayload.number,
      },
    })

    return NextResponse.json({ plant: updated })
  } catch (error) {
    console.error("Error logging plant event:", error)
    return NextResponse.json(
      { error: "Failed to log event" },
      { status: 500 }
    )
  }
}

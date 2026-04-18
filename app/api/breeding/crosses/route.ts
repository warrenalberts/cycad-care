import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { createBreedingCross, listBreedingCrosses } from "@/lib/db-breeding"
import { getPlantById } from "@/lib/db-plants"
import { getPollenBankEntryById } from "@/lib/db-pollen-bank"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  try {
    const crosses = await listBreedingCrosses(auth.session.userId)
    return NextResponse.json({ crosses })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ crosses: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      name?: string
      motherPlantId: string
      fatherPlantId?: string | null
      pollenBankEntryId?: string | null
      crossedAt?: string | null
      notes?: string
    }
    if (!body.motherPlantId?.trim()) {
      return NextResponse.json({ error: "Mother plant is required" }, { status: 400 })
    }
    const mother = await getPlantById(body.motherPlantId.trim(), userId)
    if (!mother) {
      return NextResponse.json({ error: "Mother plant not found" }, { status: 404 })
    }
    if (body.fatherPlantId?.trim()) {
      const father = await getPlantById(body.fatherPlantId.trim(), userId)
      if (!father) {
        return NextResponse.json({ error: "Father plant not found" }, { status: 404 })
      }
    }
    if (body.pollenBankEntryId?.trim()) {
      const pollen = await getPollenBankEntryById(body.pollenBankEntryId.trim(), userId)
      if (!pollen) {
        return NextResponse.json({ error: "Pollen bank entry not found" }, { status: 404 })
      }
    }
    const cross = await createBreedingCross({
      userId,
      name: body.name,
      motherPlantId: body.motherPlantId.trim(),
      fatherPlantId: body.fatherPlantId?.trim() || null,
      pollenBankEntryId: body.pollenBankEntryId?.trim() || null,
      crossedAt: body.crossedAt ?? null,
      notes: body.notes,
    })
    await appendAudit({
      user_id: String(userId),
      entity_type: "breeding_cross",
      entity_id: String(cross.id),
      action: "create",
      details: {
        motherPlantId: cross.motherPlantId,
        fatherPlantId: cross.fatherPlantId,
        hasPollenBank: Boolean(cross.pollenBankEntryId),
      },
    })
    return NextResponse.json({ cross })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create cross"
    console.error(e)
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}

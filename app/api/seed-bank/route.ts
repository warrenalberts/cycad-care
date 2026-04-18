import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getSeedBankByUser, createSeedBankEntry } from "@/lib/db-seed-bank"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const entries = await getSeedBankByUser(userId)
    return NextResponse.json({ entries })
  } catch (error) {
    console.error("Error fetching seed bank:", error)
    return NextResponse.json({ entries: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      name: string
      species?: string
      dateObtained?: string | null
      pricePaid?: string
      soilMixtureId?: string | null
      notes?: string
      origin?: string
      breedingCrossId?: string | null
      accession?: string | null
      sourcePlantId?: string | null
    }
    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    const entry = await createSeedBankEntry({
      userId,
      name: body.name.trim(),
      species: body.species,
      dateObtained: body.dateObtained,
      pricePaid: body.pricePaid,
      soilMixtureId: body.soilMixtureId ?? null,
      notes: body.notes,
      origin: body.origin,
      breedingCrossId: body.breedingCrossId ?? null,
      accession: body.accession ?? null,
      sourcePlantId: body.sourcePlantId ?? null,
    })
    await appendAudit({
      user_id: String(userId),
      entity_type: "seed_bank_entry",
      entity_id: String(entry.id),
      action: "create",
      details: { name: entry.name, origin: entry.origin },
    })
    return NextResponse.json({ entry })
  } catch (error) {
    console.error("Error creating seed bank entry:", error)
    const msg = error instanceof Error ? error.message : "Failed to create entry"
    if (msg.includes("Source plant")) {
      return NextResponse.json({ error: msg }, { status: 400 })
    }
    return NextResponse.json({ error: "Failed to create entry" }, { status: 500 })
  }
}

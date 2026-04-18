import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getSeedBankEntryById, updateSeedBankEntry, deleteSeedBankEntry } from "@/lib/db-seed-bank"
import { requireSession } from "@/lib/session"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const entry = await getSeedBankEntryById(id, userId)
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ entry })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  try {
    const body = (await request.json()) as {
      name?: string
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
    const entry = await updateSeedBankEntry(id, userId, {
      name: body.name,
      species: body.species,
      dateObtained: body.dateObtained,
      pricePaid: body.pricePaid,
      soilMixtureId: body.soilMixtureId,
      notes: body.notes,
      origin: body.origin,
      breedingCrossId: body.breedingCrossId,
      accession: body.accession,
      sourcePlantId: body.sourcePlantId,
    })
    if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await appendAudit({
      user_id: String(userId),
      entity_type: "seed_bank_entry",
      entity_id: String(id),
      action: "update",
      details: { origin: entry.origin },
    })
    return NextResponse.json({ entry })
  } catch (error) {
    console.error("Error updating seed bank entry:", error)
    const msg = error instanceof Error ? error.message : ""
    if (msg.includes("Source plant")) {
      return NextResponse.json({ error: msg }, { status: 400 })
    }
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code: unknown }).code)
        : ""
    if (code === "23505") {
      return NextResponse.json(
        { error: "That accession is already used on another seed entry." },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: "Failed to update" }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const deleted = await deleteSeedBankEntry(id, userId)
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

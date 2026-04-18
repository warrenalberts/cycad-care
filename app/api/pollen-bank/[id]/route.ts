import { NextResponse } from "next/server"
import { getPollenBankEntryById, updatePollenBankEntry, deletePollenBankEntry } from "@/lib/db-pollen-bank"
import { requireSession } from "@/lib/session"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const entry = await getPollenBankEntryById(id, userId)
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
      sourcePlantId?: string | null
      collectedAt?: string | null
      storageNotes?: string
      notes?: string
      accession?: string | null
    }
    const entry = await updatePollenBankEntry(id, userId, {
      name: body.name,
      sourcePlantId: body.sourcePlantId,
      collectedAt: body.collectedAt,
      storageNotes: body.storageNotes,
      notes: body.notes,
      accession: body.accession,
    })
    if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ entry })
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update"
    console.error("Error updating pollen bank entry:", error)
    if (msg.includes("Source plant")) {
      return NextResponse.json({ error: msg }, { status: 400 })
    }
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code: unknown }).code)
        : ""
    if (code === "23505") {
      return NextResponse.json(
        { error: "That accession is already used on another pollen entry." },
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
  const deleted = await deletePollenBankEntry(id, userId)
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

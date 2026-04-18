import { NextResponse } from "next/server"
import { getPollenBankByUser, createPollenBankEntry } from "@/lib/db-pollen-bank"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const entries = await getPollenBankByUser(userId)
    return NextResponse.json({ entries })
  } catch (error) {
    console.error("Error fetching pollen bank:", error)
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
      sourcePlantId?: string | null
      collectedAt?: string | null
      storageNotes?: string
      notes?: string
      accession?: string | null
    }
    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    const entry = await createPollenBankEntry({
      userId,
      name: body.name.trim(),
      sourcePlantId: body.sourcePlantId ?? null,
      collectedAt: body.collectedAt,
      storageNotes: body.storageNotes,
      notes: body.notes,
      accession: body.accession ?? null,
    })
    return NextResponse.json({ entry })
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to create entry"
    console.error("Error creating pollen bank entry:", error)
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
    return NextResponse.json({ error: "Failed to create entry" }, { status: 500 })
  }
}

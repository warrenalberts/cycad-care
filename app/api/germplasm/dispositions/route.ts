import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import {
  createGermplasmDisposition,
  listDispositionsForItem,
  type GermplasmItemType,
} from "@/lib/db-dispositions"
import { requireSession } from "@/lib/session"

const ITEM_TYPES: GermplasmItemType[] = ["plant", "seed_bank_entry", "pollen_bank_entry"]

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const { searchParams } = new URL(request.url)
  const itemType = searchParams.get("itemType") as GermplasmItemType | null
  const itemId = searchParams.get("itemId")
  if (!itemType || !itemId || !ITEM_TYPES.includes(itemType)) {
    return NextResponse.json({ error: "itemType and itemId required" }, { status: 400 })
  }
  try {
    const dispositions = await listDispositionsForItem(auth.session.userId, itemType, itemId)
    return NextResponse.json({ dispositions })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ dispositions: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      itemType: GermplasmItemType
      itemId: string
      disposition: string
      occurredAt?: string | null
      counterparty?: string
      snapshot?: Record<string, unknown>
    }
    if (!body.itemType || !ITEM_TYPES.includes(body.itemType)) {
      return NextResponse.json({ error: "Invalid itemType" }, { status: 400 })
    }
    if (!body.itemId?.trim() || !body.disposition?.trim()) {
      return NextResponse.json({ error: "itemId and disposition required" }, { status: 400 })
    }
    const d = await createGermplasmDisposition({
      userId,
      itemType: body.itemType,
      itemId: body.itemId.trim(),
      disposition: body.disposition.trim(),
      occurredAt: body.occurredAt ?? null,
      counterparty: body.counterparty,
      snapshot: body.snapshot,
    })
    await appendAudit({
      user_id: String(userId),
      entity_type: "germplasm_disposition",
      entity_id: String(d.id),
      action: "create",
      details: {
        itemType: d.itemType,
        itemId: d.itemId,
        disposition: d.disposition,
      },
    })
    return NextResponse.json({ disposition: d })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to record disposition" }, { status: 500 })
  }
}

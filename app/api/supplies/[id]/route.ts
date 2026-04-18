import { NextResponse } from "next/server"
import {
  getGardenSupplyById,
  updateGardenSupply,
  deleteGardenSupply,
} from "@/lib/db-supplies"
import { requireSession } from "@/lib/session"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const supply = await getGardenSupplyById(id, userId)
  if (!supply) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ supply })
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
      type?: "fertilizer" | "fungicide" | "other"
      description?: string
      quantity?: string
      unit?: string
    }
    const supply = await updateGardenSupply(id, userId, {
      name: body.name,
      type: body.type,
      description: body.description,
      quantity: body.quantity,
      unit: body.unit,
    })
    if (!supply) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ supply })
  } catch (error) {
    console.error("Error updating supply:", error)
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
  const deleted = await deleteGardenSupply(id, userId)
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

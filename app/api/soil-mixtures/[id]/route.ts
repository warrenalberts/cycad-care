import { NextResponse } from "next/server"
import {
  getSoilMixtureById,
  updateSoilMixture,
  deleteSoilMixture,
} from "@/lib/db-soil-mixtures"
import { requireSession } from "@/lib/session"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const mixture = await getSoilMixtureById(id, userId)
  if (!mixture) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ mixture })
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
      description?: string
      ingredients?: { name: string; proportion?: string }[]
    }
    const mixture = await updateSoilMixture(id, userId, {
      name: body.name,
      description: body.description,
      ingredients: Array.isArray(body.ingredients) ? body.ingredients : undefined,
    })
    if (!mixture) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ mixture })
  } catch (error) {
    console.error("Error updating soil mixture:", error)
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
  const deleted = await deleteSoilMixture(id, userId)
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

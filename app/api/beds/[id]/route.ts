import { NextResponse } from "next/server"
import {
  getGardenBedById,
  updateGardenBed,
  deleteGardenBed,
} from "@/lib/db-beds"
import type { SunExposure } from "@/lib/db-beds"
import { requireSession } from "@/lib/session"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(_request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const bed = await getGardenBedById(id, userId)
  if (!bed) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ bed })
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
      soilMixtureId?: string | null
      sunExposure?: SunExposure
    }
    const bed = await updateGardenBed(id, userId, {
      name: body.name,
      soilMixtureId: body.soilMixtureId,
      sunExposure: body.sunExposure,
    })
    if (!bed) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ bed })
  } catch (error) {
    console.error("Error updating bed:", error)
    return NextResponse.json({ error: "Failed to update" }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(_request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  const deleted = await deleteGardenBed(id, userId)
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

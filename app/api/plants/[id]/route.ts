import { NextResponse } from "next/server"
import { getPlantById } from "@/lib/db-plants"
import { requireSession } from "@/lib/session"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const { id: plantId } = await params
  if (!plantId) {
    return NextResponse.json({ error: "Plant ID required" }, { status: 400 })
  }

  const plant = await getPlantById(plantId, userId)
  if (!plant) {
    return NextResponse.json({ error: "Plant not found" }, { status: 404 })
  }

  return NextResponse.json({ plant })
}

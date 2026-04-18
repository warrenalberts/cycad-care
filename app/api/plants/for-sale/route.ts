import { NextResponse } from "next/server"
import { getPlantsForSale } from "@/lib/db-plants"
import { requireSession } from "@/lib/session"

/** GET - plants marked for sale by others, visible to the current user (everyone or friends). Each plant includes seller: { id, name }. */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const viewerUserId = auth.session.userId

  try {
    const plants = await getPlantsForSale(viewerUserId)
    return NextResponse.json({ plants })
  } catch (error) {
    console.error("Error fetching plants for sale:", error)
    return NextResponse.json({ error: "Failed to load plants for sale" }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { getPlantsByUser } from "@/lib/db-plants"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const { searchParams } = new URL(request.url)
  const gardenId = searchParams.get("gardenId")

  try {
    const plants = await getPlantsByUser(userId, gardenId ?? undefined)
    return NextResponse.json({ plants })
  } catch (error) {
    console.error("Error fetching plants:", error)
    return NextResponse.json({ plants: [] })
  }
}

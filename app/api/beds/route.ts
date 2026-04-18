import { NextResponse } from "next/server"
import { getGardenBedsByGarden, getGardenBedsByUser, createGardenBed } from "@/lib/db-beds"
import type { SunExposure } from "@/lib/db-beds"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const gardenId = new URL(request.url).searchParams.get("gardenId")
  try {
    if (!gardenId?.trim() || gardenId.trim() === "all") {
      const beds = await getGardenBedsByUser(userId)
      return NextResponse.json({ beds })
    }
    const beds = await getGardenBedsByGarden(userId, gardenId.trim())
    return NextResponse.json({ beds })
  } catch (error) {
    console.error("Error fetching beds:", error)
    return NextResponse.json({ beds: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      gardenId: string
      name: string
      soilMixtureId?: string | null
      sunExposure?: SunExposure
    }
    const { gardenId, name, soilMixtureId, sunExposure } = body
    if (!gardenId?.trim()) {
      return NextResponse.json({ error: "gardenId is required" }, { status: 400 })
    }
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    const bed = await createGardenBed({
      userId,
      gardenId: gardenId.trim(),
      name: name.trim(),
      soilMixtureId: soilMixtureId ?? null,
      sunExposure: sunExposure ?? "",
    })
    return NextResponse.json({ bed })
  } catch (error) {
    console.error("Error creating bed:", error)
    return NextResponse.json({ error: "Failed to create bed" }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { getSoilMixturesByUser, createSoilMixture } from "@/lib/db-soil-mixtures"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const mixtures = await getSoilMixturesByUser(userId)
    return NextResponse.json({ mixtures })
  } catch (error) {
    console.error("Error fetching soil mixtures:", error)
    return NextResponse.json({ mixtures: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      name: string
      description?: string
      ingredients?: { name: string; proportion?: string }[]
    }
    const { name, description, ingredients } = body
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    const mixture = await createSoilMixture({
      userId,
      name: name.trim(),
      description: description?.trim(),
      ingredients: Array.isArray(ingredients) ? ingredients : undefined,
    })
    return NextResponse.json({ mixture })
  } catch (error) {
    console.error("Error creating soil mixture:", error)
    return NextResponse.json({ error: "Failed to create soil mixture" }, { status: 500 })
  }
}

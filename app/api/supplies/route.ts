import { NextResponse } from "next/server"
import { getGardenSuppliesByUser, createGardenSupply } from "@/lib/db-supplies"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const supplies = await getGardenSuppliesByUser(userId)
    return NextResponse.json({ supplies })
  } catch (error) {
    console.error("Error fetching supplies:", error)
    return NextResponse.json({ supplies: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  try {
    const body = (await request.json()) as {
      name: string
      type?: "fertilizer" | "fungicide" | "other"
      description?: string
      quantity?: string
      unit?: string
    }
    const { name, type, description, quantity, unit } = body
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    const supply = await createGardenSupply({
      userId,
      name: name.trim(),
      type: type === "fertilizer" || type === "fungicide" ? type : "other",
      description: description?.trim(),
      quantity: quantity?.trim(),
      unit: unit?.trim(),
    })
    return NextResponse.json({ supply })
  } catch (error) {
    console.error("Error creating supply:", error)
    return NextResponse.json({ error: "Failed to create supply" }, { status: 500 })
  }
}

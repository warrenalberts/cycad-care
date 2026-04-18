import { NextResponse } from "next/server"
import { getPlantEventTypes } from "@/lib/db-site-data"

export async function GET() {
  try {
    const eventTypes = await getPlantEventTypes()
    return NextResponse.json({ eventTypes })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ eventTypes: [] })
  }
}

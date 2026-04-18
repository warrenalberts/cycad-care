import { NextResponse } from "next/server"
import { asOfDateFromRequest } from "@/lib/as-of-from-request"
import { getPlantSunlight } from "@/lib/db-site-data"

export async function GET(request: Request) {
  try {
    const sunlight = await getPlantSunlight(asOfDateFromRequest(request))
    return NextResponse.json({ sunlight })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ sunlight: [] })
  }
}

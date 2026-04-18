import { NextResponse } from "next/server"
import { asOfDateFromRequest } from "@/lib/as-of-from-request"
import { getPlantSpecies } from "@/lib/db-site-data"

export async function GET(request: Request) {
  try {
    const species = await getPlantSpecies(asOfDateFromRequest(request))
    return NextResponse.json({ species })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ species: [] })
  }
}

import { NextResponse } from "next/server"
import { asOfDateFromRequest } from "@/lib/as-of-from-request"
import { getPlantOffshootTypes } from "@/lib/db-site-data"

export async function GET(request: Request) {
  try {
    const offshootTypes = await getPlantOffshootTypes(asOfDateFromRequest(request))
    return NextResponse.json({ offshootTypes })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ offshootTypes: [] })
  }
}

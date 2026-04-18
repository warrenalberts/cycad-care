import { NextResponse } from "next/server"
import { asOfDateFromRequest } from "@/lib/as-of-from-request"
import { getPlantCategories } from "@/lib/db-site-data"

export async function GET(request: Request) {
  try {
    const categories = await getPlantCategories(asOfDateFromRequest(request))
    return NextResponse.json({ categories })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ categories: [] })
  }
}

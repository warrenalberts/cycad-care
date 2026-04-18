import { NextResponse } from "next/server"
import { asOfDateFromRequest } from "@/lib/as-of-from-request"
import { getPlantStatuses } from "@/lib/db-site-data"

export async function GET(request: Request) {
  try {
    const statuses = await getPlantStatuses(asOfDateFromRequest(request))
    return NextResponse.json({ statuses })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ statuses: [] })
  }
}

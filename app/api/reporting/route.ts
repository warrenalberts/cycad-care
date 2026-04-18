import { NextResponse } from "next/server"
import { getReportingByUser } from "@/lib/db-reporting"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const { searchParams } = new URL(request.url)
  const gardenId = searchParams.get("gardenId")

  try {
    const { report, trends, categoryValue } = await getReportingByUser(userId, gardenId ?? undefined)
    return NextResponse.json({ report, trends, categoryValue })
  } catch (error) {
    console.error("Error reading reporting data:", error)
    return NextResponse.json(
      { error: "Failed to read reporting data" },
      { status: 500 }
    )
  }
}

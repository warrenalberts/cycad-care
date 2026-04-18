import { NextResponse } from "next/server"
import { getGardenStats } from "@/lib/db-stats"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const { searchParams } = new URL(request.url)
  const gardenId = searchParams.get("gardenId")

  try {
    const { stats } = await getGardenStats(userId, gardenId ?? undefined)
    return NextResponse.json({ stats })
  } catch (error) {
    console.error("Error fetching stats:", error)
    return NextResponse.json({
      stats: {
        totalPlants: 0,
        thriving: 0,
        healthy: 0,
        growing: 0,
        needsAttention: 0,
        todaysTasks: [],
        recentActivity: [],
      },
    })
  }
}

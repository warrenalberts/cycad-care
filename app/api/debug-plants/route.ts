import { NextResponse } from "next/server"
import { query } from "@/lib/db"

/** GET: return plant counts (total and per user) to verify import. */
export async function GET() {
  try {
    const { rows: totalRows } = await query<{ count: string }>("SELECT COUNT(*) AS count FROM plants")
    const total = totalRows[0] ? parseInt(totalRows[0].count, 10) : 0
    const { rows: byUser } = await query<{ user_id: string; count: string }>(
      "SELECT user_id, COUNT(*) AS count FROM plants GROUP BY user_id ORDER BY user_id"
    )
    const byUserId: Record<string, number> = {}
    for (const r of byUser) {
      byUserId[r.user_id] = parseInt(r.count, 10)
    }
    return NextResponse.json({
      total,
      byUserId,
      note: "Plants in JSON are all for user_id '1' (metric@demo.com). Log in as metric@demo.com to see them.",
    })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    )
  }
}

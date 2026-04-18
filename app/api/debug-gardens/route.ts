import { NextResponse } from "next/server"
import { query } from "@/lib/db"

/** GET: return garden counts and list to verify import. */
export async function GET() {
  try {
    const { rows: totalRows } = await query<{ count: string }>("SELECT COUNT(*) AS count FROM gardens")
    const total = totalRows[0] ? parseInt(totalRows[0].count, 10) : 0
    const { rows: byUser } = await query<{ user_id: string; count: string }>(
      "SELECT user_id, COUNT(*) AS count FROM gardens GROUP BY user_id ORDER BY user_id"
    )
    const byUserId: Record<string, number> = {}
    for (const r of byUser) {
      byUserId[r.user_id] = parseInt(r.count, 10)
    }
    const { rows: list } = await query<{ id: string; user_id: string; name: string }>(
      "SELECT id, user_id, name FROM gardens ORDER BY user_id, id"
    )
    return NextResponse.json({
      total,
      byUserId,
      gardens: list,
      note: "Log in as metric@demo.com (user 1) to see 2 gardens from JSON. Run Import at /api/import-json if empty.",
    })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e), total: 0, byUserId: {}, gardens: [] },
      { status: 500 }
    )
  }
}

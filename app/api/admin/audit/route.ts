import { NextResponse } from "next/server"
import { getAuditEntries, type AuditFilters } from "@/lib/audit"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  try {
    const { searchParams } = new URL(request.url)

    const filters: AuditFilters = {}
    const uid = searchParams.get("user_id")
    const entityType = searchParams.get("entity_type")
    const action = searchParams.get("action")
    const fromDate = searchParams.get("from_date")
    const toDate = searchParams.get("to_date")
    if (uid !== null && uid !== undefined && uid !== "") filters.user_id = uid
    if (entityType ?? false) filters.entity_type = entityType!
    if (action ?? false) filters.action = action!
    if (fromDate ?? false) filters.from_date = fromDate!
    if (toDate ?? false) filters.to_date = toDate!

    const entries = await getAuditEntries(filters)
    return NextResponse.json({ entries })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load audit" }, { status: 500 })
  }
}

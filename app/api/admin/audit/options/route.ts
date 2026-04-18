import { NextResponse } from "next/server"
import { getAuditFilterOptions } from "@/lib/audit"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"

/** GET - Returns distinct entity_type and action values from the audit table (for Admin Audit filter dropdowns). Admin only. */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  try {
    const options = await getAuditFilterOptions()
    return NextResponse.json(options)
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load audit options" }, { status: 500 })
  }
}

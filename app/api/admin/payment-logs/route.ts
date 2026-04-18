import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"
import { getAuditEntries } from "@/lib/audit"
import { PAYFAST_AUDIT_ENTITY } from "@/lib/payfast-audit-constants"

/**
 * GET — Admin only. Recent PayFast payment audit events (initiate + ITN) for troubleshooting.
 * Query: limit (default 100, max 200)
 */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const limitRaw = parseInt(searchParams.get("limit") ?? "100", 10)
    const limit = Number.isFinite(limitRaw) ? Math.min(200, Math.max(1, limitRaw)) : 100

    const entries = await getAuditEntries({
      entity_type: PAYFAST_AUDIT_ENTITY,
      limit,
    })

    return NextResponse.json({
      entries: entries.map((e) => ({
        id: e.id,
        user_id: e.user_id,
        timestamp: e.timestamp,
        action: e.action,
        entity_id: e.entity_id,
        details: e.details,
      })),
    })
  } catch (e) {
    console.error("Payment logs:", e)
    return NextResponse.json({ error: "Failed to load payment logs" }, { status: 500 })
  }
}

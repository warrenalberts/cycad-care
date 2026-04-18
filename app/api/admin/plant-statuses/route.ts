import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getPlantStatuses, createPlantStatus } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const statuses = await getPlantStatuses()
    return NextResponse.json({ statuses })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load statuses" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const body = (await request.json()) as { id: string; label: string }
    const { id, label } = body
    const tid = (id ?? "").trim().toLowerCase().replace(/\s+/g, "-")
    const tlabel = (label ?? "").trim()
    if (!tid || !tlabel) return NextResponse.json({ error: "id and label required" }, { status: 400 })

    const existing = await getPlantStatuses()
    if (existing.some((s) => s.id === tid)) return NextResponse.json({ error: "Status id already exists" }, { status: 400 })

    const status = await createPlantStatus(tid, tlabel)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_status",
      entity_id: tid,
      action: "create",
      details: { id: tid, label: tlabel },
    })
    return NextResponse.json({ status })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create status" }, { status: 500 })
  }
}

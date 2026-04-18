import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getPlantOffshootTypes, createPlantOffshootType } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const offshootTypes = await getPlantOffshootTypes()
    return NextResponse.json({ offshootTypes })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load offshoot types" }, { status: 500 })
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

    const existing = await getPlantOffshootTypes()
    if (existing.some((s) => s.id === tid)) return NextResponse.json({ error: "Offshoot type id already exists" }, { status: 400 })

    const item = await createPlantOffshootType(tid, tlabel)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_offshoot_type",
      entity_id: tid,
      action: "create",
      details: { id: tid, label: tlabel },
    })
    return NextResponse.json({ offshootType: item })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create offshoot type" }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getPlantSunlight, createPlantSunlight } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const sunlight = await getPlantSunlight()
    return NextResponse.json({ sunlight })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load sunlight options" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const body = (await request.json()) as { id: string; label: string }
    const { id, label } = body
    const tid = (id ?? "").trim()
    const tlabel = (label ?? "").trim()
    if (!tid || !tlabel) return NextResponse.json({ error: "id and label required" }, { status: 400 })

    const existing = await getPlantSunlight()
    if (existing.some((s) => s.id === tid)) return NextResponse.json({ error: "Sunlight id already exists" }, { status: 400 })

    const item = await createPlantSunlight(tid, tlabel)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_sunlight",
      entity_id: tid,
      action: "create",
      details: { id: tid, label: tlabel },
    })
    return NextResponse.json({ sunlight: item })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create sunlight option" }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getPlantSunlight, updatePlantSunlight, deletePlantSunlight } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const { id } = await params
    const body = (await request.json()) as { label?: string }
    const { label } = body
    const tlabel = (label ?? "").trim()
    if (!tlabel) return NextResponse.json({ error: "label required" }, { status: 400 })

    const list = await getPlantSunlight()
    const current = list.find((s) => s.id === id)
    if (!current) return NextResponse.json({ error: "Sunlight option not found" }, { status: 404 })

    await updatePlantSunlight(id, tlabel)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_sunlight",
      entity_id: id,
      action: "update",
      details: { label: { old: current.label, new: tlabel } },
    })
    return NextResponse.json({ sunlight: { id, label: tlabel } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to update sunlight option" }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const { id } = await params
    const list = await getPlantSunlight()
    const deleted = list.find((s) => s.id === id)
    if (!deleted) return NextResponse.json({ error: "Sunlight option not found" }, { status: 404 })

    await deletePlantSunlight(id)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_sunlight",
      entity_id: id,
      action: "delete",
      details: { label: deleted.label },
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to delete sunlight option" }, { status: 500 })
  }
}

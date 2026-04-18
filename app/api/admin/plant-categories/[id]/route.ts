import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getPlantCategories, updatePlantCategory, deletePlantCategory } from "@/lib/db-site-data"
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

    const categories = await getPlantCategories()
    const current = categories.find((c) => c.id === id)
    if (!current) return NextResponse.json({ error: "Category not found" }, { status: 404 })

    await updatePlantCategory(id, tlabel)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_category",
      entity_id: id,
      action: "update",
      details: { label: { old: current.label, new: tlabel } },
    })
    return NextResponse.json({ category: { id, label: tlabel } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 })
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
    const categories = await getPlantCategories()
    const deleted = categories.find((c) => c.id === id)
    if (!deleted) return NextResponse.json({ error: "Category not found" }, { status: 404 })

    await deletePlantCategory(id)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_category",
      entity_id: id,
      action: "delete",
      details: { label: deleted.label },
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { listPlantSpeciesForAdmin, updatePlantSpecies, deletePlantSpecies } from "@/lib/db-site-data"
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
    const body = (await request.json()) as { label?: string; effectiveFrom?: string; effectiveTo?: string | null }
    const { label } = body
    const tlabel = (label ?? "").trim()
    if (!tlabel) return NextResponse.json({ error: "label required" }, { status: 400 })

    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
    let effectiveFrom: string | undefined
    if (body.effectiveFrom !== undefined) {
      const f = String(body.effectiveFrom).trim().slice(0, 10)
      if (!DATE_RE.test(f)) {
        return NextResponse.json({ error: "effectiveFrom must be YYYY-MM-DD" }, { status: 400 })
      }
      effectiveFrom = f
    }
    let effectiveTo: string | null | undefined
    if (body.effectiveTo !== undefined) {
      if (body.effectiveTo === null || String(body.effectiveTo).trim() === "") {
        effectiveTo = null
      } else {
        const t = String(body.effectiveTo).trim().slice(0, 10)
        if (!DATE_RE.test(t)) {
          return NextResponse.json({ error: "effectiveTo must be YYYY-MM-DD or empty" }, { status: 400 })
        }
        effectiveTo = t
      }
    }
    const speciesList = await listPlantSpeciesForAdmin(new Date())
    const current = speciesList.find((s) => s.id === id)
    if (!current) return NextResponse.json({ error: "Species not found" }, { status: 404 })

    const nextFrom = effectiveFrom ?? current.effectiveFrom
    const nextTo = effectiveTo !== undefined ? effectiveTo : current.effectiveTo
    if (nextTo != null && nextTo <= nextFrom) {
      return NextResponse.json({ error: "effectiveTo must be after effectiveFrom" }, { status: 400 })
    }

    await updatePlantSpecies(id, { label: tlabel, effectiveFrom, effectiveTo })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_species",
      entity_id: id,
      action: "update",
      details: {
        label: { old: current.label, new: tlabel },
        effectiveFrom: { old: current.effectiveFrom, new: nextFrom },
        effectiveTo: { old: current.effectiveTo, new: nextTo },
      },
    })
    return NextResponse.json({
      species: { id, label: tlabel, effectiveFrom: nextFrom, effectiveTo: nextTo, rowId: current.rowId },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to update species" }, { status: 500 })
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
    const speciesList = await listPlantSpeciesForAdmin(new Date())
    const deleted = speciesList.find((s) => s.id === id)
    if (!deleted) return NextResponse.json({ error: "Species not found" }, { status: 404 })

    await deletePlantSpecies(id)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_species",
      entity_id: id,
      action: "delete",
      details: { label: deleted.label },
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to delete species" }, { status: 500 })
  }
}

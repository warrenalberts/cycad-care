import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { createPlantSpecies, listPlantSpeciesForAdmin, seedPlantSpeciesIfEmpty } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    await seedPlantSpeciesIfEmpty()
    const species = await listPlantSpeciesForAdmin(new Date())
    return NextResponse.json({ species })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load species" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const body = (await request.json()) as { id: string; label: string; effectiveFrom?: string; effectiveTo?: string | null }
    const { id, label } = body
    const tid = (id ?? "").trim().toLowerCase().replace(/\s+/g, "-")
    const tlabel = (label ?? "").trim()
    if (!tid || !tlabel) return NextResponse.json({ error: "id and label required" }, { status: 400 })

    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
    const fromTrim = (body.effectiveFrom ?? "").trim()
    let effectiveFrom: string
    if (!fromTrim) {
      effectiveFrom = new Date().toISOString().slice(0, 10)
    } else {
      const fromRaw = fromTrim.slice(0, 10)
      if (!DATE_RE.test(fromRaw)) {
        return NextResponse.json({ error: "effectiveFrom must be YYYY-MM-DD" }, { status: 400 })
      }
      effectiveFrom = fromRaw
    }
    let effectiveTo: string | null = null
    if (body.effectiveTo != null && String(body.effectiveTo).trim() !== "") {
      const t = String(body.effectiveTo).trim().slice(0, 10)
      if (!DATE_RE.test(t)) {
        return NextResponse.json({ error: "effectiveTo must be YYYY-MM-DD or empty" }, { status: 400 })
      }
      effectiveTo = t
      if (effectiveTo <= effectiveFrom) {
        return NextResponse.json({ error: "effectiveTo must be after effectiveFrom" }, { status: 400 })
      }
    }

    const existing = await listPlantSpeciesForAdmin(new Date())
    if (existing.some((s) => s.id === tid)) return NextResponse.json({ error: "Species id already exists" }, { status: 400 })

    const speciesItem = await createPlantSpecies(tid, tlabel, { effectiveFrom, effectiveTo })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_species",
      entity_id: tid,
      action: "create",
      details: { id: tid, label: tlabel, effectiveFrom, effectiveTo },
    })
    return NextResponse.json({ species: speciesItem })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create species" }, { status: 500 })
  }
}

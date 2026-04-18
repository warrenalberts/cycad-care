import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { ensureAdmin } from "@/lib/db-users"
import {
  insertSpeciesPriceRow,
  listCurrentSpeciesPricesAsOf,
  listSpeciesPriceHistory,
} from "@/lib/db-species-pricing"
import { getPlantSpecies } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { searchParams } = new URL(request.url)
    const speciesId = (searchParams.get("speciesId") ?? "").trim()
    if (speciesId) {
      const history = await listSpeciesPriceHistory(speciesId)
      return NextResponse.json({ speciesId, history })
    }
    const species = await getPlantSpecies(new Date())
    const ids = species.map((s) => s.id)
    const asOf = new Date().toISOString().slice(0, 10)
    const summaries = await listCurrentSpeciesPricesAsOf(asOf, ids)
    const summary = species.map((s) => {
      const m = summaries.find((x) => x.speciesId === s.id)
      return {
        speciesId: s.id,
        label: s.label,
        pricePerCm: m?.pricePerCm ?? null,
        effectiveFrom: m?.effectiveFrom ?? null,
      }
    })
    return NextResponse.json({ summary })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load species pricing" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const body = (await request.json()) as {
      speciesId?: string
      effectiveFrom?: string
      pricePerCm?: number
      note?: string
      rows?: { speciesId: string; effectiveFrom: string; pricePerCm: number; note?: string }[]
    }

    if (Array.isArray(body.rows) && body.rows.length > 0) {
      const out: { speciesId: string; effectiveFrom: string; ok: boolean; error?: string }[] = []
      for (const r of body.rows) {
        try {
          await insertSpeciesPriceRow({
            speciesId: String(r.speciesId ?? ""),
            effectiveFrom: String(r.effectiveFrom ?? ""),
            pricePerCm: Number(r.pricePerCm),
            note: r.note,
            createdBy: String(auth.session.userId),
          })
          out.push({ speciesId: String(r.speciesId), effectiveFrom: String(r.effectiveFrom).slice(0, 10), ok: true })
        } catch (err) {
          out.push({
            speciesId: String(r.speciesId),
            effectiveFrom: String(r.effectiveFrom),
            ok: false,
            error: err instanceof Error ? err.message : "failed",
          })
        }
      }
      await appendAudit({
        user_id: String(auth.session.userId),
        entity_type: "admin_plant_species_pricing",
        entity_id: "bulk",
        action: "import",
        details: { count: body.rows.length, results: out },
      })
      return NextResponse.json({ imported: out })
    }

    const speciesId = (body.speciesId ?? "").trim()
    const effectiveFrom = (body.effectiveFrom ?? "").trim()
    const pricePerCm = body.pricePerCm
    if (!speciesId || !effectiveFrom || pricePerCm === undefined || pricePerCm === null) {
      return NextResponse.json(
        { error: "speciesId, effectiveFrom (YYYY-MM-DD), and pricePerCm are required (or provide rows[] for bulk)" },
        { status: 400 }
      )
    }
    const row = await insertSpeciesPriceRow({
      speciesId,
      effectiveFrom,
      pricePerCm: Number(pricePerCm),
      note: body.note,
      createdBy: String(auth.session.userId),
    })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_species_pricing",
      entity_id: speciesId,
      action: "create",
      details: { effectiveFrom: row.effectiveFrom, pricePerCm: row.pricePerCm },
    })
    return NextResponse.json({ row })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to save"
    console.error(e)
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}

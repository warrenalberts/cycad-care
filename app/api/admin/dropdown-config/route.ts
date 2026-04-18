import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"
import {
  LOOKUP_TABLES,
  createLookupRow,
  listAllLookupRows,
  type LookupTable,
} from "@/lib/db-dropdown-lookups"

function isLookupTable(t: string): t is LookupTable {
  return (LOOKUP_TABLES as readonly string[]).includes(t)
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** GET — all lookup rows (all versions) per domain for System Config UI. */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const out: Record<string, Awaited<ReturnType<typeof listAllLookupRows>>> = {}
    for (const table of LOOKUP_TABLES) {
      out[table] = await listAllLookupRows(table)
    }
    return NextResponse.json({ lookups: out })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load dropdown config" }, { status: 500 })
  }
}

/** POST — create a new version row (same option id allowed if dates do not overlap in practice; admin responsible). */
export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const body = (await request.json()) as {
      domain?: string
      id?: string
      label?: string
      effectiveFrom?: string
      effectiveTo?: string | null
    }
    const domain = (body.domain ?? "").trim()
    if (!isLookupTable(domain)) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 })
    }
    const id = (body.id ?? "").trim()
    const label = (body.label ?? "").trim()
    const effectiveFrom = (body.effectiveFrom ?? "").trim()
    const effectiveToRaw = body.effectiveTo
    if (!id || !label || !effectiveFrom || !DATE_RE.test(effectiveFrom)) {
      return NextResponse.json({ error: "id, label, and effectiveFrom (YYYY-MM-DD) are required" }, { status: 400 })
    }
    let effectiveTo: string | null = null
    if (effectiveToRaw != null && effectiveToRaw !== "") {
      const t = String(effectiveToRaw).trim()
      if (!DATE_RE.test(t)) {
        return NextResponse.json({ error: "effectiveTo must be YYYY-MM-DD or empty" }, { status: 400 })
      }
      effectiveTo = t
    }

    const row = await createLookupRow(domain, { id, label, effectiveFrom, effectiveTo })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_dropdown_lookup",
      entity_id: row.rowId,
      action: "create",
      details: {
        domain,
        id: row.id,
        label: row.label,
        effectiveFrom: row.effectiveFrom,
        effectiveTo: row.effectiveTo,
      },
    })
    return NextResponse.json({ row })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create row" }, { status: 500 })
  }
}

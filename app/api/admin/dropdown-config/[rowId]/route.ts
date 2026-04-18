import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"
import {
  LOOKUP_TABLES,
  deleteLookupRow,
  updateLookupRow,
  type LookupTable,
} from "@/lib/db-dropdown-lookups"

function isLookupTable(t: string): t is LookupTable {
  return (LOOKUP_TABLES as readonly string[]).includes(t)
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ rowId: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { rowId } = await params
    const body = (await request.json()) as {
      domain?: string
      label?: string
      effectiveFrom?: string
      effectiveTo?: string | null
    }
    const domain = (body.domain ?? "").trim()
    if (!isLookupTable(domain)) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 })
    }
    const updates: { label?: string; effectiveFrom?: string; effectiveTo?: string | null } = {}
    if (body.label !== undefined) updates.label = body.label
    if (body.effectiveFrom !== undefined) {
      if (!DATE_RE.test(body.effectiveFrom.trim())) {
        return NextResponse.json({ error: "effectiveFrom must be YYYY-MM-DD" }, { status: 400 })
      }
      updates.effectiveFrom = body.effectiveFrom.trim()
    }
    if (body.effectiveTo !== undefined) {
      if (body.effectiveTo === null || body.effectiveTo === "") {
        updates.effectiveTo = null
      } else if (DATE_RE.test(String(body.effectiveTo).trim())) {
        updates.effectiveTo = String(body.effectiveTo).trim()
      } else {
        return NextResponse.json({ error: "effectiveTo must be YYYY-MM-DD or null" }, { status: 400 })
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 })
    }

    const row = await updateLookupRow(domain, rowId, updates)
    if (!row) return NextResponse.json({ error: "Row not found" }, { status: 404 })

    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_dropdown_lookup",
      entity_id: rowId,
      action: "update",
      details: { domain, updates, row },
    })
    return NextResponse.json({ row })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to update row" }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ rowId: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { rowId } = await params
    const { searchParams } = new URL(request.url)
    const domain = (searchParams.get("domain") ?? "").trim()
    if (!isLookupTable(domain)) {
      return NextResponse.json({ error: "Query domain is required and must be valid" }, { status: 400 })
    }
    const deleted = await deleteLookupRow(domain, rowId)
    if (!deleted) return NextResponse.json({ error: "Row not found" }, { status: 404 })

    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_dropdown_lookup",
      entity_id: rowId,
      action: "delete",
      details: {
        domain,
        id: deleted.id,
        label: deleted.label,
        effectiveFrom: deleted.effectiveFrom,
        effectiveTo: deleted.effectiveTo,
      },
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to delete row" }, { status: 500 })
  }
}

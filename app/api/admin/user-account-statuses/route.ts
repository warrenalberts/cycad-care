import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"
import {
  listUserAccountStatuses,
  createUserAccountStatus,
  validateStatusId,
  validateStatusLabel,
} from "@/lib/db-user-account-status"
import { appendAudit } from "@/lib/audit"

/** GET — list statuses (admin). */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const statuses = await listUserAccountStatuses()
    return NextResponse.json({
      statuses: statuses.map((s) => ({
        id: s.id,
        label: s.label,
        allowsLogin: s.allows_login,
        sortOrder: s.sort_order,
        createdAt: s.created_at,
      })),
    })
  } catch (e) {
    console.error("user-account-statuses GET:", e)
    return NextResponse.json({ error: "Failed to load statuses" }, { status: 500 })
  }
}

/** POST — create status (admin). */
export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const body = (await request.json()) as {
      id?: string
      label?: string
      allowsLogin?: boolean
      sortOrder?: number
    }
    const idErr = validateStatusId(body.id ?? "")
    if (idErr) return NextResponse.json({ error: idErr }, { status: 400 })
    const labelErr = validateStatusLabel(body.label ?? "")
    if (labelErr) return NextResponse.json({ error: labelErr }, { status: 400 })
    const row = await createUserAccountStatus({
      id: body.id!.trim().toLowerCase(),
      label: body.label!.trim(),
      allows_login: !!body.allowsLogin,
      sort_order: body.sortOrder,
    })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_user_account_status",
      entity_id: row.id,
      action: "create",
      details: { label: row.label, allowsLogin: row.allows_login, sortOrder: row.sort_order },
    })
    return NextResponse.json({
      status: {
        id: row.id,
        label: row.label,
        allowsLogin: row.allows_login,
        sortOrder: row.sort_order,
        createdAt: row.created_at,
      },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create status"
    if (msg.includes("duplicate key") || msg.includes("unique")) {
      return NextResponse.json({ error: "A status with this ID already exists." }, { status: 400 })
    }
    console.error("user-account-statuses POST:", e)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

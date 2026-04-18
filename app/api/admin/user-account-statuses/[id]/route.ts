import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"
import {
  getUserAccountStatusById,
  updateUserAccountStatus,
  deleteUserAccountStatus,
  countUsersWithAccountStatus,
  validateStatusLabel,
} from "@/lib/db-user-account-status"
import { getSystemConfig } from "@/lib/db-system-config"
import { appendAudit } from "@/lib/audit"

function mapRow(s: NonNullable<Awaited<ReturnType<typeof getUserAccountStatusById>>>) {
  return {
    id: s.id,
    label: s.label,
    allowsLogin: s.allows_login,
    sortOrder: s.sort_order,
    createdAt: s.created_at,
  }
}

/** PATCH — update label / allowsLogin / sortOrder (admin). */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { id } = await params
    const body = (await request.json()) as {
      label?: string
      allowsLogin?: boolean
      sortOrder?: number
    }
    if (body.label !== undefined) {
      const err = validateStatusLabel(body.label)
      if (err) return NextResponse.json({ error: err }, { status: 400 })
    }
    const row = await updateUserAccountStatus(id, {
      label: body.label,
      allows_login: body.allowsLogin,
      sort_order: body.sortOrder,
    })
    if (!row) return NextResponse.json({ error: "Status not found" }, { status: 404 })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_user_account_status",
      entity_id: id,
      action: "update",
      details: {
        label: row.label,
        allowsLogin: row.allows_login,
        sortOrder: row.sort_order,
      },
    })
    return NextResponse.json({ status: mapRow(row) })
  } catch (e) {
    console.error("user-account-statuses PATCH:", e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to update status" },
      { status: 500 }
    )
  }
}

/** DELETE — remove status if unused (admin). */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { id } = await params
    const config = await getSystemConfig()
    if (config.userSettings.defaultRegistrationStatusId === id) {
      return NextResponse.json(
        { error: "Clear this status as the default registration status in System config → User settings before deleting." },
        { status: 400 }
      )
    }
    const n = await countUsersWithAccountStatus(id)
    if (n > 0) {
      return NextResponse.json(
        { error: `${n} user(s) still have this status. Reassign them in Admin → Users first.` },
        { status: 400 }
      )
    }
    const del = await deleteUserAccountStatus(id)
    if (!del.ok) {
      return NextResponse.json({ error: del.error ?? "Status not found" }, { status: del.error ? 400 : 404 })
    }
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_user_account_status",
      entity_id: id,
      action: "delete",
      details: {},
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("user-account-statuses DELETE:", e)
    return NextResponse.json({ error: "Failed to delete status" }, { status: 500 })
  }
}

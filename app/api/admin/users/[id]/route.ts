import { NextResponse } from "next/server"
import { hashPassword } from "@/lib/password-utils"
import { appendAudit } from "@/lib/audit"
import {
  ensureAdmin,
  getUserById,
  updateUser,
  deleteUser,
  emailExists,
} from "@/lib/db-users"
import { getProfile, updateProfile } from "@/lib/db-profiles"
import { getPaymentsByUserId } from "@/lib/db-payments"
import { requireSession } from "@/lib/session"
import { getUserAccountStatusById } from "@/lib/db-user-account-status"
import type { UserRow } from "@/lib/db-users"

async function toApiUser(r: UserRow, plan?: string) {
  const st = r.account_status_id ? await getUserAccountStatusById(r.account_status_id) : null
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    avatar: r.avatar,
    gardenName: r.garden_name,
    role: r.role,
    plan: plan ?? "free",
    accountStatusId: r.account_status_id ?? undefined,
    accountStatusLabel: st?.label ?? r.account_status_id ?? undefined,
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { id } = await params
    const user = await getUserById(id)
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
    const profile = await getProfile(id)
    const plan = (profile?.billing?.plan as string) ?? "free"
    const payments = await getPaymentsByUserId(id)
    return NextResponse.json({
      user: await toApiUser(user, plan),
      payments: payments.map((p) => ({
        id: p.id,
        amountGross: p.amountGross,
        currency: p.currency,
        itemName: p.itemName,
        paymentStatus: p.paymentStatus,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
      })),
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load user" }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { id } = await params
    const body = (await request.json()) as {
      email?: string
      password?: string
      name?: string
      avatar?: string
      gardenName?: string
      role?: "admin" | "user"
      plan?: string
      accountStatusId?: string
    }
    const updates = body

    const current = await getUserById(id)
    if (!current) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (updates.email !== undefined && (await emailExists(updates.email, id))) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 })
    }

    const updatePayload: Parameters<typeof updateUser>[1] = {}
    if (updates.email !== undefined) updatePayload.email = updates.email
    if (updates.password !== undefined && updates.password !== "")
      updatePayload.password_hash = hashPassword(updates.password)
    if (updates.name !== undefined) updatePayload.name = updates.name
    if (updates.avatar !== undefined) updatePayload.avatar = updates.avatar
    if (updates.gardenName !== undefined) updatePayload.garden_name = updates.gardenName
    if (updates.role !== undefined) updatePayload.role = updates.role
    if (updates.accountStatusId !== undefined) {
      const sid = updates.accountStatusId.trim()
      const st = await getUserAccountStatusById(sid)
      if (!st) {
        return NextResponse.json({ error: "Invalid account status" }, { status: 400 })
      }
      updatePayload.account_status_id = st.id
    }

    const updated = await updateUser(id, updatePayload)
    if (updates.plan !== undefined) {
      await updateProfile(id, { billing: { plan: updates.plan } })
    }
    if (!updated) return NextResponse.json({ error: "User not found" }, { status: 404 })

    const changedFields = Object.keys(updates).filter(
      (k) => (updates as Record<string, unknown>)[k] !== undefined
    )
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_user",
      entity_id: id,
      action: "update",
      details: { fields: changedFields },
    })

    const profileAfter = await getProfile(id)
    const planAfter = (profileAfter?.billing?.plan as string) ?? "free"
    return NextResponse.json({ user: await toApiUser(updated, planAfter) })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const { id } = await params
    if (id === auth.session.userId) {
      return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 })
    }

    const deletedUser = await getUserById(id)
    if (!deletedUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const ok = await deleteUser(id)
    if (!ok) return NextResponse.json({ error: "User not found" }, { status: 404 })

    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_user",
      entity_id: id,
      action: "delete",
      details: { email: deletedUser.email, name: deletedUser.name },
    })

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 })
  }
}

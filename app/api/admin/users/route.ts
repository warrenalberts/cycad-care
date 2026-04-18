import { NextResponse } from "next/server"
import { hashPassword } from "@/lib/password-utils"
import { appendAudit } from "@/lib/audit"
import {
  ensureAdmin,
  getAllUsers,
  getUserById,
  createUser,
  nextUserId,
  emailExists,
  type UserSafe,
} from "@/lib/db-users"
import { getUserAccountStatusById } from "@/lib/db-user-account-status"
import { getBillingPlansByUserIds, getProfile } from "@/lib/db-profiles"
import { getPaidUserIds } from "@/lib/db-payments"
import { requireSession } from "@/lib/session"

function toApiUser(u: UserSafe, plan?: string, hasPaid?: boolean) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatar: u.avatar,
    gardenName: u.gardenName,
    role: u.role,
    plan: plan ?? "free",
    hasPaid: !!hasPaid,
    accountStatusId: u.accountStatusId,
    accountStatusLabel: u.accountStatusLabel,
  }
}

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (id) {
      const user = await getUserById(id)
      if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
      const profile = await getProfile(user.id)
      const plan = (profile?.billing?.plan as string) ?? "free"
      const st = user.account_status_id ? await getUserAccountStatusById(user.account_status_id) : null
      return NextResponse.json({
        user: toApiUser(
          {
            id: user.id,
            email: user.email,
            name: user.name,
            avatar: user.avatar,
            gardenName: user.garden_name,
            role: user.role,
            accountStatusId: user.account_status_id,
            accountStatusLabel: st?.label ?? user.account_status_id,
          },
          plan
        ),
      })
    }
    const users = await getAllUsers()
    const [paidIds, planByUserId] = await Promise.all([
      getPaidUserIds(),
      getBillingPlansByUserIds(users.map((u) => u.id)),
    ])
    const withPlans = users.map((u) =>
      toApiUser(u, planByUserId.get(u.id) ?? "free", paidIds.has(u.id))
    )
    return NextResponse.json({ users: withPlans })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load users" }, { status: 500 })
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
      email: string
      password: string
      name: string
      avatar?: string
      gardenName: string
      role?: "admin" | "user"
      plan?: string
      accountStatusId?: string
    }
    const { email, password, name, gardenName, role = "user", plan = "free" } = body
    const avatar = body.avatar ?? "/images/avatar-placeholder.jpg"

    if (!email?.trim() || !password?.trim() || !name?.trim() || !gardenName?.trim()) {
      return NextResponse.json({ error: "email, password, name, and gardenName required" }, { status: 400 })
    }

    if (await emailExists(email)) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 })
    }

    let accountStatusId = (body.accountStatusId ?? "enabled").trim()
    const st = await getUserAccountStatusById(accountStatusId)
    if (!st) {
      return NextResponse.json({ error: "Invalid account status" }, { status: 400 })
    }
    accountStatusId = st.id

    const newId = await nextUserId()
    const newUser = await createUser({
      id: newId,
      email,
      password_hash: hashPassword(password),
      name,
      avatar,
      garden_name: gardenName,
      role: role === "admin" ? "admin" : "user",
      account_status_id: accountStatusId,
    })
    if (plan && plan !== "free") {
      const { updateProfile } = await import("@/lib/db-profiles")
      await updateProfile(newId, { billing: { plan } })
    }

    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_user",
      entity_id: newId,
      action: "create",
      details: { email: newUser.email, name: newUser.name, role: newUser.role },
    })

    const profile = await getProfile(newUser.id)
    const planOut = (profile?.billing?.plan as string) ?? plan ?? "free"
    return NextResponse.json({
      user: toApiUser(
        {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          avatar: newUser.avatar,
          gardenName: newUser.garden_name,
          role: newUser.role,
        },
        planOut
      ),
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 })
  }
}

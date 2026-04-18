import { NextResponse } from "next/server"
import { getProfile } from "@/lib/db-profiles"
import { getUserById } from "@/lib/db-users"
import { accountStatusAllowsLogin } from "@/lib/db-user-account-status"
import { getSiteConfig, getTierFromPlan, DEFAULT_TIERS } from "@/lib/db-site-data"
import { requireSession, clearSessionCookieOptions } from "@/lib/session"

const DEFAULT_MENU_ITEMS = ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds"]

/** GET - Returns current user from session (id, email, name, avatar, gardenName, role, plan, menuItems). Used to refresh user/subscription on app load. */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const user = await getUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 401 })
  }

  const isAdmin = user.role === "admin"
  const mayAccess = isAdmin || (await accountStatusAllowsLogin(user.account_status_id))
  if (!mayAccess) {
    const res = NextResponse.json(
      { error: "Session ended", code: "account_inactive", message: "Your account is not active." },
      { status: 401 }
    )
    const cleared = clearSessionCookieOptions()
    res.cookies.set(cleared.name, cleared.value, cleared.options)
    return res
  }

  const profile = await getProfile(userId)
  const plan = (profile?.billing?.plan as string) ?? "free"

  let menuItems: string[] = DEFAULT_MENU_ITEMS
  if (!isAdmin) {
    const config = await getSiteConfig()
    const tiers = config?.tier_limits ?? DEFAULT_TIERS
    const tier = getTierFromPlan(tiers, plan)
    menuItems = Array.isArray(tier.menuItems) ? tier.menuItems : DEFAULT_MENU_ITEMS
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar ?? "",
      gardenName: user.garden_name ?? "",
      role: user.role ?? "user",
      plan,
      menuItems,
    },
  })
}

import { NextResponse } from "next/server"
import { verifyPassword } from "@/lib/password-utils"
import { appendAudit } from "@/lib/audit"
import { getUserByEmail } from "@/lib/db-users"
import { accountStatusAllowsLogin } from "@/lib/db-user-account-status"
import { getProfile } from "@/lib/db-profiles"
import { getSiteConfig, getTierFromPlan, DEFAULT_TIERS } from "@/lib/db-site-data"
import { createSessionToken, sessionCookieOptions, SESSION_MAX_AGE_SEC } from "@/lib/session"
import { rateLimitAuthLogin } from "@/lib/rate-limit"
import { loginBodySchema } from "@/lib/validation/auth"
import { logRouteError } from "@/lib/log"

const DEFAULT_MENU_ITEMS = ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds"]

export async function POST(request: Request) {
  const limited = rateLimitAuthLogin(request)
  if (limited.limited) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } }
    )
  }

  try {
    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }
    const parsed = loginBodySchema.safeParse(raw)
    if (!parsed.success) {
      const first = parsed.error.flatten().fieldErrors
      const msg =
        Object.entries(first)
          .map(([k, v]) => (Array.isArray(v) && v[0] ? `${k}: ${v[0]}` : null))
          .filter(Boolean)
          .join("; ") || "Invalid request body"
      return NextResponse.json({ error: msg, details: parsed.error.flatten() }, { status: 400 })
    }
    const { email, password } = parsed.data
    const user = await getUserByEmail(email)
    const valid = user && verifyPassword(password, user.password_hash)

    if (valid && user) {
      const isAdmin = user.role === "admin"
      const mayLogin = isAdmin || (await accountStatusAllowsLogin(user.account_status_id))
      if (!mayLogin) {
        try {
          await appendAudit({
            user_id: user.id,
            entity_type: "auth",
            entity_id: user.id,
            action: "login",
            details: { success: false, reason: "account_status_blocked", accountStatusId: user.account_status_id ?? null },
          })
        } catch {
          // ignore
        }
        return NextResponse.json(
          {
            error: "Your account is not active yet. Please contact an administrator.",
            code: "account_inactive",
          },
          { status: 403 }
        )
      }
      try {
        await appendAudit({
          user_id: user.id,
          entity_type: "auth",
          entity_id: user.id,
          action: "login",
          details: { success: true },
        })
      } catch (auditErr) {
        console.error("Audit log failed (login success still returned):", auditErr)
      }
      const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC
      const token = createSessionToken({ userId: user.id, email: user.email, exp })
      const profile = await getProfile(user.id)
      const plan = (profile?.billing?.plan as string) ?? "free"
      let menuItems: string[] = DEFAULT_MENU_ITEMS
      if (!isAdmin) {
        const config = await getSiteConfig()
        const tiers = config?.tier_limits ?? DEFAULT_TIERS
        const tier = getTierFromPlan(tiers, plan)
        menuItems = Array.isArray(tier.menuItems) ? tier.menuItems : DEFAULT_MENU_ITEMS
      }
      const res = NextResponse.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar: user.avatar,
          gardenName: user.garden_name,
          role: user.role ?? "user",
          plan,
          menuItems,
        },
      })
      const { name, value, options } = sessionCookieOptions(token)
      res.cookies.set(name, value, options)
      return res
    }

    try {
      await appendAudit({
        user_id: "anonymous",
        entity_type: "auth",
        entity_id: null,
        action: "login",
        details: { success: false, attemptedEmail: typeof email === "string" ? email : null },
      })
    } catch {
      // ignore audit failure for failed login
    }
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
  } catch (e) {
    logRouteError("POST /api/auth/login", e)
    return NextResponse.json(
      { error: "Invalid credentials", debug: process.env.NODE_ENV === "development" ? String(e) : undefined },
      { status: 401 }
    )
  }
}

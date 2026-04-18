import { NextResponse } from "next/server"
import { hashPassword } from "@/lib/password-utils"
import { createUser, emailExists, nextUserId } from "@/lib/db-users"
import { resolveRegistrationAccountStatusId } from "@/lib/db-user-account-status"
import { createGarden } from "@/lib/db-gardens"
import { sendWelcomeEmail } from "@/lib/email"
import { appendAudit } from "@/lib/audit"
import { rateLimitAuthRegister } from "@/lib/rate-limit"
import { registerBodySchema } from "@/lib/validation/auth"
import { logRouteError } from "@/lib/log"
import { getSystemConfig } from "@/lib/db-system-config"
import { isCurrencyAllowedForSite, normalizeCurrencyCode, pickDefaultCurrency } from "@/lib/currency"

/**
 * POST: Public registration. Creates a user, default garden, profile, and preferences.
 * Body: email, password, name, gardenName?, phone?, address, unit?, currency?
 */
export async function POST(request: Request) {
  const limited = rateLimitAuthRegister(request)
  if (limited.limited) {
    return NextResponse.json(
      { error: "Too many registration attempts. Try again later." },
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
    const parsed = registerBodySchema.safeParse(raw)
    if (!parsed.success) {
      const first = parsed.error.flatten().fieldErrors
      const msg =
        Object.entries(first)
          .map(([k, v]) => (Array.isArray(v) && v[0] ? `${k}: ${v[0]}` : null))
          .filter(Boolean)
          .join("; ") || "Validation failed"
      return NextResponse.json({ error: msg, details: parsed.error.flatten() }, { status: 400 })
    }

    const body = parsed.data
    const gardenName = (body.gardenName ?? "My Garden").trim() || "My Garden"
    const phone = body.phone?.trim() ?? ""
    const addr = body.address

    if (await emailExists(body.email)) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 400 }
      )
    }

    const unit = body.unit
    const site = await getSystemConfig()
    const avail = site.userSettings.availableCurrencies
    let resolvedCurrency: string
    if (body.currency !== undefined && body.currency !== "") {
      const c = normalizeCurrencyCode(body.currency)
      if (!isCurrencyAllowedForSite(c, avail)) {
        return NextResponse.json(
          { error: "Selected currency is not available on this site." },
          { status: 400 }
        )
      }
      resolvedCurrency = c
    } else {
      resolvedCurrency = pickDefaultCurrency(site.userSettings.defaultCurrency, avail)
    }

    const newId = await nextUserId()
    const registrationStatusId = await resolveRegistrationAccountStatusId()
    await createUser({
      id: newId,
      email: body.email,
      password_hash: hashPassword(body.password),
      name: body.name.trim(),
      avatar: "",
      garden_name: gardenName,
      role: "user",
      account_status_id: registrationStatusId,
      initialProfile: {
        phone,
        address: {
          line1: addr.line1,
          line2: addr.line2?.trim() ?? "",
          city: addr.city,
          state: addr.state?.trim() ?? "",
          postalCode: addr.postalCode?.trim() ?? "",
          country: addr.country,
        },
      },
      initialPreferences: { unit, currency: resolvedCurrency },
    })

    await createGarden(newId, { name: gardenName, width: 1000, height: 600 })

    const emailNorm = body.email
    await appendAudit({
      user_id: newId,
      entity_type: "user",
      entity_id: newId,
      action: "create",
      details: {
        email: emailNorm,
        name: body.name.trim(),
        gardenName,
        source: "public_register",
        accountStatusId: registrationStatusId,
      },
    })

    sendWelcomeEmail(emailNorm, body.name.trim()).catch((e) =>
      logRouteError("POST /api/auth/register (welcome email)", e)
    )

    return NextResponse.json({
      success: true,
      user: { id: newId, email: emailNorm, name: body.name.trim() },
    })
  } catch (e) {
    logRouteError("POST /api/auth/register", e)
    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    )
  }
}

import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import {
  getPreferences,
  updatePreferences,
  PreferencesSchemaError,
  type UnitPreference,
} from "@/lib/db-preferences"
import { normalizeColorScheme } from "@/lib/color-schemes"
import { getSystemConfig, siteFxFromUserSettings } from "@/lib/db-system-config"
import { isCurrencyAllowedForSite, normalizeCurrencyCode } from "@/lib/currency"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const [prefs, site] = await Promise.all([getPreferences(userId), getSystemConfig()])
    return NextResponse.json({
      preferences: prefs,
      availableCurrencies: site.userSettings.availableCurrencies,
      siteDefaultCurrency: site.userSettings.defaultCurrency,
      fx: siteFxFromUserSettings(site.userSettings),
    })
  } catch (e) {
    console.error("Error reading preferences:", e)
    return NextResponse.json({ error: "Failed to load preferences" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as {
      unit?: UnitPreference
      currency?: string
      colorScheme?: string
    }
    const { unit, currency, colorScheme } = body

    const current = await getPreferences(userId)

    if (currency != null && typeof currency === "string") {
      const nextCur = normalizeCurrencyCode(currency)
      const curCur = normalizeCurrencyCode(current.currency)
      if (nextCur !== curCur) {
        const cfg = await getSystemConfig()
        if (!isCurrencyAllowedForSite(nextCur, cfg.userSettings.availableCurrencies)) {
          return NextResponse.json(
            { error: "That currency is not enabled for this site." },
            { status: 400 }
          )
        }
      }
    }
    const normalizedScheme =
      colorScheme !== undefined ? normalizeColorScheme(colorScheme) : undefined
    const next = await updatePreferences(userId, {
      unit,
      currency:
        currency != null && typeof currency === "string" ? normalizeCurrencyCode(currency) : undefined,
      colorScheme: normalizedScheme,
    })

    const changes: string[] = []
    if (unit !== undefined && unit !== current.unit) changes.push("unit")
    if (currency !== undefined && currency !== current.currency) changes.push("currency")
    if (normalizedScheme !== undefined && normalizedScheme !== current.colorScheme) {
      changes.push("colorScheme")
    }
    if (changes.length) {
      await appendAudit({
        user_id: String(userId),
        entity_type: "preferences",
        entity_id: null,
        action: "update",
        details: {
          fields: changes,
          unit: next.unit,
          currency: next.currency,
          colorScheme: next.colorScheme,
        },
      })
    }

    return NextResponse.json({ preferences: next })
  } catch (e) {
    console.error("Error saving preferences:", e)
    if (e instanceof PreferencesSchemaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode })
    }
    const code = e && typeof e === "object" && "code" in e ? String((e as { code: unknown }).code) : ""
    const msg = e instanceof Error ? e.message : String(e)
    if (code === "42703" && msg.includes("color_scheme")) {
      return NextResponse.json(
        {
          error:
            "Database is missing the color_scheme column. Apply schema/023_user_preferences_color_scheme.sql (pnpm db:migrate:color-scheme), then try again.",
        },
        { status: 503 }
      )
    }
    return NextResponse.json(
      {
        error: "Failed to save preferences",
        ...(process.env.NODE_ENV === "development" ? { detail: msg } : {}),
      },
      { status: 500 }
    )
  }
}

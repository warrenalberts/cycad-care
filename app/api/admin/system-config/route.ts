import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getSystemConfig, updateSystemConfig, type UserSettings } from "@/lib/db-system-config"
import type { GermplasmSettings } from "@/lib/germplasm-settings"
import { getUserAccountStatusById } from "@/lib/db-user-account-status"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const config = await getSystemConfig()
    return NextResponse.json({ config })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load system config" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const body = (await request.json()) as {
      texts?: Record<string, string>
      colors?: Record<string, string>
      germplasmSettings?: Partial<GermplasmSettings>
      userSettings?: Partial<UserSettings>
    }
    if (body.userSettings?.defaultRegistrationStatusId !== undefined) {
      const raw = body.userSettings.defaultRegistrationStatusId
      if (raw !== null && raw !== "") {
        const row = await getUserAccountStatusById(String(raw).trim())
        if (!row) {
          return NextResponse.json({ error: "Default registration status ID does not exist." }, { status: 400 })
        }
      }
    }
    if (body.userSettings?.availableCurrencies !== undefined && !Array.isArray(body.userSettings.availableCurrencies)) {
      return NextResponse.json({ error: "availableCurrencies must be an array of ISO codes." }, { status: 400 })
    }
    const updated = await updateSystemConfig({
      texts: body.texts,
      colors: body.colors,
      germplasmSettings: body.germplasmSettings,
      userSettings: body.userSettings,
    })
    const details: Record<string, unknown> = {}
    if (body.texts !== undefined) details.textsKeys = Object.keys(body.texts)
    if (body.colors !== undefined) details.colorKeys = Object.keys(body.colors)
    if (body.germplasmSettings !== undefined) {
      details.germplasm = {
        plantAccessionPrefix: updated.germplasmSettings.plantAccessionPrefix,
        lineageUiEnabled: updated.germplasmSettings.lineageUiEnabled,
      }
    }
    if (body.userSettings !== undefined) {
      details.userSettings = {
        defaultRegistrationStatusId: updated.userSettings.defaultRegistrationStatusId,
        defaultCurrency: updated.userSettings.defaultCurrency,
        ledgerCurrency: updated.userSettings.ledgerCurrency,
        availableCurrencies: updated.userSettings.availableCurrencies,
      }
    }
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_system_config",
      entity_id: "1",
      action: "update",
      details,
    })
    return NextResponse.json({ config: updated })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to save system config" }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getSiteConfig, updateSiteConfig, type SmtpConfig } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"
import { normalizeBrandingIconKey } from "@/lib/app-branding-icons"

const defaultSmtp: SmtpConfig = {
  enabled: false,
  useTls: true,
  username: "",
  fromEmail: "",
  password: "",
  host: "",
  port: 587,
}

const defaultConfig = {
  branding: { appName: "GreenThumb", tagline: "Garden Portal", appIconKey: "Leaf" },
  paymentGateway: {
    provider: "payfast",
    payfast: {
      merchantId: "",
      merchantKey: "",
      passphrase: "",
      sandbox: true,
    },
  },
  smtp: defaultSmtp,
}

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const config = await getSiteConfig()
    const smtp = config?.smtp ?? defaultSmtp
    return NextResponse.json({
      config: {
        branding: config?.branding ?? defaultConfig.branding,
        paymentGateway: config?.payment_gateway ?? defaultConfig.paymentGateway,
        smtp: {
          enabled: smtp.enabled ?? false,
          useTls: smtp.useTls ?? true,
          username: smtp.username ?? "",
          fromEmail: smtp.fromEmail ?? "",
          host: smtp.host ?? "",
          port: smtp.port ?? 587,
          // Do not expose password to client
        },
      },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load config" }, { status: 500 })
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
      config?: {
        paymentGateway?: { payfast?: Record<string, unknown> }
        branding?: { appName?: string; tagline?: string; appIconKey?: string }
        smtp?: Partial<SmtpConfig>
      }
    }
    const { config: updates } = body

    const current = await getSiteConfig()
    const currentPg = (current?.payment_gateway ?? defaultConfig.paymentGateway) as { payfast?: Record<string, unknown> }
    const updatesPg = updates?.paymentGateway
    const updatesSmtp = updates?.smtp
    const nextBranding = updates?.branding
      ? (() => {
          const merged = { ...(current?.branding ?? defaultConfig.branding), ...updates.branding }
          if (updates.branding.appIconKey !== undefined) {
            merged.appIconKey = normalizeBrandingIconKey(updates.branding.appIconKey)
          }
          return merged
        })()
      : (current?.branding ?? defaultConfig.branding)
    const nextPaymentGateway = updatesPg
      ? { ...currentPg, ...updatesPg, payfast: { ...currentPg.payfast, ...updatesPg.payfast } }
      : currentPg
    const currentSmtp = current?.smtp ?? defaultSmtp
    const nextSmtp =
      updatesSmtp !== undefined
        ? (() => {
            const merged = { ...currentSmtp, ...updatesSmtp }
            if (updatesSmtp.password !== undefined && updatesSmtp.password !== "") merged.password = updatesSmtp.password
            else if (currentSmtp?.password) merged.password = currentSmtp.password
            return merged
          })()
        : currentSmtp

    const next = await updateSiteConfig({
      branding: nextBranding,
      payment_gateway: nextPaymentGateway,
      smtp: nextSmtp,
    })

    const updatedKeys = [
      updates?.branding && "branding",
      updates?.paymentGateway && "paymentGateway",
      updates?.smtp !== undefined && "smtp",
    ].filter(Boolean) as string[]
    if (updatedKeys.length) {
      await appendAudit({
        user_id: String(auth.session.userId),
        entity_type: "admin_site_config",
        entity_id: null,
        action: "update",
        details: { sections: updatedKeys },
      })
    }
    const smtpOut = next.smtp ?? defaultSmtp
    return NextResponse.json({
      config: {
        branding: next.branding,
        paymentGateway: next.payment_gateway,
        smtp: {
          enabled: smtpOut.enabled ?? false,
          useTls: smtpOut.useTls ?? true,
          username: smtpOut.username ?? "",
          fromEmail: smtpOut.fromEmail ?? "",
          host: smtpOut.host ?? "",
          port: smtpOut.port ?? 587,
        },
      },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to save config" }, { status: 500 })
  }
}

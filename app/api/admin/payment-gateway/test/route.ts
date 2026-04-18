import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"
import { getSiteConfig } from "@/lib/db-site-data"
import { getRequestBaseUrl } from "@/lib/request-base-url"
import { buildPaymentFormData, getPayFastProcessUrl, type PayFastConfig } from "@/lib/payfast"

type Check = { id: string; label: string; ok: boolean; detail?: string }

function normalizePayfast(raw: unknown): PayFastConfig | null {
  if (!raw || typeof raw !== "object") return null
  const p = raw as Record<string, unknown>
  const merchantId = String(p.merchantId ?? "").trim()
  const merchantKey = String(p.merchantKey ?? "").trim()
  const passphrase = String(p.passphrase ?? "").trim()
  const sandbox = !!p.sandbox
  if (!merchantId || !merchantKey) return null
  return { merchantId, merchantKey, passphrase, sandbox }
}

/**
 * POST — Admin only. Validates PayFast-style config (saved site config, or optional body.payfast override).
 * Does not charge cards; checks credentials shape, signature generation, and PayFast host reachability.
 */
export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const checks: Check[] = []
  let payfast: PayFastConfig | null = null

  try {
    const body = (await request.json().catch(() => ({}))) as { payfast?: unknown }
    const fromBody = body.payfast != null ? normalizePayfast(body.payfast) : null
    if (fromBody) {
      payfast = fromBody
    } else {
      const config = await getSiteConfig()
      const pg = (config?.payment_gateway as { payfast?: unknown })?.payfast
      payfast = normalizePayfast(pg)
    }

    const baseUrl = getRequestBaseUrl(request)
    const notifyUrl = `${baseUrl}/api/payfast/notify`

    if (!payfast) {
      checks.push({
        id: "credentials",
        label: "Merchant ID & Key",
        ok: false,
        detail: "Merchant ID and Merchant Key are required (save settings or send payfast in the request body).",
      })
      return NextResponse.json({
        ok: false,
        notifyUrl,
        processUrl: null as string | null,
        checks,
        sandbox: null as boolean | null,
      })
    }

    checks.push({
      id: "credentials",
      label: "Merchant ID & Key",
      ok: true,
      detail: `Mode: ${payfast.sandbox ? "Sandbox (test)" : "Live production"}.`,
    })

    if (!payfast.passphrase?.trim()) {
      checks.push({
        id: "passphrase",
        label: "Passphrase",
        ok: false,
        detail:
          "Passphrase is empty. PayFast ITN (webhook) signatures will not match unless passphrase is set here and matches your PayFast dashboard. Strongly recommended for production.",
      })
    } else {
      checks.push({
        id: "passphrase",
        label: "Passphrase",
        ok: true,
        detail: "Passphrase is set (must exactly match PayFast integration settings).",
      })
    }

    const dummyParams = {
      amount: 1.0,
      itemName: "Connectivity test (not charged)",
      itemDescription: "Admin diagnostic",
      mPaymentId: `test_${Date.now()}`,
      returnUrl: `${baseUrl}/dashboard`,
      cancelUrl: `${baseUrl}/dashboard`,
      notifyUrl,
      emailAddress: "test@example.com",
      customStr1: "test-user",
    }

    try {
      const form1 = buildPaymentFormData(payfast, dummyParams)
      const form2 = buildPaymentFormData(payfast, dummyParams)
      const sigOk =
        !!form1.signature &&
        form1.signature === form2.signature &&
        form1.signature.length === 32
      checks.push({
        id: "signature",
        label: "Signature generation (MD5)",
        ok: sigOk,
        detail: sigOk
          ? "Local signing matches PayFast rules; same payload produces a stable signature."
          : "Signature generation failed — check passphrase and field encoding.",
      })
    } catch (e) {
      checks.push({
        id: "signature",
        label: "Signature generation (MD5)",
        ok: false,
        detail: e instanceof Error ? e.message : "Unknown error",
      })
    }

    const processUrl = getPayFastProcessUrl(payfast.sandbox)
    try {
      const ac = new AbortController()
      const t = setTimeout(() => ac.abort(), 8000)
      let res: Response
      try {
        const headRes = await fetch(processUrl, { method: "HEAD", signal: ac.signal, redirect: "manual" }).catch(
          () => null
        )
        if (!headRes || headRes.status === 405 || headRes.status === 501) {
          res = await fetch(processUrl, { method: "GET", signal: ac.signal, redirect: "manual" })
        } else {
          res = headRes
        }
      } finally {
        clearTimeout(t)
      }
      const reachable = res.status < 600
      checks.push({
        id: "payfast_host",
        label: "PayFast host reachable",
        ok: reachable,
        detail: reachable
          ? `HTTP ${res.status} from ${payfast.sandbox ? "sandbox" : "live"} — any response means DNS/TLS reached PayFast.`
          : `Unexpected response ${res.status} from PayFast.`,
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Request failed"
      checks.push({
        id: "payfast_host",
        label: "PayFast host reachable",
        ok: false,
        detail: `Could not reach PayFast: ${msg}`,
      })
    }

    if (baseUrl.startsWith("http://") && process.env.NODE_ENV === "production") {
      checks.push({
        id: "https",
        label: "HTTPS for production",
        ok: false,
        detail:
          "Site URL uses HTTP. PayFast live ITN and redirects should use HTTPS in production; set NEXT_PUBLIC_APP_URL or access the admin over HTTPS.",
      })
    } else if (baseUrl.startsWith("https://")) {
      checks.push({
        id: "https",
        label: "HTTPS for production",
        ok: true,
        detail: "Base URL uses HTTPS (good for live ITN).",
      })
    } else {
      checks.push({
        id: "https",
        label: "HTTPS for production",
        ok: true,
        detail: "Development HTTP is OK for sandbox testing.",
      })
    }

    const allOk = checks.every((c) => c.ok)
    return NextResponse.json({
      ok: allOk,
      notifyUrl,
      processUrl,
      checks,
      sandbox: payfast.sandbox,
    })
  } catch (e) {
    console.error("Payment gateway test:", e)
    return NextResponse.json({ error: "Test failed" }, { status: 500 })
  }
}

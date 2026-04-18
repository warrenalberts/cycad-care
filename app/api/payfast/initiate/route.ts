import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { getSiteConfig } from "@/lib/db-site-data"
import { getUserById } from "@/lib/db-users"
import { buildPaymentFormData, getPayFastProcessUrl, type PayFastConfig } from "@/lib/payfast"
import { getRequestBaseUrl } from "@/lib/request-base-url"
import { logPayfastAudit } from "@/lib/payfast-audit"
import { PayfastAuditAction } from "@/lib/payfast-audit-constants"

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const config = await getSiteConfig()
    const pg = (config?.payment_gateway as { payfast?: PayFastConfig["sandbox"] & Record<string, unknown> })?.payfast as PayFastConfig | undefined
    if (!pg?.merchantId || !pg?.merchantKey) {
      await logPayfastAudit({
        action: PayfastAuditAction.INITIATE_ERROR,
        userId,
        details: { reason: "not_configured", message: "Merchant ID or Key missing in site config" },
      })
      return NextResponse.json({ error: "PayFast is not configured." }, { status: 400 })
    }

    const user = await getUserById(userId)
    if (!user) {
      await logPayfastAudit({
        action: PayfastAuditAction.INITIATE_ERROR,
        userId,
        details: { reason: "user_not_found" },
      })
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const body = (await request.json()) as {
      amount?: number
      itemName?: string
      itemDescription?: string
      subscription?: boolean
      recurringAmount?: number
      frequency?: 1 | 2 | 3 | 4 | 5 | 6
      cycles?: number
      /** Tier id to set after payment (e.g. monthly, yearly); sent to PayFast as custom_str2. */
      tierId?: string
      returnUrl?: string
      cancelUrl?: string
    }
    const amount = typeof body.amount === "number" && body.amount >= 0 ? body.amount : 99
    const itemName = typeof body.itemName === "string" && body.itemName.trim() ? body.itemName.trim() : "Plant Data Portal subscription"
    const itemDescription = typeof body.itemDescription === "string" ? body.itemDescription : ""
    const subscription = !!body.subscription
    const recurringAmount = typeof body.recurringAmount === "number" && body.recurringAmount >= 0 ? body.recurringAmount : amount
    const frequency = [1, 2, 3, 4, 5, 6].includes(Number(body.frequency)) ? (body.frequency as 1 | 2 | 3 | 4 | 5 | 6) : 3
    const cycles = typeof body.cycles === "number" && body.cycles >= 0 ? body.cycles : 0
    const tierId = typeof body.tierId === "string" && body.tierId.trim() ? body.tierId.trim() : undefined
    const baseUrl = getRequestBaseUrl(request)
    const returnUrl = typeof body.returnUrl === "string" && body.returnUrl.trim() ? body.returnUrl.trim() : `${baseUrl}/dashboard?payment=success`
    const cancelUrl = typeof body.cancelUrl === "string" && body.cancelUrl.trim() ? body.cancelUrl.trim() : `${baseUrl}/dashboard?payment=cancelled`
    const mPaymentId = `portal_${userId}_${Date.now()}`
    const nameParts = (user.name || "").trim().split(/\s+/)
    const nameFirst = nameParts[0] ?? ""
    const nameLast = nameParts.slice(1).join(" ") ?? ""

    const formData = buildPaymentFormData(
      {
        merchantId: String(pg.merchantId).trim(),
        merchantKey: String(pg.merchantKey).trim(),
        passphrase: String(pg.passphrase ?? "").trim(),
        sandbox: !!pg.sandbox,
      },
      {
        amount,
        itemName,
        itemDescription: itemDescription || undefined,
        mPaymentId,
        returnUrl,
        cancelUrl,
        notifyUrl: `${baseUrl}/api/payfast/notify`,
        nameFirst: nameFirst || undefined,
        nameLast: nameLast || undefined,
        emailAddress: user.email,
        customStr1: userId,
        ...(tierId ? { customStr2: tierId } : {}),
        ...(subscription
          ? {
              subscriptionType: 1 as const,
              billingDate: new Date().toISOString().slice(0, 10),
              recurringAmount,
              frequency,
              cycles,
            }
          : {}),
      }
    )

    const processUrl = getPayFastProcessUrl(!!pg.sandbox)
    await logPayfastAudit({
      action: PayfastAuditAction.INITIATE_SUCCESS,
      userId,
      entityId: mPaymentId,
      details: {
        amount,
        sandbox: !!pg.sandbox,
        subscription,
        tierId: tierId ?? null,
        itemName,
        processHost: pg.sandbox ? "sandbox.payfast.co.za" : "www.payfast.co.za",
      },
    })
    return NextResponse.json({ formData, processUrl })
  } catch (e) {
    console.error("PayFast initiate error:", e)
    await logPayfastAudit({
      action: PayfastAuditAction.INITIATE_ERROR,
      userId,
      details: {
        reason: "exception",
        message: e instanceof Error ? e.message : "Unknown error",
      },
    })
    return NextResponse.json({ error: "Failed to initiate payment" }, { status: 500 })
  }
}

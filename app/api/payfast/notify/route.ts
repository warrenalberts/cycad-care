import { NextResponse } from "next/server"
import { getSiteConfig } from "@/lib/db-site-data"
import { upsertPaymentFromItn } from "@/lib/db-payments"
import { updateProfile, getProfile } from "@/lib/db-profiles"
import { getUserById } from "@/lib/db-users"
import { sendPaymentConfirmationEmail } from "@/lib/email"
import { logPayfastAudit } from "@/lib/payfast-audit"
import { PayfastAuditAction } from "@/lib/payfast-audit-constants"
import { format } from "date-fns"
// eslint-disable-next-line @typescript-eslint/no-require-imports
const crypto = require("crypto")

/** PayFast ITN (Instant Transaction Notification). Must return 200 quickly. */
export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const pfData: Record<string, string> = {}
    const paramParts: string[] = []
    for (const [key, value] of formData.entries()) {
      const v = String(value).replace(/\\/g, "")
      pfData[key] = v
      if (key !== "signature") {
        paramParts.push(`${key}=${encodeURIComponent(v).replace(/%20/g, "+")}`)
      }
    }
    const pfParamString = paramParts.join("&")
    const signature = pfData.signature

    const config = await getSiteConfig()
    const pg = (config?.payment_gateway as { payfast?: { passphrase?: string } })?.payfast
    const passphrase = (pg?.passphrase ?? "").trim() || null
    const tempStr = passphrase ? `${pfParamString}&passphrase=${encodeURIComponent(passphrase).replace(/%20/g, "+")}` : pfParamString
    const expectedSig = crypto.createHash("md5").update(tempStr).digest("hex")
    if (signature?.toLowerCase() !== expectedSig.toLowerCase()) {
      console.warn("PayFast ITN: signature mismatch")
      await logPayfastAudit({
        action: PayfastAuditAction.ITN_SIGNATURE_INVALID,
        userId: null,
        entityId: (pfData.m_payment_id ?? pfData.pf_payment_id ?? "").trim() || null,
        details: {
          m_payment_id: pfData.m_payment_id ?? null,
          pf_payment_id: pfData.pf_payment_id ?? null,
          payment_status: pfData.payment_status ?? null,
        },
      })
      return new NextResponse("Signature invalid", { status: 200 })
    }

    const paymentStatus = pfData.payment_status
    const userId = (pfData.custom_str1 ?? "").trim()
    if (!userId) {
      console.warn("PayFast ITN: missing custom_str1 (user_id)")
      await logPayfastAudit({
        action: PayfastAuditAction.ITN_MISSING_USER,
        userId: null,
        entityId: (pfData.pf_payment_id ?? "").trim() || null,
        details: {
          m_payment_id: pfData.m_payment_id ?? null,
          pf_payment_id: pfData.pf_payment_id ?? null,
          payment_status: paymentStatus ?? null,
        },
      })
      return new NextResponse("OK", { status: 200 })
    }

    const amountGross = parseFloat(pfData.amount_gross ?? "0") || 0
    const amountNet = pfData.amount_net != null && pfData.amount_net !== "" ? parseFloat(pfData.amount_net) : null
    const amountFee = pfData.amount_fee != null && pfData.amount_fee !== "" ? parseFloat(pfData.amount_fee) : null

    await upsertPaymentFromItn({
      userId,
      payfastPaymentId: String(pfData.pf_payment_id ?? ""),
      mPaymentId: pfData.m_payment_id ?? null,
      amountGross,
      amountNet,
      amountFee,
      itemName: pfData.item_name ?? null,
      itemDescription: pfData.item_description ?? null,
      paymentStatus: paymentStatus === "COMPLETE" ? "COMPLETE" : paymentStatus === "CANCELLED" ? "CANCELLED" : "PENDING",
      token: pfData.token ?? null,
      rawPayload: Object.fromEntries(formData.entries()),
    })

    const normalizedStatus =
      paymentStatus === "COMPLETE" ? "COMPLETE" : paymentStatus === "CANCELLED" ? "CANCELLED" : "PENDING"
    await logPayfastAudit({
      action: PayfastAuditAction.ITN_PROCESSED,
      userId,
      entityId: pfData.m_payment_id || (pfData.pf_payment_id ? String(pfData.pf_payment_id) : null),
      details: {
        payment_status: normalizedStatus,
        pf_payment_id: pfData.pf_payment_id ?? null,
        amount_gross: amountGross,
        currency: pfData.currency ?? "ZAR",
        tier_id: (pfData.custom_str2 ?? "").trim() || null,
      },
    })

    if (paymentStatus === "COMPLETE") {
      const profile = await getProfile(userId)
      const currentPlan = (profile?.billing?.plan as string) ?? "free"
      const tierFromPayment = (pfData.custom_str2 ?? "").trim() || null
      const newPlan = tierFromPayment || (currentPlan === "free" ? "paid" : currentPlan)
      if (newPlan && (currentPlan === "free" || tierFromPayment)) {
        await updateProfile(userId, { billing: { plan: newPlan } })
      }
      const user = await getUserById(userId)
      if (user?.email) {
        sendPaymentConfirmationEmail(user.email, user.name ?? "User", {
          amount: amountGross.toFixed(2),
          currency: pfData.currency ?? "ZAR",
          item_name: pfData.item_name ?? "Subscription",
          date: format(new Date(), "PPpp"),
        }).catch((e) => console.error("Payment confirmation email failed:", e))
      }
    }
  } catch (e) {
    console.error("PayFast ITN error:", e)
    await logPayfastAudit({
      action: PayfastAuditAction.ITN_ERROR,
      userId: null,
      details: {
        message: e instanceof Error ? e.message : "Unknown ITN error",
      },
    })
  }
  return new NextResponse("OK", { status: 200 })
}

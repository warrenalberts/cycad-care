import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"
import { getPayfastPaymentHealth } from "@/lib/payment-health"

/** GET — Admin only. PayFast status summary for the Payments hub (Status tab). */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const health = await getPayfastPaymentHealth()
    return NextResponse.json(health)
  } catch (e) {
    console.error("Payment health:", e)
    return NextResponse.json({ error: "Failed to load payment health" }, { status: 500 })
  }
}

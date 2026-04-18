import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { getPaymentsByUserId } from "@/lib/db-payments"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  try {
    const payments = await getPaymentsByUserId(auth.session.userId)
    return NextResponse.json({ payments })
  } catch (e) {
    console.error("Get user payments error:", e)
    return NextResponse.json({ error: "Failed to load payments" }, { status: 500 })
  }
}

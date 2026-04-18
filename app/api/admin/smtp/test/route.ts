import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { requireSession } from "@/lib/session"
import { sendMail } from "@/lib/email"

/** POST: Send a test email using current SMTP config. Body: { to?: string } — defaults to current user email. */
export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const admin = await ensureAdmin(auth.session.userId)
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const body = (await request.json()) as { to?: string }
    const to = (body.to && String(body.to).trim()) || admin.email
    if (!to) return NextResponse.json({ error: "No recipient" }, { status: 400 })
    const ok = await sendMail({
      to,
      subject: "Plant Data Portal – SMTP test",
      text: "This is a test email from the Plant Data Portal. If you received this, SMTP is configured correctly.",
    })
    if (!ok) return NextResponse.json({ error: "SMTP not configured or send failed. Save settings first." }, { status: 400 })
    return NextResponse.json({ success: true, to })
  } catch (e) {
    console.error("Test SMTP:", e)
    return NextResponse.json({ error: "Send failed" }, { status: 500 })
  }
}

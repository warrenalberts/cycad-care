import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getAllEmailTemplates, updateEmailTemplate, type EmailTemplateId } from "@/lib/db-email-templates"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const templates = await getAllEmailTemplates()
    return NextResponse.json({ templates })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load email templates" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const body = (await request.json()) as { id: EmailTemplateId; subject?: string; body?: string }
    const { id, subject, body: bodyText } = body
    if (!id || (id !== "welcome" && id !== "payment_confirmation")) {
      return NextResponse.json({ error: "Invalid template id" }, { status: 400 })
    }
    const updated = await updateEmailTemplate(id, { subject, body: bodyText })
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_email_template",
      entity_id: id,
      action: "update",
      details: {},
    })
    return NextResponse.json({ template: updated })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to update email template" }, { status: 500 })
  }
}

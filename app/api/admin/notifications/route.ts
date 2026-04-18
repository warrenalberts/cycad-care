import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { ensureAdmin } from "@/lib/db-users"
import { getAllUsers } from "@/lib/db-users"
import {
  createBroadcast,
  listNotificationsAdmin,
} from "@/lib/db-notifications"
import { appendAudit } from "@/lib/audit"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get("userId") ?? undefined
  const limit = 200
  try {
    const notifications = await listNotificationsAdmin({ limit, userId })
    return NextResponse.json({ notifications })
  } catch (e) {
    console.error("Error listing notifications:", e)
    return NextResponse.json(
      { error: "Failed to list notifications" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const adminId = auth.session.userId
  try {
    const payload = (await request.json()) as {
      title: string
      body?: string
      userIds?: string[]
    }
    const { title, body: messageBody, userIds } = payload
    if (!title?.trim()) {
      return NextResponse.json(
        { error: "title required" },
        { status: 400 }
      )
    }
    let targetIds: string[]
    if (Array.isArray(userIds) && userIds.length > 0) {
      targetIds = userIds.filter((id): id is string => typeof id === "string")
    } else {
      const users = await getAllUsers()
      targetIds = users.map((u) => u.id)
    }
    const inserted = await createBroadcast(
      adminId,
      title.trim(),
      messageBody?.trim() ?? null,
      targetIds
    )
    await appendAudit({
      user_id: adminId,
      entity_type: "notification",
      entity_id: "broadcast",
      action: "create",
      details: { title: title.trim(), recipientCount: inserted },
    })
    return NextResponse.json({ ok: true, count: inserted })
  } catch (e) {
    console.error("Error sending broadcast:", e)
    return NextResponse.json(
      { error: "Failed to send notification" },
      { status: 500 }
    )
  }
}

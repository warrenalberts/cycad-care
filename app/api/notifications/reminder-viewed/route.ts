import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { recordReminderViewed } from "@/lib/db-notifications"

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as { taskId: string; dueDate: string }
    const { taskId, dueDate } = body
    if (!taskId || !dueDate) {
      return NextResponse.json(
        { error: "taskId and dueDate required" },
        { status: 400 }
      )
    }
    await recordReminderViewed(userId, taskId, dueDate.slice(0, 10))
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("Error recording reminder view:", e)
    return NextResponse.json(
      { error: "Failed to record" },
      { status: 500 }
    )
  }
}

import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { markNotificationRead, deleteNotification } from "@/lib/db-notifications"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 })
  }
  try {
    const ok = await markNotificationRead(id, userId)
    return NextResponse.json({ ok })
  } catch (e) {
    console.error("Error marking notification read:", e)
    return NextResponse.json(
      { error: "Failed to update" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId
  const { id } = await params
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 })
  }
  try {
    const ok = await deleteNotification(id, userId)
    return NextResponse.json({ ok })
  } catch (e) {
    console.error("Error deleting notification:", e)
    return NextResponse.json(
      { error: "Failed to delete" },
      { status: 500 }
    )
  }
}

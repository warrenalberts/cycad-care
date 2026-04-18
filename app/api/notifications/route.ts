import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import {
  getNotificationsForUser,
  getUnreadCount,
} from "@/lib/db-notifications"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = String(auth.session.userId)

  const { searchParams } = new URL(request.url)
  const countOnly = searchParams.get("count") === "1"
  const lastDaysParam = searchParams.get("lastDays")
  const lastDays = lastDaysParam ? parseInt(lastDaysParam, 10) : undefined

  try {
    if (countOnly) {
      const count = await getUnreadCount(userId)
      return NextResponse.json({ count })
    }
    const unreadOnly = lastDays == null
    const items = await getNotificationsForUser(userId, {
      unreadOnly,
      lastDays: lastDays ?? undefined,
    })
    const count = lastDays == null ? await getUnreadCount(userId) : undefined
    return NextResponse.json(
      lastDays != null ? { items } : { items, count }
    )
  } catch (e) {
    console.error("Error fetching notifications:", e)
    return NextResponse.json(
      { error: "Failed to load notifications" },
      { status: 500 }
    )
  }
}

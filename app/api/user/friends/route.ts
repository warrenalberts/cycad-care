import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getFriendIds, addFriend, removeFriend } from "@/lib/db-friends"
import { getUserById, getUserByEmail } from "@/lib/db-users"
import { requireSession } from "@/lib/session"

/** GET - list current user's friends; returns friend summaries (id, name, email) */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const friendIds = await getFriendIds(userId)
    const friends = await Promise.all(
      friendIds.map(async (id) => {
        const u = await getUserById(id)
        return u ? { id: u.id, name: u.name, email: u.email } : null
      })
    )

    return NextResponse.json({ friends: friends.filter(Boolean) })
  } catch (error) {
    console.error("Error reading friends:", error)
    return NextResponse.json({ error: "Failed to load friends" }, { status: 500 })
  }
}

/** POST { userId, friendId? } or { userId, friendEmail? } - add a friend */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { userId?: string; friendId?: string; friendEmail?: string }
    const { userId, friendId, friendEmail } = body

    if (!userId) {
      return NextResponse.json({ error: "userId required" }, { status: 400 })
    }

    let targetFriendId = friendId
    if (!targetFriendId && friendEmail) {
      const found = await getUserByEmail(friendEmail)
      if (!found) {
        return NextResponse.json({ error: "User not found with that email" }, { status: 404 })
      }
      targetFriendId = found.id
    }
    if (!targetFriendId) {
      return NextResponse.json({ error: "friendId or friendEmail required" }, { status: 400 })
    }

    if (targetFriendId === userId) {
      return NextResponse.json({ error: "You cannot add yourself as a friend" }, { status: 400 })
    }

    const friendUser = await getUserById(targetFriendId)
    if (!friendUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const { areFriends } = await import("@/lib/db-friends")
    if (await areFriends(userId, targetFriendId)) {
      return NextResponse.json({ error: "Already friends" }, { status: 400 })
    }

    await addFriend(userId, targetFriendId)

    await appendAudit({
      user_id: String(userId),
      entity_type: "friend",
      entity_id: targetFriendId,
      action: "friend_add",
      details: { friendId: targetFriendId },
    })

    const friendIds = await getFriendIds(userId)
    const friends = await Promise.all(
      friendIds.map(async (id) => {
        const u = await getUserById(id)
        return u ? { id: u.id, name: u.name, email: u.email } : null
      })
    )
    return NextResponse.json({ friends: friends.filter(Boolean) })
  } catch (error) {
    console.error("Error adding friend:", error)
    return NextResponse.json({ error: "Failed to add friend" }, { status: 500 })
  }
}

/** DELETE - body { friendId } - remove a friend */
export async function DELETE(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as { friendId?: string }
    const { friendId } = body

    if (!friendId) {
      return NextResponse.json({ error: "friendId required" }, { status: 400 })
    }

    await removeFriend(userId, friendId)

    await appendAudit({
      user_id: String(userId),
      entity_type: "friend",
      entity_id: friendId,
      action: "friend_remove",
      details: { friendId },
    })

    const friendIds = await getFriendIds(userId)
    const friends = await Promise.all(
      friendIds.map(async (id) => {
        const u = await getUserById(id)
        return u ? { id: u.id, name: u.name, email: u.email } : null
      })
    )
    return NextResponse.json({ friends: friends.filter(Boolean) })
  } catch (error) {
    console.error("Error removing friend:", error)
    return NextResponse.json({ error: "Failed to remove friend" }, { status: 500 })
  }
}

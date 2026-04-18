import { query } from "@/lib/db"

export async function getFriendIds(userId: string): Promise<string[]> {
  const { rows } = await query<{ friend_id: string }>(
    "SELECT friend_id FROM friends WHERE user_id = $1 ORDER BY friend_id",
    [userId]
  )
  return rows.map((r) => r.friend_id)
}

export async function addFriend(userId: string, friendId: string): Promise<void> {
  await query(
    `INSERT INTO friends (user_id, friend_id) VALUES ($1, $2) ON CONFLICT (user_id, friend_id) DO NOTHING`,
    [userId, friendId]
  )
}

export async function removeFriend(userId: string, friendId: string): Promise<void> {
  await query("DELETE FROM friends WHERE user_id = $1 AND friend_id = $2", [userId, friendId])
}

export async function areFriends(userId: string, friendId: string): Promise<boolean> {
  const { rows } = await query<{ user_id: string }>(
    "SELECT 1 FROM friends WHERE user_id = $1 AND friend_id = $2",
    [userId, friendId]
  )
  return rows.length > 0
}

import { NextResponse } from "next/server"
import { verifyPassword, hashPassword } from "@/lib/password-utils"
import { appendAudit } from "@/lib/audit"
import { getUserById, updateUser } from "@/lib/db-users"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      userId: string
      currentPassword: string
      newPassword: string
    }
    const { userId, currentPassword, newPassword } = body

    if (!userId || currentPassword == null || newPassword == null) {
      return NextResponse.json(
        { error: "userId, currentPassword, and newPassword are required" },
        { status: 400 }
      )
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters" },
        { status: 400 }
      )
    }

    const user = await getUserById(userId)
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (!verifyPassword(currentPassword, user.password_hash)) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 })
    }

    await updateUser(userId, { password_hash: hashPassword(newPassword) })

    await appendAudit({
      user_id: String(userId),
      entity_type: "user_profile",
      entity_id: userId,
      action: "password_change",
      details: {},
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error changing password:", error)
    return NextResponse.json({ error: "Failed to change password" }, { status: 500 })
  }
}

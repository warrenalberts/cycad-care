import { NextResponse } from "next/server"
import { getUserByEmail } from "@/lib/db-users"

/** GET ?email=xxx - find user by email; returns { id, name, email } (no password). For "add friend" flow. */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get("email")?.trim()
    if (!email) {
      return NextResponse.json({ error: "email required" }, { status: 400 })
    }

    const user = await getUserByEmail(email)
    if (!user) {
      return NextResponse.json({ user: null })
    }
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } })
  } catch (error) {
    console.error("Error looking up user:", error)
    return NextResponse.json({ error: "Failed to look up user" }, { status: 500 })
  }
}

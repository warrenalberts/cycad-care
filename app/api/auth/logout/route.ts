import { NextResponse } from "next/server"
import { clearSessionCookieOptions } from "@/lib/session"

/** POST: clear the session cookie so the user is logged out. */
export async function POST() {
  const res = NextResponse.json({ ok: true })
  const { name, value, options } = clearSessionCookieOptions()
  res.cookies.set(name, value, options)
  return res
}

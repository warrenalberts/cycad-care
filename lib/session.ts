import crypto from "crypto"
import { NextResponse } from "next/server"
import { cookies } from "next/headers"

const COOKIE_NAME = "plant-portal-session"
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7 // 7 days
const SECRET =
  process.env.SESSION_SECRET || process.env.AUTH_SECRET || "dev-secret-change-in-production"

function base64UrlEncode(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function base64UrlDecode(str: string): Buffer | null {
  try {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (3 - (str.length % 4)) % 4)
    return Buffer.from(padded, "base64")
  } catch {
    return null
  }
}

export interface SessionPayload {
  userId: string
  email: string
  exp: number
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest()
}

/** Create a signed session token (payload.signature). */
export function createSessionToken(payload: SessionPayload): string {
  const payloadStr = JSON.stringify({ userId: payload.userId, email: payload.email, exp: payload.exp })
  const payloadB64 = base64UrlEncode(Buffer.from(payloadStr, "utf8"))
  const sig = sign(payloadB64)
  return `${payloadB64}.${base64UrlEncode(sig)}`
}

/** Verify and decode a session token. Returns null if invalid or expired. */
export function verifySessionToken(token: string): SessionPayload | null {
  const dot = token.indexOf(".")
  if (dot <= 0) return null
  const payloadB64 = token.slice(0, dot)
  const sigB64 = token.slice(dot + 1)
  const expectedSig = base64UrlEncode(sign(payloadB64))
  if (sigB64 !== expectedSig || expectedSig.length === 0) return null
  const raw = base64UrlDecode(payloadB64)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw.toString("utf8")) as SessionPayload
    if (!parsed.userId || !parsed.exp || typeof parsed.exp !== "number") return null
    if (Date.now() >= parsed.exp * 1000) return null
    return parsed
  } catch {
    return null
  }
}

/** Get session from the current request (cookies()). Use in Server Components / Route Handlers. */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies()
  const token = store.get(COOKIE_NAME)?.value
  if (!token) return null
  return verifySessionToken(token)
}

/** Get session from a Request (e.g. in API route). Reads Cookie header. */
export function getSessionFromRequest(request: Request): SessionPayload | null {
  const cookieHeader = request.headers.get("cookie")
  if (!cookieHeader) return null
  const match = cookieHeader.match(new RegExp(`(?:^|;)\\s*${COOKIE_NAME}=([^;]+)`))
  const token = match?.[1]?.trim()
  if (!token) return null
  return verifySessionToken(token)
}

/** Use in API routes: returns session or a 401 NextResponse. Use session.userId for auth. */
export function requireSession(request: Request): { session: SessionPayload } | { response: NextResponse } {
  const session = getSessionFromRequest(request)
  if (!session) {
    return {
      response: NextResponse.json({ error: "Unauthorized", message: "Session required" }, { status: 401 }),
    }
  }
  return { session }
}

/** Session cookie options for Set-Cookie. */
export function sessionCookieOptions(token: string): { name: string; value: string; options: Record<string, unknown> } {
  const isProd = process.env.NODE_ENV === "production"
  return {
    name: COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax" as const,
      path: "/",
      maxAge: SESSION_MAX_AGE_SEC,
    },
  }
}

/** Clear session cookie (for logout). */
export function clearSessionCookieOptions(): { name: string; value: string; options: Record<string, unknown> } {
  return {
    name: COOKIE_NAME,
    value: "",
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 0,
    },
  }
}

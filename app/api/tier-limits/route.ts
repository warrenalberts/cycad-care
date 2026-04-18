import { NextResponse } from "next/server"
import { getSiteConfig, DEFAULT_TIERS } from "@/lib/db-site-data"
import { requireSession } from "@/lib/session"

/** GET - Returns tiers config (used by client for limits and menu visibility by user plan). */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response

  try {
    const config = await getSiteConfig()
    const tiers = config?.tier_limits ?? DEFAULT_TIERS
    return NextResponse.json({ tiers })
  } catch (e) {
    console.error("tier-limits GET:", e)
    return NextResponse.json({ tiers: DEFAULT_TIERS }, { status: 200 })
  }
}

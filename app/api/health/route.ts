import { NextResponse } from "next/server"
import { query } from "@/lib/db"

/**
 * GET — Liveness / readiness helper for deploy platforms.
 * Returns 200 with JSON; `database: true` when DATABASE_URL is set and SELECT 1 succeeds.
 */
export async function GET() {
  const checks: { database: "up" | "down" | "not_configured" } = {
    database: "not_configured",
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true, checks }, { status: 200 })
  }

  try {
    await query("SELECT 1 AS ok")
    checks.database = "up"
    return NextResponse.json({ ok: true, checks }, { status: 200 })
  } catch {
    checks.database = "down"
    return NextResponse.json({ ok: false, checks }, { status: 503 })
  }
}

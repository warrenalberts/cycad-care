import { NextResponse } from "next/server"
import { queryOne, APP_SCHEMA } from "@/lib/db"

/** GET: diagnose DB connection and schema. Open in browser to see why login/seed might fail. */
export async function GET() {
  const out: Record<string, unknown> = {
    schema: APP_SCHEMA,
    hasDatabaseUrl: !!process.env.DATABASE_URL,
  }
  try {
    const row = await queryOne<{ count: string }>(
      `SELECT COUNT(*) AS count FROM users`
    )
    out.usersCount = row ? parseInt(row.count, 10) : 0
    out.status = "ok"
  } catch (e) {
    out.status = "error"
    out.error = e instanceof Error ? e.message : String(e)
  }
  return NextResponse.json(out)
}

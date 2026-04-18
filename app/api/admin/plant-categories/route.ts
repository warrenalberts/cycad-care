import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getPlantCategories, createPlantCategory } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const categories = await getPlantCategories()
    return NextResponse.json({ categories })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  try {
    const body = (await request.json()) as { id: string; label: string }
    const { id, label } = body
    const tid = (id ?? "").trim()
    const tlabel = (label ?? "").trim()
    if (!tid || !tlabel) return NextResponse.json({ error: "id and label required" }, { status: 400 })

    const existing = await getPlantCategories()
    if (existing.some((c) => c.id === tid)) return NextResponse.json({ error: "Category id already exists" }, { status: 400 })

    const category = await createPlantCategory(tid, tlabel)
    await appendAudit({
      user_id: String(auth.session.userId),
      entity_type: "admin_plant_category",
      entity_id: tid,
      action: "create",
      details: { id: tid, label: tlabel },
    })
    return NextResponse.json({ category })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 })
  }
}

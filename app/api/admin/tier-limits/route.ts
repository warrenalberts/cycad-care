import { NextResponse } from "next/server"
import { ensureAdmin } from "@/lib/db-users"
import { getSiteConfig, updateSiteConfig, DEFAULT_TIERS, type TierDef } from "@/lib/db-site-data"
import { appendAudit } from "@/lib/audit"
import { requireSession } from "@/lib/session"

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const config = await getSiteConfig()
    const tiers = config?.tier_limits
    const list = Array.isArray(tiers) && tiers.length > 0 ? tiers : DEFAULT_TIERS
    return NextResponse.json({ tiers: list })
  } catch (e) {
    console.error("admin tier-limits GET:", e)
    return NextResponse.json({ tiers: DEFAULT_TIERS }, { status: 200 })
  }
}

export async function PATCH(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  try {
    const body = (await request.json()) as { tiers?: TierDef[] }
    const tiers = body.tiers
    if (!Array.isArray(tiers) || tiers.length === 0) {
      return NextResponse.json({ error: "tiers must be a non-empty array" }, { status: 400 })
    }
    const configBefore = await getSiteConfig()
    const previousTiers = configBefore?.tier_limits ?? []
    const normalizedTiers: TierDef[] = tiers.map((t) => ({
      id: String(t?.id ?? ""),
      name: String(t?.name ?? t?.id ?? ""),
      maxPlants: typeof t?.maxPlants === "number" && t.maxPlants >= -1 ? t.maxPlants : -1,
      maxImagesPerPlant: typeof t?.maxImagesPerPlant === "number" && t.maxImagesPerPlant >= -1 ? t.maxImagesPerPlant : -1,
      menuItems: Array.isArray(t?.menuItems) ? t.menuItems.filter((v) => typeof v === "string") : [],
      amount: typeof t?.amount === "number" && t.amount >= 0 ? t.amount : Number(t?.amount) || 0,
      currency: typeof t?.currency === "string" && (t.currency as string).trim() ? (t.currency as string).trim() : "ZAR",
      frequency: t?.frequency === "monthly" || t?.frequency === "yearly" ? t.frequency : "",
    }))
    await updateSiteConfig({ tier_limits: normalizedTiers })
    await appendAudit({
      user_id: auth.session.userId,
      entity_type: "admin_tier_limits",
      entity_id: null,
      action: "update",
      details: {
        tierIds: normalizedTiers.map((t) => t.id),
        previous: previousTiers.map((t) => ({ id: t.id, name: t.name, menuItems: t.menuItems, maxPlants: t.maxPlants, maxImagesPerPlant: t.maxImagesPerPlant, amount: t.amount, currency: t.currency, frequency: t.frequency })),
        updated: normalizedTiers.map((t) => ({ id: t.id, name: t.name, menuItems: t.menuItems, maxPlants: t.maxPlants, maxImagesPerPlant: t.maxImagesPerPlant, amount: t.amount, currency: t.currency, frequency: t.frequency })),
      },
    })
    return NextResponse.json({ tiers: normalizedTiers })
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to save tiers"
    console.error("admin tier-limits PATCH:", e)
    return NextResponse.json(
      { error: "Failed to save tiers", details: process.env.NODE_ENV === "development" ? message : undefined },
      { status: 500 }
    )
  }
}

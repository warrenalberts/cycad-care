import { NextResponse } from "next/server"
import { requireSession } from "@/lib/session"
import { ensureAdmin } from "@/lib/db-users"
import { query } from "@/lib/db"

/**
 * GET: Admin-only overview stats for the dashboard (users, plants, gardens, tasks, payments, activity).
 */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  if (!(await ensureAdmin(auth.session.userId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const [
      usersRes,
      plantsRes,
      gardensRes,
      tasksRes,
      paymentsRes,
      revenueRes,
      notificationsRes,
      auditByTypeRes,
      recentAuditRes,
      usersThisMonthRes,
      plantsThisMonthRes,
    ] = await Promise.all([
      query<{ count: string }>("SELECT COUNT(*)::text AS count FROM users"),
      query<{ count: string }>("SELECT COUNT(*)::text AS count FROM plants"),
      query<{ count: string }>("SELECT COUNT(*)::text AS count FROM gardens"),
      query<{ count: string }>("SELECT COUNT(*)::text AS count FROM tasks"),
      query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_payments WHERE payment_status = $1",
        ["COMPLETE"]
      ).catch(() => ({ rows: [{ count: "0" }] })),
      query<{ total: string }>(
        "SELECT COALESCE(SUM(amount_gross), 0)::text AS total FROM user_payments WHERE payment_status = $1",
        ["COMPLETE"]
      ).catch(() => ({ rows: [{ total: "0" }] })),
      query<{ count: string }>("SELECT COUNT(*)::text AS count FROM notifications").catch(() => ({ rows: [{ count: "0" }] })),
      query<{ entity_type: string; count: string }>(
        "SELECT entity_type, COUNT(*)::text AS count FROM audit WHERE entity_type IS NOT NULL AND entity_type != '' GROUP BY entity_type ORDER BY COUNT(*) DESC LIMIT 10"
      ).catch(() => ({ rows: [] })),
      query<{ entity_type: string; action: string; created_at: string }>(
        "SELECT entity_type, action, created_at::text AS created_at FROM audit ORDER BY created_at DESC LIMIT 15"
      ).catch(() => ({ rows: [] })),
      query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM users WHERE created_at >= date_trunc('month', now())"
      ),
      query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM plants WHERE created_at >= date_trunc('month', now())"
      ),
    ])

    const recentAuditRows = Array.isArray(recentAuditRes.rows) ? recentAuditRes.rows : []
    const auditByTypeRows = Array.isArray(auditByTypeRes.rows) ? auditByTypeRes.rows : []

    return NextResponse.json({
      users: parseInt(usersRes.rows[0]?.count ?? "0", 10),
      plants: parseInt(plantsRes.rows[0]?.count ?? "0", 10),
      gardens: parseInt(gardensRes.rows[0]?.count ?? "0", 10),
      tasks: parseInt(tasksRes.rows[0]?.count ?? "0", 10),
      payments: parseInt(paymentsRes.rows[0]?.count ?? "0", 10),
      revenue: parseFloat(revenueRes.rows[0]?.total ?? "0"),
      notificationsSent: parseInt(notificationsRes.rows[0]?.count ?? "0", 10),
      activityByType: auditByTypeRows.map((r: { entity_type: string; count: string }) => ({ type: r.entity_type, count: parseInt(r.count, 10) })),
      recentActivity: recentAuditRows,
      usersThisMonth: parseInt(usersThisMonthRes.rows[0]?.count ?? "0", 10),
      plantsThisMonth: parseInt(plantsThisMonthRes.rows[0]?.count ?? "0", 10),
    })
  } catch (e) {
    console.error("Admin overview failed:", e)
    return NextResponse.json({ error: "Failed to load overview" }, { status: 500 })
  }
}

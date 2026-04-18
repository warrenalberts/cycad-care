import { query } from "@/lib/db"
import { getRecentDashboardActivity } from "@/lib/db-dashboard-activity"

const emptyStats = () => ({
  totalPlants: 0,
  thriving: 0,
  healthy: 0,
  growing: 0,
  needsAttention: 0,
  todaysTasks: [] as string[],
  recentActivity: [] as { date: string; action: string }[],
})

/** Map plant status (DB value) to stat key. Normalizes lowercase and "needs-attention". */
function statusToStatKey(status: string | null): "thriving" | "healthy" | "growing" | "needsAttention" | null {
  const s = (status ?? "").trim().toLowerCase()
  if (s === "thriving") return "thriving"
  if (s === "healthy") return "healthy"
  if (s === "growing") return "growing"
  if (s === "needs-attention" || s === "needsattention") return "needsAttention"
  return null
}

/** Compute status counts and total from plants for a user (and optional garden). */
async function computeStatsFromPlants(
  userId: string,
  gardenId?: string
): Promise<ReturnType<typeof emptyStats>> {
  let text = "SELECT status FROM plants WHERE user_id = $1"
  const values: string[] = [userId]
  if (gardenId && gardenId !== "all") {
    text += " AND (garden_id = $2 OR (garden_id IS NULL AND $2 = '1'))"
    values.push(gardenId)
  }
  const { rows } = await query<{ status: string | null }>(text, values)
  const stats = emptyStats()
  for (const r of rows) {
    stats.totalPlants += 1
    const key = statusToStatKey(r.status)
    if (key) stats[key] += 1
  }
  return stats
}

export async function getGardenStats(
  userId: string,
  gardenId?: string
): Promise<{ stats: ReturnType<typeof emptyStats> }> {
  const [stats, recentActivity] = await Promise.all([
    computeStatsFromPlants(userId, gardenId),
    getRecentDashboardActivity(userId, gardenId),
  ])
  stats.recentActivity = recentActivity
  return { stats }
}

import { query } from "@/lib/db"
import { getPlantsByUser } from "@/lib/db-plants"

export interface ReportPayload {
  id?: string
  userId?: string
  gardenId?: string
  month?: string
  year?: number
  totalPlantsCount?: number
  totalInvestment?: number
  totalMarketValue?: number
  profitMargin?: string
  plantsByCategory?: Record<string, number>
  plantsByStatus?: Record<string, number>
  monthlyGrowth?: string
  successRate?: string
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

/** Build a report from the user's plants when the reporting table has no cached rows. */
function buildReportFromPlants(
  userId: string,
  gardenId: string | undefined,
  plants: { status: string; category: string; purchasePrice?: number; marketValue?: number }[]
): ReportPayload {
  const now = new Date()
  const month = MONTHS[now.getMonth()] ?? ""
  const year = now.getFullYear()
  const totalPlantsCount = plants.length
  const totalInvestment = plants.reduce((sum, p) => sum + (Number(p.purchasePrice) || 0), 0)
  const totalMarketValue = plants.reduce((sum, p) => sum + (Number(p.marketValue) || 0), 0)
  const plantsByCategory: Record<string, number> = {}
  const plantsByStatus: Record<string, number> = {}
  for (const p of plants) {
    const cat = p.category?.trim() || "Other"
    plantsByCategory[cat] = (plantsByCategory[cat] ?? 0) + 1
    const st = p.status?.trim() || "growing"
    plantsByStatus[st] = (plantsByStatus[st] ?? 0) + 1
  }
  let profitMargin = "—"
  if (totalInvestment > 0 && totalMarketValue > 0) {
    const pct = ((totalMarketValue - totalInvestment) / totalInvestment) * 100
    profitMargin = `${pct.toFixed(1)}%`
  }
  const successCount = (plantsByStatus.thriving ?? 0) + (plantsByStatus.healthy ?? 0)
  const successRate = totalPlantsCount > 0 ? `${((successCount / totalPlantsCount) * 100).toFixed(1)}%` : "0%"
  return {
    id: "live",
    userId,
    gardenId: gardenId === "all" ? "all" : gardenId,
    month,
    year,
    totalPlantsCount,
    totalInvestment,
    totalMarketValue,
    profitMargin,
    plantsByCategory,
    plantsByStatus,
    monthlyGrowth: "—",
    successRate,
  }
}

export async function getReportingByUser(
  userId: string,
  gardenId?: string
): Promise<{ report: ReportPayload | null; trends: unknown[]; categoryValue: unknown[] }> {
  let reports: { id: number; user_id: string; garden_id: string | null; month: string; year: number; payload: unknown }[] = []
  if (gardenId && gardenId !== "all") {
    const { rows } = await query<{ id: number; user_id: string; garden_id: string | null; month: string; year: number; payload: unknown }>(
      "SELECT id, user_id, garden_id, month, year, payload FROM reporting WHERE user_id = $1 AND (garden_id = $2 OR (garden_id IS NULL AND $2 = '1')) ORDER BY year DESC, month DESC",
      [userId, gardenId]
    )
    reports = rows
  } else {
    const { rows } = await query<{ id: number; user_id: string; garden_id: string | null; month: string; year: number; payload: unknown }>(
      "SELECT id, user_id, garden_id, month, year, payload FROM reporting WHERE user_id = $1 ORDER BY year DESC, month DESC",
      [userId]
    )
    reports = rows
  }

  const userReports = reports.map((r) => ({ ...(r.payload as ReportPayload), id: String(r.id), userId: r.user_id, gardenId: r.garden_id ?? undefined, month: r.month, year: r.year }))
  let report: ReportPayload | null = null
  if (gardenId && gardenId !== "all") {
    report = userReports[0] ?? null
  } else {
    if (userReports.length === 0) report = null
    else if (userReports.length === 1) report = userReports[0]
    else {
      const combined: ReportPayload = {
        id: "combined",
        userId,
        gardenId: "all",
        month: userReports[0]?.month ?? "",
        year: userReports[0]?.year ?? 0,
        totalPlantsCount: 0,
        totalInvestment: 0,
        totalMarketValue: 0,
        profitMargin: "",
        plantsByCategory: {},
        plantsByStatus: {},
        monthlyGrowth: "",
        successRate: "",
      }
      for (const r of userReports) {
        combined.totalPlantsCount = (combined.totalPlantsCount ?? 0) + (r.totalPlantsCount ?? 0)
        combined.totalInvestment = (combined.totalInvestment ?? 0) + (r.totalInvestment ?? 0)
        combined.totalMarketValue = (combined.totalMarketValue ?? 0) + (r.totalMarketValue ?? 0)
        for (const [k, v] of Object.entries(r.plantsByCategory ?? {})) {
          combined.plantsByCategory![k] = (combined.plantsByCategory![k] ?? 0) + (v ?? 0)
        }
        for (const [k, v] of Object.entries(r.plantsByStatus ?? {})) {
          combined.plantsByStatus![k] = (combined.plantsByStatus![k] ?? 0) + (v ?? 0)
        }
      }
      if ((combined.totalInvestment ?? 0) > 0 && (combined.totalMarketValue ?? 0) > 0) {
        const pct = ((combined.totalMarketValue! - combined.totalInvestment!) / combined.totalInvestment!) * 100
        combined.profitMargin = `${pct.toFixed(1)}%`
      }
      const total = combined.totalPlantsCount ?? 0
      const success = (combined.plantsByStatus?.thriving ?? 0) + (combined.plantsByStatus?.healthy ?? 0)
      combined.successRate = total > 0 ? `${((success / total) * 100).toFixed(1)}%` : "0%"
      report = combined
    }
  }

  // When no cached report exists, compute from plants so the reporting page works with or without demo data
  if (report == null) {
    const filterGardenId = gardenId === "all" ? undefined : gardenId
    const plants = await getPlantsByUser(userId, filterGardenId)
    report = buildReportFromPlants(userId, gardenId, plants)
  }

  return { report, trends: [], categoryValue: [] }
}

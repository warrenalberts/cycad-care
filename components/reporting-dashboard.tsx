"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import { formatCurrency } from "@/lib/format-units"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, TrendingUp, DollarSign, Leaf, PieChart } from "lucide-react"

interface Report {
  id: string
  userId: string
  month: string
  year: number
  totalPlantsCount: number
  totalInvestment: number
  totalMarketValue: number
  profitMargin: string
  plantsByCategory: Record<string, number>
  plantsByStatus: Record<string, number>
  monthlyGrowth: string
  successRate: string
}

interface Trend {
  date: string
  totalPlants: number
  thriving: number
  healthy: number
  growing: number
  needsAttention: number
}

interface CategoryValue {
  category: string
  investment: number
  marketValue: number
  profitMargin: string
}

export function ReportingDashboard() {
  const { user } = useAuth()
  const { selectedGardenId, gardens } = useGarden()
  const { preferences, moneyFx } = usePreferences()
  const { statuses, categories } = useSiteData()
  const getStatusLabel = (id: string) => statuses.find((s) => s.id === id)?.label ?? id
  const getCategoryLabel = (id: string) => categories.find((c) => c.id === id)?.label ?? id
  const [report, setReport] = useState<Report | null>(null)
  const [trends, setTrends] = useState<Trend[]>([])
  const [categoryValue, setCategoryValue] = useState<CategoryValue[]>([])
  const [loading, setLoading] = useState(true)

  const gardenIdParam = selectedGardenId === "all" ? "all" : selectedGardenId

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }

    async function fetchData() {
      try {
        const res = await fetch(
          `/api/reporting?userId=${user.id}&gardenId=${encodeURIComponent(gardenIdParam)}`
        )
        const data = await res.json()
        setReport(data.report)
        setTrends(data.trends || [])
        setCategoryValue(data.categoryValue || [])
      } catch (error) {
        console.error("Error fetching reporting data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [user, gardenIdParam])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading reports...</p>
        </div>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="p-6 max-w-md">
          <p className="text-foreground font-medium">Report not found</p>
          <p className="text-muted-foreground text-sm mt-1">
            Please check your reporting setup or select a garden from the header.
          </p>
        </Card>
      </div>
    )
  }

  const reportTitle =
    selectedGardenId === "all"
      ? "All gardens"
      : gardens.find((g) => g.id === selectedGardenId)?.name ?? "Garden"

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6">
        <div className="mb-8">
          <h1 className="font-heading text-3xl text-foreground mb-2">
            {reportTitle} Report
          </h1>
          <p className="text-muted-foreground">
            {report.month} {report.year} - Garden Analytics & Insights
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Plants</p>
                <p className="text-2xl font-bold text-foreground">
                  {report.totalPlantsCount}
                </p>
              </div>
              <Leaf className="w-8 h-8 text-primary/50" />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Investment</p>
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(report.totalInvestment, preferences.currency, moneyFx)}
                </p>
              </div>
              <DollarSign className="w-8 h-8 text-accent/50" />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Market Value</p>
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(report.totalMarketValue, preferences.currency, moneyFx)}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-primary/50" />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Profit Margin</p>
                <p className="text-2xl font-bold text-foreground">
                  {report.profitMargin}
                </p>
              </div>
              <PieChart className="w-8 h-8 text-chart-3/50" />
            </div>
          </Card>
        </div>

        {/* Performance Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Plant Status Distribution */}
          <Card className="p-6">
            <h3 className="font-medium text-foreground mb-4">Plant Status</h3>
            <div className="space-y-3">
              {Object.entries(report.plantsByStatus).map(([status, count]) => {
                const total = report.totalPlantsCount
                const percentage = ((count / total) * 100).toFixed(0)
                const statusColors: Record<string, string> = {
                  thriving: "bg-chart-1",
                  healthy: "bg-chart-2",
                  growing: "bg-chart-4",
                  needsAttention: "bg-chart-5",
                }

                return (
                  <div key={status}>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm text-muted-foreground">
                        {getStatusLabel(status)}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {count} ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${statusColors[status]}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Category Distribution */}
          <Card className="p-6">
            <h3 className="font-medium text-foreground mb-4">Plants by Category</h3>
            <div className="space-y-3">
              {Object.entries(report.plantsByCategory).map(([category, count]) => {
                const total = report.totalPlantsCount
                const percentage = ((count / total) * 100).toFixed(0)

                return (
                  <div key={category}>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm text-muted-foreground">
                        {getCategoryLabel(category)}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {count} ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-2">
                      <div
                        className="h-2 rounded-full bg-primary"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        {/* Category Value Analysis */}
        <Card className="p-6 mb-6">
          <h3 className="font-medium text-foreground mb-4">Category Value Analysis</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-4 text-muted-foreground font-medium">
                    Category
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Investment
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Market Value
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Profit Margin
                  </th>
                </tr>
              </thead>
              <tbody>
                {categoryValue.map((cat) => (
                  <tr key={cat.category} className="border-b border-border/50">
                    <td className="py-3 px-4 text-foreground">{getCategoryLabel(cat.category)}</td>
                    <td className="py-3 px-4 text-right text-foreground">
                      {formatCurrency(cat.investment, preferences.currency, moneyFx)}
                    </td>
                    <td className="py-3 px-4 text-right text-foreground">
                      {formatCurrency(cat.marketValue, preferences.currency, moneyFx)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Badge className="bg-primary/20 text-foreground border border-primary/20">
                        {cat.profitMargin}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Trend Timeline */}
        <Card className="p-6">
          <h3 className="font-medium text-foreground mb-4">Growth Trend</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-4 text-muted-foreground font-medium">
                    Date
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Total
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Thriving
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Healthy
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Growing
                  </th>
                  <th className="text-right py-2 px-4 text-muted-foreground font-medium">
                    Needs Attention
                  </th>
                </tr>
              </thead>
              <tbody>
                {trends.map((trend) => (
                  <tr key={trend.date} className="border-b border-border/50">
                    <td className="py-3 px-4 text-foreground">
                      {new Date(trend.date).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-foreground">
                      {trend.totalPlants}
                    </td>
                    <td className="py-3 px-4 text-right text-chart-1">
                      {trend.thriving}
                    </td>
                    <td className="py-3 px-4 text-right text-chart-2">
                      {trend.healthy}
                    </td>
                    <td className="py-3 px-4 text-right text-chart-4">
                      {trend.growing}
                    </td>
                    <td className="py-3 px-4 text-right text-destructive">
                      {trend.needsAttention}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}

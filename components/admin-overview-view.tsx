"use client"

import React, { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts"
import { ChartContainer } from "@/components/ui/chart"
import { format } from "date-fns"
import {
  Users,
  Leaf,
  LayoutGrid,
  ClipboardList,
  CreditCard,
  Bell,
  TrendingUp,
  BarChart3,
  Sprout,
  Package,
} from "lucide-react"

interface OverviewData {
  users: number
  plants: number
  gardens: number
  tasks: number
  payments: number
  revenue: number
  notificationsSent: number
  activityByType: { type: string; count: number }[]
  recentActivity: { entity_type: string; action: string; created_at: string }[]
  usersThisMonth: number
  plantsThisMonth: number
}

const chartConfig = {
  count: { label: "Activity", color: "hsl(var(--primary))" },
}

export function AdminOverviewView() {
  const { user } = useAuth()
  const [data, setData] = useState<OverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" })
        if (!res.ok) {
          setError("Failed to load overview")
          return
        }
        const json = await res.json()
        if (!cancelled) setData(json)
      } catch (e) {
        if (!cancelled) setError("Failed to load overview")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        Loading overview…
      </div>
    )
  }
  if (error || !data) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-destructive">
        {error ?? "No data"}
      </div>
    )
  }

  const displayName = user?.name?.trim() || user?.email?.split("@")[0] || "Admin"

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h2 className="font-heading text-2xl font-semibold text-foreground">
          Hello {displayName}, have a good day :)
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Site and user metrics at a glance
        </p>
      </div>

      {/* Highlight card */}
      <Card className="bg-muted/50 border-border">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="font-medium text-foreground">Grower & collector overview</p>
              <p className="text-sm text-muted-foreground mt-1">
                {data.users} registered users · {data.plants} plants tracked · {data.gardens} gardens
              </p>
            </div>
            <div className="flex items-center gap-2 text-primary">
              <TrendingUp className="h-5 w-5" />
              <span className="text-2xl font-semibold">
                {data.revenue > 0 ? `R ${data.revenue.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}` : "—"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Users</span>
            </div>
            <p className="text-2xl font-semibold text-foreground mt-2">{data.users}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Leaf className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Plants</span>
            </div>
            <p className="text-2xl font-semibold text-foreground mt-2">{data.plants}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <LayoutGrid className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Gardens</span>
            </div>
            <p className="text-2xl font-semibold text-foreground mt-2">{data.gardens}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <ClipboardList className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Tasks</span>
            </div>
            <p className="text-2xl font-semibold text-foreground mt-2">{data.tasks}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CreditCard className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Payments</span>
            </div>
            <p className="text-2xl font-semibold text-foreground mt-2">{data.payments}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Bell className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Notifications</span>
            </div>
            <p className="text-2xl font-semibold text-foreground mt-2">{data.notificationsSent}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main content grid: Activity chart + Revenue / Recent */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Activity by type (most active areas) */}
        <Card className="lg:col-span-2 bg-card border-border">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Activity by area
            </CardTitle>
            <p className="text-xs text-muted-foreground">Most active entity types (audit)</p>
          </CardHeader>
          <CardContent>
            {data.activityByType.length > 0 ? (
              <ChartContainer config={chartConfig} className="h-[260px] w-full">
                <BarChart
                  data={data.activityByType.map((a) => ({ name: a.type, count: a.count }))}
                  margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="text-sm text-muted-foreground py-8 text-center">No activity data yet</p>
            )}
          </CardContent>
        </Card>

        {/* Revenue & this month */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-base">Revenue & growth</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground">Total revenue (completed payments)</p>
              <p className="text-xl font-semibold text-foreground mt-1">
                {data.revenue > 0 ? `R ${data.revenue.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}` : "R 0.00"}
              </p>
            </div>
            <div className="border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">This month</p>
              <div className="flex items-center gap-2 mt-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{data.usersThisMonth} new users</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Sprout className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{data.plantsThisMonth} new plants</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent activity table */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            Recent activity
          </CardTitle>
          <p className="text-xs text-muted-foreground">Latest audit entries</p>
        </CardHeader>
        <CardContent>
          {data.recentActivity.length > 0 ? (
            <div className="rounded-md border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentActivity.map((row, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{row.entity_type || "—"}</TableCell>
                      <TableCell>{row.action || "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {row.created_at ? format(new Date(row.created_at), "PPp") : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">No recent activity</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

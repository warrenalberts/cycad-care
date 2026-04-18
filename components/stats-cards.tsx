"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Sprout, Heart, CircleCheck, TrendingUp, AlertTriangle } from "lucide-react"

type StatKey = "totalPlants" | "thriving" | "healthy" | "growing" | "needsAttention"

interface StatsCardsProps {
  stats: {
    totalPlants: number
    thriving: number
    healthy: number
    growing: number
    needsAttention: number
  }
  /** Which stat is currently active / filtered, if any */
  activeKey?: StatKey
  /** Called when a stat card is clicked */
  onSelectKey?: (key: StatKey) => void
}

const statItems: {
  key: StatKey
  label: string
  icon: React.ComponentType<{ className?: string }>
  color: string
}[] = [
  { key: "totalPlants", label: "Total Plants", icon: Sprout, color: "text-primary" },
  { key: "thriving", label: "Thriving", icon: Heart, color: "text-chart-1" },
  { key: "healthy", label: "Healthy", icon: CircleCheck, color: "text-chart-2" },
  { key: "growing", label: "Growing", icon: TrendingUp, color: "text-chart-3" },
  { key: "needsAttention", label: "Needs Care", icon: AlertTriangle, color: "text-chart-5" },
]

export function StatsCards({ stats, activeKey, onSelectKey }: StatsCardsProps) {
  const isInteractive = Boolean(onSelectKey)

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {statItems.map((item) => {
        const isActive = activeKey === item.key

        return (
          <Card
            key={item.key}
            className={`border-border bg-card transition-colors ${
              isInteractive ? "cursor-pointer hover:bg-muted/60" : ""
            } ${isActive ? "border-primary/60 bg-primary/5" : ""}`}
            onClick={onSelectKey ? () => onSelectKey(item.key) : undefined}
            role={isInteractive ? "button" : undefined}
            tabIndex={isInteractive ? 0 : -1}
            onKeyDown={
              isInteractive
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onSelectKey?.(item.key)
                    }
                  }
                : undefined
            }
          >
            <CardContent className="flex items-center gap-4 p-5">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted ${item.color}`}>
                <item.icon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-foreground">{stats[item.key]}</p>
                <p className="text-sm text-muted-foreground">{item.label}</p>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

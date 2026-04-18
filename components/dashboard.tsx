"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { useSiteData } from "@/lib/site-data-context"
import { StatsCards } from "@/components/stats-cards"
import { PlantCard, type Plant } from "@/components/plant-card"
import { LogPlantEventDialog } from "@/components/log-plant-event-dialog"
import { ActivityFeed } from "@/components/activity-feed"
import { TasksPanel } from "@/components/tasks-panel"
import type { Task } from "@/components/tasks-view"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { AddPlantDialog } from "@/components/add-plant-dialog"
import { Search, Leaf } from "lucide-react"

interface GardenStats {
  totalPlants: number
  thriving: number
  healthy: number
  growing: number
  needsAttention: number
  todaysTasks: string[]
  recentActivity: { date: string; action: string }[]
}

interface DashboardProps {
  onNavigateToTasks?: () => void
}

export function Dashboard({ onNavigateToTasks }: DashboardProps) {
  const { user } = useAuth()
  const { selectedGardenId, gardens } = useGarden()
  const { categories: siteCategories, statuses } = useSiteData()
  const categoryOptions = [{ id: "All", label: "All" }, ...siteCategories]
  const router = useRouter()
  const [plants, setPlants] = useState<Plant[]>([])
  const [stats, setStats] = useState<GardenStats | null>(null)
  const [eventPlant, setEventPlant] = useState<Plant | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const plantsSectionRef = useRef<HTMLDivElement | null>(null)
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<Task[]>([])

  const gardenIdParam = selectedGardenId === "all" ? "all" : selectedGardenId

  const fetchDashboardData = useCallback(async () => {
    if (!user) return
    const [plantsRes, statsRes, tasksRes] = await Promise.all([
      fetch(`/api/plants?userId=${user.id}&gardenId=${encodeURIComponent(gardenIdParam)}`, {
        credentials: "same-origin",
      }),
      fetch(`/api/stats?userId=${user.id}&gardenId=${encodeURIComponent(gardenIdParam)}`, {
        credentials: "same-origin",
      }),
      fetch(`/api/tasks?userId=${user.id}&gardenId=${encodeURIComponent(gardenIdParam)}`, {
        credentials: "same-origin",
      }),
    ])
    const plantsData = await plantsRes.json()
    const statsData = await statsRes.json()
    const tasksData = await tasksRes.json()
    setPlants(plantsData.plants || [])
    setStats(statsData.stats || null)
    setTasks(tasksData.tasks || [])
  }, [user, gardenIdParam])

  /** Stats (including recent activity from audit) only refresh on load/garden change unless we refetch after mutations. */
  const refetchStats = useCallback(async () => {
    if (!user) return
    try {
      const statsRes = await fetch(
        `/api/stats?userId=${user.id}&gardenId=${encodeURIComponent(gardenIdParam)}`,
        { credentials: "same-origin" }
      )
      const statsData = await statsRes.json()
      setStats(statsData.stats || null)
    } catch (e) {
      console.error("Failed to refresh stats:", e)
    }
  }, [user, gardenIdParam])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    setLoading(true)
    fetchDashboardData()
      .catch((err) => console.error("Failed to fetch data:", err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user, fetchDashboardData])

  const targetGardenId = selectedGardenId === "all" ? (gardens[0]?.id ?? "1") : selectedGardenId

  const handleAddPlant = (plantOrData: Plant | Omit<Plant, "id" | "userId">) => {
    const newPlant: Plant =
      "id" in plantOrData && "userId" in plantOrData && plantOrData.id != null
        ? (plantOrData as Plant)
        : {
            ...(plantOrData as Omit<Plant, "id" | "userId">),
            id: String(Date.now()),
            userId: user!.id,
            gardenId: targetGardenId,
          }
    setPlants((prev) => [newPlant, ...prev])
    void refetchStats()
  }

  const filteredPlants = plants.filter((plant: Plant) => {
    const matchesSearch =
      plant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      plant.species.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory =
      selectedCategory === "All" || plant.category === selectedCategory
    const plantStatus = (plant.status ?? "").trim().toLowerCase()
    const filterStatus = statusFilter.trim().toLowerCase()
    const matchesStatus =
      statusFilter === "all" ? true : plantStatus === filterStatus

    return matchesSearch && matchesCategory && matchesStatus
  })

  const handleStatClick = (key: "totalPlants" | "thriving" | "healthy" | "growing" | "needsAttention") => {
    if (key === "totalPlants") {
      setStatusFilter("all")
    } else if (key === "needsAttention") {
      setStatusFilter("needs-attention")
    } else {
      setStatusFilter(key)
    }
    if (plantsSectionRef.current) {
      plantsSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  const activeStatKey =
    statusFilter === "all"
      ? undefined
      : statusFilter === "needs-attention"
      ? "needsAttention"
      : statusFilter

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-2xl bg-primary/10">
            <Leaf className="h-8 w-8 text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">Loading your garden...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full bg-background">
      <main className="flex-1 overflow-auto">
        <div className="p-6">
        {/* Welcome section */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground lg:text-4xl text-balance">
              {selectedGardenId === "all"
                ? "All gardens"
                : gardens.find((g) => g.id === selectedGardenId)?.name ?? user?.gardenName}
            </h1>
            <p className="mt-1 text-muted-foreground">
              Welcome back, {user?.name}. Here is how your garden{selectedGardenId === "all" ? "s are" : ""} doing today.
            </p>
          </div>
          <AddPlantDialog onAdd={handleAddPlant} defaultGardenId={targetGardenId} />
        </div>

        {/* Stats */}
        {stats && (
          <div className="mb-8">
            <StatsCards stats={stats} activeKey={activeStatKey} onSelectKey={handleStatClick} />
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[1fr_1fr_minmax(200px,260px)]">
          {/* Plants section */}
          <div ref={plantsSectionRef} className="lg:col-span-2">
            {/* Search and filter bar */}
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search plants..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 border-border bg-card pl-10 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {categoryOptions.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className="focus:outline-none"
                  >
                    <Badge
                      variant={selectedCategory === cat.id ? "default" : "outline"}
                      className={`cursor-pointer transition-colors ${
                        selectedCategory === cat.id
                          ? "bg-primary text-primary-foreground hover:bg-primary/90"
                          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {cat.label}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>

            {filteredPlants.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 [&>*]:min-w-0">
                {filteredPlants.map((plant) => (
                  <PlantCard
                    key={plant.id}
                    plant={plant}
                    onClick={(p) => router.push(`/plant/${p.id}`)}
                    onLogEvent={setEventPlant}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
                <Leaf className="mb-3 h-10 w-10 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No plants found matching your search.</p>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <TasksPanel
              tasks={tasks}
              onNavigateToTasks={onNavigateToTasks}
              onToggleComplete={async (id, completed) => {
                try {
                  const res = await fetch(`/api/tasks/${id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ completed }),
                  })
                  if (res.ok) {
                    const data = await res.json()
                    setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)))
                  }
                } catch (e) {
                  console.error(e)
                }
              }}
            />
            {stats && <ActivityFeed activities={stats.recentActivity} />}
          </div>
        </div>
        </div>
      </main>

      <LogPlantEventDialog
        plant={eventPlant}
        open={!!eventPlant}
        onClose={() => setEventPlant(null)}
        onLogged={(updated) => {
          setPlants((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
          setEventPlant(null)
          void refetchStats()
        }}
      />
    </div>
  )
}

"use client"

import { useRouter } from "next/navigation"
import { useState, useEffect, useCallback } from "react"
import { GardenProvider } from "@/lib/garden-context"
import { SidebarNav, type ViewType } from "@/components/sidebar-nav"
import { DashboardHeader } from "@/components/dashboard-header"
import { Dashboard } from "@/components/dashboard"
import { GardenView } from "@/components/garden-view"
import { ReportingDashboard } from "@/components/reporting-dashboard"
import { TasksView } from "@/components/tasks-view"
import { MarketplaceView } from "@/components/marketplace-view"
import { FriendsView } from "@/components/friends-view"
import { AdminView } from "@/components/admin-view"
import { BulkOperationsView } from "@/components/bulk-operations-view"
import { TiersView } from "@/components/tiers-view"
import { PlantConfigView } from "@/components/plant-config-view"
import { SystemConfigDropdownsView } from "@/components/system-config-dropdowns-view"
import { GermplasmSettingsView } from "@/components/germplasm-settings-view"
import type { User } from "@/lib/auth-context"

const ROUTED_VIEWS: ViewType[] = [
  "plants",
  "soil-mixtures",
  "supplies",
  "seed-bank",
  "pollen-bank",
  "beds",
  "emails",
  "germplasm",
  "payments",
]

export function AuthenticatedApp({ user }: { user: User }) {
  const router = useRouter()
  const [currentView, setCurrentView] = useState<ViewType>("dashboard")

  useEffect(() => {
    if (user?.role === "admin") setCurrentView("admin")
    else if (user) setCurrentView("dashboard")
  }, [user])

  const onViewChange = useCallback(
    (view: ViewType) => {
      if (ROUTED_VIEWS.includes(view)) {
        router.push(`/${view}`)
        return
      }
      setCurrentView(view)
    },
    [router]
  )

  const renderView = () => {
    switch (currentView) {
      case "garden":
        return <GardenView key="garden" />
      case "tasks":
        return <TasksView key="tasks" />
      case "reporting":
        return <ReportingDashboard key="reporting" />
      case "marketplace":
        return <MarketplaceView key="marketplace" />
      case "friends":
        return <FriendsView key="friends" />
      case "admin":
        return <AdminView key="admin" />
      case "tiers":
        return <TiersView key="tiers" />
      case "plant-config":
        return <PlantConfigView key="plant-config" />
      case "system-config":
        return <SystemConfigDropdownsView key="system-config" />
      case "germplasm":
        return <GermplasmSettingsView key="germplasm" />
      case "bulk":
        return <BulkOperationsView key="bulk" />
      default:
        return <Dashboard key="dashboard" onNavigateToTasks={() => setCurrentView("tasks")} />
    }
  }

  return (
    <GardenProvider userId={user.id}>
      <div className="grid h-screen min-h-0 w-full grid-cols-[16rem_1fr] grid-rows-1 overflow-hidden bg-background">
        <SidebarNav currentView={currentView} onViewChange={onViewChange} />
        <div className="flex min-w-0 flex-col overflow-hidden">
          <DashboardHeader />
          <div className="flex-1 overflow-y-auto">{renderView()}</div>
        </div>
      </div>
    </GardenProvider>
  )
}

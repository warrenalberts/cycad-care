"use client"

import React, { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { GardenProvider } from "@/lib/garden-context"
import { SidebarNav, type ViewType } from "@/components/sidebar-nav"
import { DashboardHeader } from "@/components/dashboard-header"

function pathnameToView(pathname: string): ViewType {
  const segment = pathname?.split("/").filter(Boolean)[0] ?? ""
  if (segment === "dashboard") return "dashboard"
  if (segment === "garden") return "garden"
  if (segment === "plants") return "plants"
  if (segment === "tasks") return "tasks"
  if (segment === "reporting") return "reporting"
  if (segment === "marketplace") return "marketplace"
  if (segment === "friends") return "friends"
  if (segment === "soil-mixtures") return "soil-mixtures"
  if (segment === "supplies") return "supplies"
  if (segment === "seed-bank") return "seed-bank"
  if (segment === "pollen-bank") return "pollen-bank"
  if (segment === "beds") return "beds"
  if (segment === "admin") return "admin"
  if (segment === "payments") return "payments"
  if (segment === "emails") return "emails"
  if (segment === "tiers") return "tiers"
  if (segment === "plant-config") return "plant-config"
  if (segment === "system-config") return "system-config"
  if (segment === "germplasm") return "germplasm"
  if (segment === "bulk") return "bulk"
  if (segment === "upgrade") return "dashboard"
  if (segment === "notifications") return "dashboard"
  return "dashboard"
}

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const currentView = pathnameToView(pathname ?? "")

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/")
    }
  }, [isLoading, user, router])

  const onViewChange = (view: ViewType) => {
    const path = view === "dashboard" ? "/dashboard" : `/${view}`
    router.push(path)
  }

  if (!isLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <GardenProvider userId={user?.id ?? null}>
      <div className="grid h-screen min-h-0 w-full grid-cols-[16rem_1fr] grid-rows-1 overflow-hidden bg-background">
        <SidebarNav currentView={currentView} onViewChange={onViewChange} />
        <div className="flex min-w-0 flex-col overflow-hidden">
          <DashboardHeader />
          <div className="flex-1 overflow-y-auto">
            {children}
          </div>
        </div>
      </div>
    </GardenProvider>
  )
}

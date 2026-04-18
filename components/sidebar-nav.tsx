"use client"

import { Button } from "@/components/ui/button"
import {
  LayoutGrid,
  BarChart3,
  Leaf,
  ShoppingBag,
  Shield,
  ClipboardList,
  Package,
  Layers,
  Sprout,
  List,
  Droplets,
  FlaskConical,
  Mail,
  Square,
  Wind,
  CircleDot,
  GitBranch,
  CreditCard,
  SlidersHorizontal,
} from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { useBranding } from "@/lib/branding-context"
import { BrandingAppIcon } from "@/components/branding-app-icon"
import { useAllowedMenuViews } from "@/lib/use-allowed-menu-views"

export type ViewType =
  | "dashboard"
  | "garden"
  | "plants"
  | "tasks"
  | "reporting"
  | "marketplace"
  | "friends"
  | "soil-mixtures"
  | "supplies"
  | "seed-bank"
  | "pollen-bank"
  | "beds"
  | "admin"
  | "emails"
  | "tiers"
  | "plant-config"
  | "germplasm"
  | "bulk"
  | "payments"
  | "system-config"

interface SidebarNavProps {
  currentView: ViewType
  onViewChange: (view: ViewType) => void
}

const NAV_ITEMS: {
  label: string
  view: ViewType
  icon: React.ComponentType<{ className?: string }>
  adminOnly?: boolean
}[] = [
  { label: "Dashboard", view: "dashboard", icon: LayoutGrid },
  { label: "Garden View", view: "garden", icon: Leaf },
  { label: "Plants", view: "plants", icon: List },
  { label: "Tasks & Reminders", view: "tasks", icon: ClipboardList },
  { label: "Reporting", view: "reporting", icon: BarChart3 },
  { label: "Marketplace", view: "marketplace", icon: ShoppingBag },
  { label: "Soil mixtures", view: "soil-mixtures", icon: Droplets },
  { label: "Supplies", view: "supplies", icon: FlaskConical },
  { label: "Seed bank", view: "seed-bank", icon: CircleDot },
  { label: "Pollen bank", view: "pollen-bank", icon: Wind },
  { label: "Garden beds", view: "beds", icon: Square },
  { label: "Bulk Operations", view: "bulk", icon: Package },
  { label: "Admin", view: "admin", icon: Shield, adminOnly: true },
  { label: "Payments", view: "payments", icon: CreditCard, adminOnly: true },
  { label: "Emails", view: "emails", icon: Mail, adminOnly: true },
  { label: "Tiers", view: "tiers", icon: Layers, adminOnly: true },
  { label: "Plant config", view: "plant-config", icon: Sprout, adminOnly: true },
  { label: "System config", view: "system-config", icon: SlidersHorizontal, adminOnly: true },
  { label: "Germplasm & lineage", view: "germplasm", icon: GitBranch, adminOnly: true },
]

export function SidebarNav({ currentView, onViewChange }: SidebarNavProps) {
  const { user } = useAuth()
  const branding = useBranding()
  const isAdmin = user?.role === "admin"
  const allowedViews = useAllowedMenuViews()

  return (
    <aside className="flex h-full min-h-0 w-full min-w-0 flex-col border-r border-border bg-card">
      {/* h-16 + border-b matches DashboardHeader so the rule lines up with the top bar */}
      <div className="flex h-16 shrink-0 items-center justify-center border-b border-border px-4">
        <div className="flex min-w-0 max-w-full items-center justify-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary">
            <BrandingAppIcon className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="min-w-0 shrink">
            <h1 className="truncate font-heading text-sm font-bold leading-tight text-foreground">{branding.appName}</h1>
            <p className="truncate text-[10px] leading-tight text-muted-foreground">{branding.tagline}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {NAV_ITEMS.filter((item) => (item.adminOnly ? isAdmin : allowedViews.has(item.view)))
          .map((item) => {
            const Icon = item.icon
            const isActive = currentView === item.view
            return (
              <Button
                key={item.view}
                variant={isActive ? "secondary" : "ghost"}
                className="w-full justify-start gap-3"
                onClick={() => onViewChange(item.view)}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Button>
            )
          })}
      </nav>
    </aside>
  )
}

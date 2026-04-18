"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { LogOut, ChevronDown, Settings, Search, LayoutGrid, Bell, ClipboardList, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { UserPreferencesDialog } from "@/components/user-preferences-dialog"
import { GardenSwitcher } from "@/components/garden-switcher"
import { useAllowedMenuViews } from "@/lib/use-allowed-menu-views"

export interface NotificationItem {
  type: "broadcast" | "reminder"
  id: string
  title: string
  body?: string | null
  createdAt: string
  readAt?: string | null
  taskId?: string
  dueDate?: string
}

function getInitials(name: string | undefined): string {
  if (!name?.trim()) return "?"
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    const first = parts[0].slice(0, 1)
    const last = parts[parts.length - 1].slice(0, 1)
    return (first + last).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase() || "?"
}

/** Admins always use initials in the shell; use email local-part if name is empty. */
function getAdminInitialsLabel(name: string | undefined, email: string | undefined): string {
  const fromName = getInitials(name)
  if (fromName !== "?") return fromName
  const local = email?.split("@")[0]?.replace(/[^a-zA-Z0-9]/g, "") ?? ""
  if (local.length >= 2) return local.slice(0, 2).toUpperCase()
  if (local.length === 1) return local.toUpperCase()
  return "?"
}

const APP_LAUNCHER_LINKS: { path: string; label: string }[] = [
  { path: "/dashboard", label: "Dashboard" },
  { path: "/plants", label: "Plants" },
  { path: "/garden", label: "Garden View" },
  { path: "/tasks", label: "Tasks & Reminders" },
  { path: "/reporting", label: "Reporting" },
  { path: "/marketplace", label: "Marketplace" },
  { path: "/soil-mixtures", label: "Soil Mixtures" },
  { path: "/supplies", label: "Supplies" },
  { path: "/seed-bank", label: "Seed bank" },
  { path: "/pollen-bank", label: "Pollen bank" },
  { path: "/beds", label: "Garden Beds" },
]

const APP_LAUNCHER_LINKS_ADMIN: { path: string; label: string }[] = [
  { path: "/admin", label: "Admin" },
  { path: "/payments", label: "Payments" },
  { path: "/emails", label: "Emails" },
  { path: "/tiers", label: "Tiers" },
  { path: "/plant-config", label: "Plant config" },
  { path: "/system-config", label: "System config" },
  { path: "/germplasm", label: "Germplasm & lineage" },
]

export function DashboardHeader() {
  const router = useRouter()
  const { user, logout, isLoading: authLoading } = useAuth()
  const allowedMenuViews = useAllowedMenuViews()
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [notificationCount, setNotificationCount] = useState(0)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationItems, setNotificationItems] = useState<NotificationItem[]>([])
  const [broadcastPopup, setBroadcastPopup] = useState<NotificationItem | null>(null)

  const fetchNotificationCount = useCallback(async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/notifications?count=1&_=${Date.now()}`, { credentials: "same-origin", cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (res.ok && typeof data.count === "number") {
        setNotificationCount(data.count)
      }
    } catch {
      // ignore
    }
  }, [user?.id])

  const fetchNotificationList = useCallback(async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/notifications?lastDays=7&_=${Date.now()}`, { credentials: "same-origin", cache: "no-store" })
      const data = await res.json()
      if (res.ok && Array.isArray(data.items)) {
        setNotificationItems(data.items)
        const unreadFromList = data.items.filter((i: NotificationItem) => i.type === "broadcast" && !i.readAt).length
        if (unreadFromList > 0) {
          setNotificationCount((prev) => (unreadFromList > prev ? unreadFromList : prev))
        }
      }
    } catch {
      // ignore
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    fetchNotificationCount()
    const t1 = setTimeout(fetchNotificationCount, 300)
    const t2 = setTimeout(fetchNotificationCount, 1000)
    const t = setInterval(fetchNotificationCount, 60000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearInterval(t)
    }
  }, [user?.id, fetchNotificationCount])

  useEffect(() => {
    if (!authLoading && user?.id) {
      fetchNotificationCount()
    }
  }, [authLoading, user?.id, fetchNotificationCount])

  useEffect(() => {
    if (!user?.id || authLoading) return
    const t = setTimeout(() => {
      fetchNotificationList()
    }, 200)
    return () => clearTimeout(t)
  }, [user?.id, authLoading, fetchNotificationList])

  useEffect(() => {
    if (!user?.id) return
    const onFocus = () => fetchNotificationCount()
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [user?.id, fetchNotificationCount])

  useEffect(() => {
    if (notificationsOpen && user?.id) {
      fetchNotificationCount()
      fetchNotificationList()
    }
  }, [notificationsOpen, user?.id, fetchNotificationCount, fetchNotificationList])

  const handleNotificationClick = async (item: NotificationItem) => {
    setNotificationsOpen(false)
    if (item.type === "broadcast") {
      setBroadcastPopup(item)
      if (!item.readAt) {
        try {
          await fetch(`/api/notifications/${item.id}`, {
            method: "PATCH",
            credentials: "same-origin",
          })
          fetchNotificationCount()
        } catch {
          // ignore
        }
      }
    } else {
      if (item.taskId && item.dueDate) {
        try {
          await fetch("/api/notifications/reminder-viewed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ taskId: item.taskId, dueDate: item.dueDate }),
          })
          fetchNotificationCount()
        } catch {
          // ignore
        }
      }
      router.push("/tasks")
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (q) router.push(`/plants?search=${encodeURIComponent(q)}`)
  }

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-card/80 backdrop-blur-md">
        {/* border-b on this h-16 row (not the outer header) so the rule lines up with SidebarNav top strip */}
        <div className="flex h-16 w-full shrink-0 items-center border-b border-border px-4 lg:px-8">
          <div className="flex min-w-0 flex-1 justify-center px-4">
            {user?.role !== "admin" && <GardenSwitcher />}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <form onSubmit={handleSearch} className="flex rounded-md border border-border bg-muted/30 overflow-hidden">
              <Input
                type="search"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-40 border-0 bg-transparent focus-visible:ring-0 sm:w-48"
              />
              <Button type="submit" variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-none text-muted-foreground hover:bg-muted hover:text-foreground">
                <Search className="h-4 w-4" />
              </Button>
            </form>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full border border-dashed border-border text-muted-foreground hover:bg-muted hover:text-foreground">
                  <LayoutGrid className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 border-border bg-card text-foreground">
                {(user?.role === "admin" ? APP_LAUNCHER_LINKS_ADMIN : APP_LAUNCHER_LINKS).map(({ path, label }) => (
                  <DropdownMenuItem
                    key={path}
                    className="cursor-pointer focus:bg-muted focus:text-foreground"
                    onClick={() => router.push(path)}
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu open={notificationsOpen} onOpenChange={setNotificationsOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full border border-dashed border-border text-muted-foreground hover:bg-muted hover:text-foreground">
                  <Bell className="h-4 w-4" />
                  {notificationCount > 0 && (
                    <Badge className="absolute -right-1 -top-1 h-4 min-w-4 rounded-full border-0 bg-destructive px-1 text-[10px] text-destructive-foreground">
                      {notificationCount > 99 ? "99+" : notificationCount}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 max-h-[360px] overflow-hidden flex flex-col border-border bg-card text-foreground">
                <div className="p-3 text-sm font-medium text-foreground border-b border-border shrink-0">Notifications</div>
                <div className="overflow-y-auto shrink min-h-0">
                  {notificationItems.length === 0 ? (
                    <div className="p-3 text-sm text-muted-foreground">No new notifications</div>
                  ) : (
                    notificationItems.map((item) => (
                      <DropdownMenuItem
                        key={item.id}
                        className="cursor-pointer focus:bg-muted focus:text-foreground flex flex-col items-start gap-0.5 py-3"
                        onClick={() => handleNotificationClick(item)}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          {item.type === "reminder" && <ClipboardList className="h-4 w-4 text-muted-foreground" />}
                          {item.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {item.type === "broadcast" ? "Broadcast" : "Reminder due today"}
                        </span>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
                <div className="border-t border-border p-2 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-center text-muted-foreground"
                    onClick={() => { setNotificationsOpen(false); router.push("/notifications") }}
                  >
                    View all (last 7 days)
                  </Button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            <Dialog open={!!broadcastPopup} onOpenChange={(open) => !open && setBroadcastPopup(null)}>
              <DialogContent className="border-border bg-card text-foreground max-w-md">
                <DialogHeader>
                  <DialogTitle>{broadcastPopup?.title ?? "Notification"}</DialogTitle>
                </DialogHeader>
                <div className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {broadcastPopup?.body || "No message."}
                </div>
              </DialogContent>
            </Dialog>
            <span className="hidden max-w-[140px] truncate text-sm text-muted-foreground sm:inline lg:max-w-[180px]">
              {user?.email}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-2 text-foreground hover:bg-muted hover:text-foreground"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary/30 bg-primary/10 text-primary text-xs font-medium">
                    {user?.role === "admin" ? (
                      <span aria-hidden>{getAdminInitialsLabel(user.name, user.email)}</span>
                    ) : user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span aria-hidden>{getInitials(user?.name)}</span>
                    )}
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 border-border bg-card text-foreground">
                <DropdownMenuItem
                  onClick={() => setPreferencesOpen(true)}
                  className="cursor-pointer focus:bg-muted focus:text-foreground"
                >
                  <Settings className="mr-2 h-4 w-4" />
                  Preferences
                </DropdownMenuItem>
                {allowedMenuViews.has("friends") && (
                  <DropdownMenuItem
                    onClick={() => router.push("/friends")}
                    className="cursor-pointer focus:bg-muted focus:text-foreground"
                  >
                    <Users className="mr-2 h-4 w-4" />
                    Friends
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-muted-foreground focus:bg-muted focus:text-foreground"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <UserPreferencesDialog open={preferencesOpen} onOpenChange={setPreferencesOpen} />
    </>
  )
}

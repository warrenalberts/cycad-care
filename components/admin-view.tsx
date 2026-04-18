"use client"

import React, { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Shield,
  Users,
  Plus,
  Pencil,
  Trash2,
  Palette,
  ScrollText,
  CalendarIcon,
  Settings2,
  Bell,
  LayoutDashboard,
} from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { format } from "date-fns"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { AdminNotificationsView } from "@/components/admin-notifications-view"
import { AdminOverviewView } from "@/components/admin-overview-view"
import { AdminUserAccessSettings } from "@/components/admin-user-access-settings"
import type { UserSettings } from "@/lib/db-system-config"
import { BrandingIconPicker } from "@/components/branding-icon-picker"
import { normalizeBrandingIconKey, type BrandingIconKey } from "@/lib/app-branding-icons"
interface AuditEntryRow {
  id: string
  user_id: string
  timestamp: string
  entity_type: string
  entity_id: string | null
  action: string
  details: Record<string, unknown>
}

interface UserRecord {
  id: string
  email: string
  name: string
  gardenName: string
  role?: string
  plan?: string
  hasPaid?: boolean
  accountStatusId?: string
  accountStatusLabel?: string
}

export function AdminView() {
  const { user } = useAuth()
  const [users, setUsers] = useState<UserRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    avatar: "/images/avatar-placeholder.jpg",
    gardenName: "",
    role: "user" as "user" | "admin",
    plan: "free",
    accountStatusId: "enabled",
  })
  const [saving, setSaving] = useState(false)
  const [branding, setBranding] = useState({
    appName: "GreenThumb",
    tagline: "Garden Portal",
    appIconKey: "Leaf" as BrandingIconKey,
  })
  const [brandingSaving, setBrandingSaving] = useState(false)
  const [activeTab, setActiveTab] = useState("overview")
  const [auditEntries, setAuditEntries] = useState<AuditEntryRow[]>([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditFilterUserId, setAuditFilterUserId] = useState<string>("")
  const [auditFilterEntityType, setAuditFilterEntityType] = useState("")
  const [auditFilterAction, setAuditFilterAction] = useState("")
  const [auditFilterFromDate, setAuditFilterFromDate] = useState("")
  const [auditFilterToDate, setAuditFilterToDate] = useState("")
  const [auditFromOpen, setAuditFromOpen] = useState(false)
  const [auditToOpen, setAuditToOpen] = useState(false)
  const [auditEntityTypeOptions, setAuditEntityTypeOptions] = useState<string[]>([])
  const [auditActionOptions, setAuditActionOptions] = useState<string[]>([])
  const [auditEntityTypeOpen, setAuditEntityTypeOpen] = useState(false)
  const [auditActionOpen, setAuditActionOpen] = useState(false)
  const [tierOptions, setTierOptions] = useState<{ id: string; name: string }[]>([])
  const [accountStatusOptions, setAccountStatusOptions] = useState<{ id: string; label: string }[]>([])
  const [systemConfigTexts, setSystemConfigTexts] = useState<Record<string, string>>({})
  const [systemConfigColors, setSystemConfigColors] = useState<Record<string, string>>({})
  /** Passed to AdminUserAccessSettings to avoid a second GET /api/admin/system-config */
  const [systemConfigUserSettings, setSystemConfigUserSettings] = useState<UserSettings | null>(null)
  const [systemConfigSaving, setSystemConfigSaving] = useState(false)
  const [systemConfigLoading, setSystemConfigLoading] = useState(false)
  const [systemConfigSaved, setSystemConfigSaved] = useState(false)
  const [editUserPayments, setEditUserPayments] = useState<{ id: string; amountGross: number; currency: string; itemName: string | null; paymentStatus: string; paidAt: string | null; createdAt: string }[]>([])

  const loadUsers = async () => {
    if (!user?.id) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/users?userId=${user.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load users")
      setUsers(data.users || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users")
    } finally {
      setLoading(false)
    }
  }

  const loadConfig = async () => {
    if (!user?.id) return
    try {
      const uid = encodeURIComponent(user.id)
      const [configRes, tiersRes, stRes] = await Promise.all([
        fetch(`/api/admin/site-config?userId=${uid}`),
        fetch(`/api/admin/tier-limits?userId=${uid}`),
        fetch("/api/admin/user-account-statuses", { credentials: "same-origin" }),
      ])
      if (configRes.ok) {
        const configData = await configRes.json()
        if (configData.config?.branding) {
          const b = configData.config.branding
          setBranding({
            appName: b.appName ?? "GreenThumb",
            tagline: b.tagline ?? "Garden Portal",
            appIconKey: normalizeBrandingIconKey(b.appIconKey),
          })
        }
      }
      if (tiersRes.ok) {
        const tiersData = await tiersRes.json()
        const list = Array.isArray(tiersData.tiers) ? tiersData.tiers : []
        setTierOptions(list.map((t: { id: string; name: string }) => ({ id: t.id, name: t.name || t.id })))
      }
      if (stRes.ok) {
        const stData = await stRes.json()
        const slist = Array.isArray(stData.statuses) ? stData.statuses : []
        setAccountStatusOptions(slist.map((s: { id: string; label: string }) => ({ id: s.id, label: s.label || s.id })))
      } else {
        setAccountStatusOptions([])
      }
    } catch (_) {}
  }

  const loadAudit = async () => {
    if (!user?.id) return
    setAuditLoading(true)
    try {
      const params = new URLSearchParams({ userId: user.id })
      if (auditFilterUserId) params.set("user_id", auditFilterUserId)
      if (auditFilterEntityType.trim()) params.set("entity_type", auditFilterEntityType.trim())
      if (auditFilterAction.trim()) params.set("action", auditFilterAction.trim())
      if (auditFilterFromDate) params.set("from_date", auditFilterFromDate)
      if (auditFilterToDate) params.set("to_date", auditFilterToDate)
      const res = await fetch(`/api/admin/audit?${params}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load audit")
      setAuditEntries(data.entries ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load audit")
      setAuditEntries([])
    } finally {
      setAuditLoading(false)
    }
  }

  const loadSystemConfig = async () => {
    if (!user?.id) return
    setSystemConfigLoading(true)
    try {
      const res = await fetch(`/api/admin/system-config?userId=${encodeURIComponent(user.id)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load system config")
      if (data.config?.texts) setSystemConfigTexts(data.config.texts)
      if (data.config?.colors) setSystemConfigColors(data.config.colors)
      if (data.config?.userSettings) {
        setSystemConfigUserSettings(data.config.userSettings as UserSettings)
      } else {
        setSystemConfigUserSettings(null)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load system config")
      setSystemConfigUserSettings(null)
    } finally {
      setSystemConfigLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
    loadConfig()
  }, [user?.id])

  useEffect(() => {
    if (activeTab === "system-config" && user?.id) loadSystemConfig()
  }, [activeTab, user?.id])

  useEffect(() => {
    if (activeTab === "audit" && user?.id) loadAudit()
  }, [activeTab, user?.id])

  useEffect(() => {
    if (activeTab !== "audit" || !user?.id) return
    fetch("/api/admin/audit/options", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data) => {
        setAuditEntityTypeOptions(Array.isArray(data.entityTypes) ? data.entityTypes : [])
        setAuditActionOptions(Array.isArray(data.actions) ? data.actions : [])
      })
      .catch(() => {
        setAuditEntityTypeOptions([])
        setAuditActionOptions([])
      })
  }, [activeTab, user?.id])

  const openEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}?userId=${user?.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load user")
      const u = data.user
      setForm({
        email: u.email,
        password: "",
        name: u.name,
        avatar: u.avatar || "/images/avatar-placeholder.jpg",
        gardenName: u.gardenName,
        role: u.role === "admin" ? "admin" : "user",
        plan: typeof u.plan === "string" ? u.plan : "free",
        accountStatusId: typeof u.accountStatusId === "string" && u.accountStatusId ? u.accountStatusId : "enabled",
      })
      setEditUserPayments(Array.isArray(data.payments) ? data.payments : [])
      setEditId(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load user")
    }
  }

  const handleCreate = async () => {
    if (!user?.id) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          email: form.email,
          password: form.password,
          name: form.name,
          avatar: form.avatar,
          gardenName: form.gardenName,
          role: form.role,
          accountStatusId: form.accountStatusId,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create user")
      setCreateOpen(false)
      setForm({ email: "", password: "", name: "", avatar: "/images/avatar-placeholder.jpg", gardenName: "", role: "user", plan: "free", accountStatusId: "enabled" })
      loadUsers()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create user")
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async () => {
    if (!user?.id || !editId) return
    setSaving(true)
    setError(null)
    try {
      const body: Record<string, unknown> = {
        userId: user.id,
        name: form.name,
        avatar: form.avatar,
        gardenName: form.gardenName,
        role: form.role,
        email: form.email,
        plan: form.plan,
        accountStatusId: form.accountStatusId,
      }
      if (form.password) body.password = form.password
      const res = await fetch(`/api/admin/users/${editId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to update user")
      setEditId(null)
      loadUsers()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update user")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!user?.id || !deleteId) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/users/${deleteId}?userId=${user.id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to delete user")
      setDeleteId(null)
      loadUsers()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete user")
    } finally {
      setSaving(false)
    }
  }

  const handleSaveBranding = async () => {
    if (!user?.id) return
    setBrandingSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/site-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          config: {
            branding: {
              appName: branding.appName.trim(),
              tagline: branding.tagline.trim(),
              appIconKey: normalizeBrandingIconKey(branding.appIconKey),
            },
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save branding")
      window.dispatchEvent(new CustomEvent("branding-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save branding")
    } finally {
      setBrandingSaving(false)
    }
  }

  const handleSaveSystemConfig = async () => {
    if (!user?.id) return
    setSystemConfigSaving(true)
    setSystemConfigSaved(false)
    setError(null)
    try {
      const res = await fetch("/api/admin/system-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          texts: systemConfigTexts,
          colors: systemConfigColors,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save system config")
      setSystemConfigSaved(true)
      setTimeout(() => setSystemConfigSaved(false), 3000)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save system config")
    } finally {
      setSystemConfigSaving(false)
    }
  }

  const tabItems = [
    { value: "overview", label: "Overview", icon: LayoutDashboard },
    { value: "users", label: "Users", icon: Users },
    { value: "notifications", label: "Notifications", icon: Bell },
    { value: "audit", label: "Audit", icon: ScrollText },
    { value: "branding", label: "Branding", icon: Palette },
    { value: "system-config", label: "System config", icon: Settings2 },
  ]

  const handleAdminTabChange = (v: string) => {
    setActiveTab(v)
    if (v === "system-config" && user?.id) {
      setSystemConfigLoading(true)
    }
  }

  return (
    <Tabs value={activeTab} onValueChange={handleAdminTabChange} className="min-h-full flex flex-col w-full">
      {/* Header with underline tabs */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 h-14">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">Admin</h1>
              <p className="text-xs text-muted-foreground">Manage users, site data & settings</p>
            </div>
          </div>
        </div>
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <TabsList className="h-12 w-full justify-start rounded-none border-0 border-b-0 bg-transparent p-0 gap-0 overflow-x-auto">
            {tabItems.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="relative rounded-none border-0 border-b-2 border-transparent bg-transparent px-4 py-3 text-sm font-medium text-muted-foreground shadow-none outline-none transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none shrink-0"
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>

      <div className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">{error}</p>
      )}

        <TabsContent value="audit" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">
            View activity per user. Filter by user, entity type, action, or date range.
          </p>
          <div className="rounded-lg border border-border bg-card p-4 space-y-4">
            <h3 className="font-semibold text-foreground">Filters</h3>
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground text-xs">User</Label>
                <Select
                  value={auditFilterUserId || "__all__"}
                  onValueChange={(v) => setAuditFilterUserId(v === "__all__" ? "" : v)}
                >
                  <SelectTrigger className="w-[200px] border-border bg-background text-foreground">
                    <SelectValue placeholder="All users" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All users</SelectItem>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name || u.email} ({u.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground text-xs">Entity type</Label>
                <Popover open={auditEntityTypeOpen} onOpenChange={setAuditEntityTypeOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={auditEntityTypeOpen}
                      className="w-[180px] justify-between border-border bg-background text-foreground font-normal"
                    >
                      <span className="truncate">{auditFilterEntityType || "All types"}</span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[220px] p-0 border-border bg-card" align="start">
                    <Command>
                      <CommandInput placeholder="Search entity type..." className="h-9" />
                      <CommandList>
                        <CommandEmpty>No type found.</CommandEmpty>
                        <CommandGroup>
                          <CommandItem
                            value="All types"
                            onSelect={() => {
                              setAuditFilterEntityType("")
                              setAuditEntityTypeOpen(false)
                            }}
                          >
                            <Check className={cn("mr-2 h-4 w-4", !auditFilterEntityType ? "opacity-100" : "opacity-0")} />
                            All types
                          </CommandItem>
                          {auditEntityTypeOptions.map((opt) => (
                            <CommandItem
                              key={opt}
                              value={opt}
                              onSelect={() => {
                                setAuditFilterEntityType(opt)
                                setAuditEntityTypeOpen(false)
                              }}
                            >
                              <Check className={cn("mr-2 h-4 w-4", auditFilterEntityType === opt ? "opacity-100" : "opacity-0")} />
                              {opt}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground text-xs">Action</Label>
                <Popover open={auditActionOpen} onOpenChange={setAuditActionOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={auditActionOpen}
                      className="w-[180px] justify-between border-border bg-background text-foreground font-normal"
                    >
                      <span className="truncate">{auditFilterAction || "All actions"}</span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[220px] p-0 border-border bg-card" align="start">
                    <Command>
                      <CommandInput placeholder="Search action..." className="h-9" />
                      <CommandList>
                        <CommandEmpty>No action found.</CommandEmpty>
                        <CommandGroup>
                          <CommandItem
                            value="All actions"
                            onSelect={() => {
                              setAuditFilterAction("")
                              setAuditActionOpen(false)
                            }}
                          >
                            <Check className={cn("mr-2 h-4 w-4", !auditFilterAction ? "opacity-100" : "opacity-0")} />
                            All actions
                          </CommandItem>
                          {auditActionOptions.map((opt) => (
                            <CommandItem
                              key={opt}
                              value={opt}
                              onSelect={() => {
                                setAuditFilterAction(opt)
                                setAuditActionOpen(false)
                              }}
                            >
                              <Check className={cn("mr-2 h-4 w-4", auditFilterAction === opt ? "opacity-100" : "opacity-0")} />
                              {opt}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground text-xs">From date</Label>
                <Popover open={auditFromOpen} onOpenChange={setAuditFromOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-[160px] justify-start text-left font-normal border-border bg-background text-foreground">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {auditFilterFromDate ? format(new Date(auditFilterFromDate), "PPP") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                    <Calendar
                      mode="single"
                      selected={auditFilterFromDate ? new Date(auditFilterFromDate) : undefined}
                      onSelect={(d) => { setAuditFilterFromDate(d ? format(d, "yyyy-MM-dd") : ""); setAuditFromOpen(false) }}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground text-xs">To date</Label>
                <Popover open={auditToOpen} onOpenChange={setAuditToOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-[160px] justify-start text-left font-normal border-border bg-background text-foreground">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {auditFilterToDate ? format(new Date(auditFilterToDate), "PPP") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                    <Calendar
                      mode="single"
                      selected={auditFilterToDate ? new Date(auditFilterToDate) : undefined}
                      onSelect={(d) => { setAuditFilterToDate(d ? format(d, "yyyy-MM-dd") : ""); setAuditToOpen(false) }}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <Button onClick={loadAudit} disabled={auditLoading} variant="secondary">
                {auditLoading ? "Loading…" : "Apply"}
              </Button>
            </div>
          </div>
          <div className="rounded-md border border-border overflow-hidden">
            {auditLoading ? (
              <p className="p-4 text-muted-foreground">Loading audit…</p>
            ) : auditEntries.length === 0 ? (
              <p className="p-4 text-muted-foreground">No audit entries match the filters.</p>
            ) : (
              <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Entity type</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Entity ID</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditEntries.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="text-muted-foreground whitespace-nowrap text-sm">
                          {new Date(e.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          {e.user_id === "anonymous"
                            ? "Anonymous"
                            : users.find((u) => u.id === e.user_id)?.name || users.find((u) => u.id === e.user_id)?.email || e.user_id}
                        </TableCell>
                        <TableCell className="font-mono text-sm">{e.entity_type}</TableCell>
                        <TableCell>{e.action}</TableCell>
                        <TableCell className="font-mono text-sm max-w-[120px] truncate" title={e.entity_id ?? ""}>
                          {e.entity_id ?? "—"}
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          <pre className="text-xs text-muted-foreground overflow-hidden text-ellipsis whitespace-pre-wrap break-all">
                            {JSON.stringify(e.details)}
                          </pre>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="branding" className="space-y-6 pt-4">
          <div className="rounded-lg border border-border bg-card p-6 space-y-4 max-w-2xl">
            <h2 className="font-semibold text-foreground">Site branding</h2>
            <p className="text-sm text-muted-foreground">
              Application name, tagline, and icon appear in the sidebar and on the sign-in screen. Includes cycad-style marks alongside standard icons.
            </p>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label className="text-foreground">App name</Label>
                <Input
                  value={branding.appName}
                  onChange={(e) => setBranding((b) => ({ ...b, appName: e.target.value }))}
                  placeholder="e.g. GreenThumb"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-foreground">Tagline</Label>
                <Input
                  value={branding.tagline}
                  onChange={(e) => setBranding((b) => ({ ...b, tagline: e.target.value }))}
                  placeholder="e.g. Garden Portal"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-foreground">App icon</Label>
                <BrandingIconPicker
                  value={branding.appIconKey}
                  onChange={(k) => setBranding((b) => ({ ...b, appIconKey: k }))}
                />
              </div>
              <Button onClick={handleSaveBranding} disabled={brandingSaving}>
                {brandingSaving ? "Saving…" : "Save branding"}
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="overview" className="space-y-4 pt-4">
          <AdminOverviewView />
        </TabsContent>

        <TabsContent value="users" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button variant="secondary" className="gap-2" onClick={() => { setForm({ email: "", password: "", name: "", avatar: "/images/avatar-placeholder.jpg", gardenName: "", role: "user", plan: "free", accountStatusId: "enabled" }); setCreateOpen(true); setError(null); }}>
              <Plus className="h-4 w-4" />
              Add user
            </Button>
          </div>
          {loading ? (
            <p className="text-muted-foreground">Loading users…</p>
          ) : (
            <div className="rounded-md border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Garden</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Account status</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead className="w-[120px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.email}</TableCell>
                      <TableCell>{u.name}</TableCell>
                      <TableCell>{u.gardenName}</TableCell>
                      <TableCell>
                        <span className={u.role === "admin" ? "text-primary font-medium" : ""}>
                          {u.role || "user"}
                        </span>
                      </TableCell>
                      <TableCell>{tierOptions.find((t) => t.id === (u.plan || "free"))?.name ?? (u.plan || "free")}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[160px] truncate" title={u.accountStatusLabel ?? u.accountStatusId}>
                        {u.accountStatusLabel ?? u.accountStatusId ?? "—"}
                      </TableCell>
                      <TableCell>
                        {u.hasPaid ? (
                          <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary shrink-0" title="Paid" aria-label="Paid" />
                        ) : (
                          <span className="inline-block h-2.5 w-2.5 rounded-full bg-destructive shrink-0" title="Not paid" aria-label="Not paid" />
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(u.id)} title="Edit user" aria-label="Edit user">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {u.id !== user?.id && (
                            <Button variant="outline" size="sm" onClick={() => setDeleteId(u.id)} className="text-destructive hover:text-destructive" title="Delete user" aria-label="Delete user">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4 pt-4">
          <AdminNotificationsView />
        </TabsContent>

        <TabsContent value="system-config" className="space-y-6 pt-4">
          <div className="rounded-lg border border-border bg-card p-6 space-y-6">
            <h2 className="font-semibold text-foreground">System config</h2>
            <p className="text-sm text-muted-foreground">
              Page titles and theme colors in <code className="text-xs bg-muted px-1 rounded">system_config</code>. App name, tagline, and icon: <strong className="font-medium text-foreground">Branding</strong> tab.
            </p>
            {systemConfigLoading ? (
              <p className="text-muted-foreground">Loading system config…</p>
            ) : (
              <>
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-foreground">Texts</h3>
                  <div className="grid gap-3 max-w-2xl">
                    {Object.entries(systemConfigTexts).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => (
                      <div key={key} className="grid grid-cols-[140px_1fr] gap-2 items-center">
                        <Label className="text-muted-foreground text-xs font-mono">{key}</Label>
                        <Input
                          value={value}
                          onChange={(e) => setSystemConfigTexts((t) => ({ ...t, [key]: e.target.value }))}
                          placeholder={`Value for ${key}`}
                          className="border-border bg-background text-foreground"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-foreground">Colors</h3>
                  <div className="grid gap-3 max-w-2xl">
                    {Object.entries(systemConfigColors).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => (
                      <div key={key} className="grid grid-cols-[160px_1fr_3rem] gap-2 items-center">
                        <Label className="text-muted-foreground text-xs font-mono">{key}</Label>
                        <Input
                          value={value}
                          onChange={(e) => setSystemConfigColors((c) => ({ ...c, [key]: e.target.value }))}
                          placeholder="e.g. hsl(77, 13%, 58%) or #9CA089"
                          className="border-border bg-background text-foreground font-mono text-sm"
                        />
                        <div
                          className="w-12 h-9 rounded border border-border"
                          style={{ backgroundColor: /^[#hsl()0-9%,.\s-]+$/i.test(value) ? value : "transparent" }}
                          title={value}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      handleSaveSystemConfig()
                    }}
                    disabled={systemConfigSaving}
                  >
                    {systemConfigSaving ? "Saving…" : "Save system config"}
                  </Button>
                  {systemConfigSaved && (
                    <span className="text-sm text-primary">Saved.</span>
                  )}
                </div>
              </>
            )}
          </div>

          <AdminUserAccessSettings
            seedUserSettings={systemConfigUserSettings}
            deferUntilSystemConfig={systemConfigLoading}
          />
        </TabsContent>
      </div>

      {/* Create user dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create user</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Password</Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Garden name</Label>
              <Input
                value={form.gardenName}
                onChange={(e) => setForm((f) => ({ ...f, gardenName: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Avatar URL</Label>
              <Input
                value={form.avatar}
                onChange={(e) => setForm((f) => ({ ...f, avatar: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Role</Label>
              <Select
                value={form.role}
                onValueChange={(v: "user" | "admin") => setForm((f) => ({ ...f, role: v }))}
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Tier (subscription plan)</Label>
              <Select
                value={tierOptions.some((t) => t.id === form.plan) ? form.plan : (tierOptions[0]?.id ?? "free")}
                onValueChange={(v) => setForm((f) => ({ ...f, plan: v }))}
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tierOptions.length ? tierOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  )) : (
                    <>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Only admins can set a user&apos;s tier. Controls limits and menu access.</p>
            </div>
            <div className="grid gap-2">
              <Label>Account status</Label>
              <Select
                value={
                  accountStatusOptions.some((s) => s.id === form.accountStatusId)
                    ? form.accountStatusId
                    : (accountStatusOptions[0]?.id ?? "enabled")
                }
                onValueChange={(v) => setForm((f) => ({ ...f, accountStatusId: v }))}
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accountStatusOptions.length ? (
                    accountStatusOptions.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="enabled">Enabled</SelectItem>
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Admins can always sign in. Other users need a status that allows sign in.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !form.email || !form.password || !form.name || !form.gardenName}>
              {saving ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit user dialog */}
      <Dialog open={!!editId} onOpenChange={(open) => !open && setEditId(null)}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit user</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Password (leave blank to keep current)</Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="••••••••"
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Garden name</Label>
              <Input
                value={form.gardenName}
                onChange={(e) => setForm((f) => ({ ...f, gardenName: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Avatar URL</Label>
              <Input
                value={form.avatar}
                onChange={(e) => setForm((f) => ({ ...f, avatar: e.target.value }))}
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label>Role</Label>
              <Select
                value={form.role}
                onValueChange={(v: "user" | "admin") => setForm((f) => ({ ...f, role: v }))}
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Tier (subscription plan)</Label>
              <Select
                value={tierOptions.some((t) => t.id === form.plan) ? form.plan : (tierOptions[0]?.id ?? "free")}
                onValueChange={(v) => setForm((f) => ({ ...f, plan: v }))}
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tierOptions.length ? tierOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  )) : (
                    <>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Only admins can set a user&apos;s tier.</p>
            </div>
            <div className="grid gap-2">
              <Label>Account status</Label>
              <Select
                value={
                  accountStatusOptions.some((s) => s.id === form.accountStatusId)
                    ? form.accountStatusId
                    : (accountStatusOptions[0]?.id ?? "enabled")
                }
                onValueChange={(v) => setForm((f) => ({ ...f, accountStatusId: v }))}
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accountStatusOptions.length ? (
                    accountStatusOptions.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="enabled">Enabled</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            {editUserPayments.length > 0 && (
              <div className="grid gap-2 border-t border-border pt-4">
                <Label className="text-foreground">Payment history</Label>
                <div className="rounded-md border border-border overflow-hidden text-sm">
                  <table className="w-full">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left py-1.5 px-2 font-medium">Date</th>
                        <th className="text-left py-1.5 px-2 font-medium">Item</th>
                        <th className="text-left py-1.5 px-2 font-medium">Amount</th>
                        <th className="text-left py-1.5 px-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {editUserPayments.map((p) => (
                        <tr key={p.id} className="border-t border-border">
                          <td className="py-1.5 px-2 text-muted-foreground">{p.paidAt ? new Date(p.paidAt).toLocaleDateString() : new Date(p.createdAt).toLocaleDateString()}</td>
                          <td className="py-1.5 px-2">{p.itemName ?? "—"}</td>
                          <td className="py-1.5 px-2">{p.currency} {p.amountGross.toFixed(2)}</td>
                          <td className="py-1.5 px-2">{p.paymentStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditId(null)} disabled={saving}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={saving || !form.email || !form.name || !form.gardenName}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the user and their preferences/profile data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={saving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {saving ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Tabs>
  )
}

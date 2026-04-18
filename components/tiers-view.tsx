"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { Badge } from "@/components/ui/badge"
import { Layers, Loader2, Plus, Pencil, Trash2 } from "lucide-react"

/** Light grey bubble tag style matching dashboard plant status badges (single neutral color). */
const MENU_ITEM_BADGE_CLASS = "border border-border bg-muted/60 text-muted-foreground font-medium"

export interface TierDef {
  id: string
  name: string
  maxPlants: number
  maxImagesPerPlant: number
  menuItems: string[]
  amount?: number
  currency?: string
  frequency?: "monthly" | "yearly" | ""
}

/** All user-facing sidebar menu items that can be shown/hidden per tier. Config-driven; saved in DB; changes audited. */
const MENU_OPTIONS: { id: string; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "garden", label: "Garden View" },
  { id: "plants", label: "Plants" },
  { id: "tasks", label: "Tasks & Reminders" },
  { id: "reporting", label: "Reporting" },
  { id: "marketplace", label: "Marketplace" },
  { id: "friends", label: "Friends" },
  { id: "soil-mixtures", label: "Soil mixtures" },
  { id: "supplies", label: "Supplies" },
  { id: "seed-bank", label: "Seed bank" },
  { id: "pollen-bank", label: "Pollen bank" },
  { id: "beds", label: "Garden beds" },
  { id: "bulk", label: "Bulk Operations" },
]

const FALLBACK_TIERS: TierDef[] = [
  { id: "free", name: "Free", maxPlants: 5, maxImagesPerPlant: 1, menuItems: ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds"], amount: 0, currency: "ZAR", frequency: "" },
  { id: "monthly", name: "Monthly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds", "bulk"], amount: 99, currency: "ZAR", frequency: "monthly" },
  { id: "yearly", name: "Yearly", maxPlants: -1, maxImagesPerPlant: -1, menuItems: ["dashboard", "garden", "plants", "tasks", "reporting", "marketplace", "friends", "soil-mixtures", "supplies", "seed-bank", "pollen-bank", "beds", "bulk"], amount: 999, currency: "ZAR", frequency: "yearly" },
]

function formatTierPrice(t: TierDef): string {
  const amt = t.amount ?? 0
  const cur = t.currency ?? "ZAR"
  const freq = t.frequency ?? ""
  if (amt <= 0 || !freq) return "Free"
  const sym = cur === "ZAR" ? "R" : cur
  const label = freq === "monthly" ? "/month" : freq === "yearly" ? "/year" : ""
  return `${sym}${amt} ${label}`.trim()
}

/** Returns validation errors for the tier form. Empty array if valid. */
function validateTierForm(
  form: TierDef,
  existingTiers: TierDef[],
  options?: { editingExistingId?: string }
): string[] {
  const errors: string[] = []
  const normalizedId = (form.id?.trim() ?? "").toLowerCase().replace(/\s+/g, "-") || "new-tier"
  const name = (form.name?.trim() ?? "").trim()

  if (!form.id?.trim()) errors.push("ID is required.")
  else if (!/^[a-z0-9-_]+$/.test(normalizedId)) errors.push("ID can only contain letters, numbers, hyphens and underscores.")

  if (!name) errors.push("Name is required.")
  if (name.length > 120) errors.push("Name must be 120 characters or less.")

  if (typeof form.maxPlants !== "number" || form.maxPlants < -1) errors.push("Max plants must be -1 (unlimited) or 0 or more.")
  if (typeof form.maxImagesPerPlant !== "number" || form.maxImagesPerPlant < -1) errors.push("Max images per plant must be -1 (unlimited) or 0 or more.")

  const amount = form.amount ?? 0
  if (typeof amount !== "number" || amount < 0) errors.push("Price amount must be 0 or more.")
  const freq = form.frequency ?? ""
  if (freq && freq !== "monthly" && freq !== "yearly") errors.push("Billing frequency must be Free, Monthly, or Yearly.")
  if ((freq === "monthly" || freq === "yearly") && amount <= 0) errors.push("Paid tiers (Monthly/Yearly) must have a price amount greater than 0.")

  const isEdit = options?.editingExistingId != null
  if (form.id?.trim()) {
    const idConflict = existingTiers.some((t) => t.id === normalizedId && (isEdit ? t.id !== options!.editingExistingId : true))
    if (idConflict) errors.push("A tier with this ID already exists.")
  }

  return errors
}

export function TiersView() {
  const { user } = useAuth()
  const [tiers, setTiers] = useState<TierDef[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [editTier, setEditTier] = useState<TierDef | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState<TierDef>({ id: "", name: "", maxPlants: -1, maxImagesPerPlant: -1, menuItems: [], amount: 0, currency: "ZAR", frequency: "" })

  const loadTiers = () => {
    if (!user?.id) return
    setLoading(true)
    fetch("/api/admin/tier-limits", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data.tiers) && data.tiers.length > 0 ? data.tiers : FALLBACK_TIERS
        setTiers(list)
      })
      .catch(() => setTiers(FALLBACK_TIERS))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadTiers()
  }, [user?.id])

  const saveTiersToServer = async (tiersToSave: TierDef[]) => {
    if (!user?.id || tiersToSave.length === 0) return
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch("/api/admin/tier-limits", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ tiers: tiersToSave }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.details || data.error || "Failed to save")
      setTiers(Array.isArray(data.tiers) ? data.tiers : tiersToSave)
      setMessage({ type: "success", text: "Tiers saved." })
      setEditTier(null)
      setCreateOpen(false)
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Failed to save" })
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAll = async () => {
    await saveTiersToServer(tiers)
  }

  const startEdit = (t: TierDef) => {
    setEditTier(t)
    setForm({ ...t })
  }

  const saveEdit = async () => {
    const validationErrors = validateTierForm(form, tiers, { editingExistingId: editTier?.id ?? undefined })
    if (validationErrors.length > 0) {
      setMessage({ type: "error", text: validationErrors.join(" ") })
      return
    }
    const normalizedId = (form.id?.trim() ?? "").toLowerCase().replace(/\s+/g, "-") || "new-tier"
    const name = (form.name?.trim() ?? "").trim() || normalizedId
    const trimmed: TierDef = {
      ...form,
      id: normalizedId,
      name,
      maxPlants: typeof form.maxPlants === "number" && form.maxPlants >= -1 ? form.maxPlants : -1,
      maxImagesPerPlant: typeof form.maxImagesPerPlant === "number" && form.maxImagesPerPlant >= -1 ? form.maxImagesPerPlant : -1,
      menuItems: Array.isArray(form.menuItems) ? form.menuItems.filter((x) => typeof x === "string") : [],
      amount: typeof form.amount === "number" && form.amount >= 0 ? form.amount : 0,
      currency: typeof form.currency === "string" && form.currency.trim() ? form.currency.trim() : "ZAR",
      frequency: form.frequency === "monthly" || form.frequency === "yearly" ? form.frequency : "",
    }
    const next = tiers.map((t) => (t.id === editTier?.id ? trimmed : t))
    setEditTier(null)
    await saveTiersToServer(next)
  }

  const startCreate = () => {
    setMessage(null)
    setForm({ id: "new-tier", name: "New Tier", maxPlants: -1, maxImagesPerPlant: -1, menuItems: [], amount: 0, currency: "ZAR", frequency: "" })
    setCreateOpen(true)
  }

  const saveCreate = async () => {
    const validationErrors = validateTierForm(form, tiers)
    if (validationErrors.length > 0) {
      setMessage({ type: "error", text: validationErrors.join(" ") })
      return
    }
    const id = (form.id?.trim() ?? "").toLowerCase().replace(/\s+/g, "-") || "new-tier"
    const name = (form.name?.trim() ?? "").trim() || id
    const amount = Number(form.amount)
    const validAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0
    const freq = form.frequency === "monthly" || form.frequency === "yearly" ? form.frequency : ""
    const newTier: TierDef = {
      id,
      name,
      maxPlants: typeof form.maxPlants === "number" && form.maxPlants >= -1 ? form.maxPlants : -1,
      maxImagesPerPlant: typeof form.maxImagesPerPlant === "number" && form.maxImagesPerPlant >= -1 ? form.maxImagesPerPlant : -1,
      menuItems: Array.isArray(form.menuItems) ? form.menuItems.filter((x) => typeof x === "string") : [],
      amount: validAmount,
      currency: typeof form.currency === "string" && form.currency.trim() ? form.currency.trim() : "ZAR",
      frequency: freq,
    }
    const nextTiers = [...tiers, newTier]
    setMessage(null)
    await saveTiersToServer(nextTiers)
  }

  const removeTier = (id: string) => {
    if (tiers.length <= 1) {
      setMessage({ type: "error", text: "Keep at least one tier." })
      return
    }
    setTiers((prev) => prev.filter((t) => t.id !== id))
    setDeleteId(null)
  }

  const toggleMenuItem = (viewId: string) => {
    setForm((prev) => {
      const current = Array.isArray(prev.menuItems) ? prev.menuItems : []
      const next = current.includes(viewId)
        ? current.filter((x) => x !== viewId)
        : [...current, viewId]
      return { ...prev, menuItems: next }
    })
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tiers</h1>
            <p className="text-sm text-muted-foreground">
              Add or edit tiers. Set limits and which sidebar menu items are visible when users in each tier log in. Config is saved to the database and all changes are audited. Assign tiers to users in Admin → Users.
            </p>
          </div>
        </div>
        <Button type="button" variant="secondary" className="gap-2" onClick={startCreate}>
          <Plus className="h-4 w-4" />
          Add tier
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Tier limits & menu access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <p className={message.type === "success" ? "text-sm font-medium text-primary" : "text-sm text-destructive"}>
              {message.text}
            </p>
          )}
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Max plants</TableHead>
                  <TableHead>Max images/plant</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Menu items</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tiers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell>{t.maxPlants < 0 ? "Unlimited" : t.maxPlants}</TableCell>
                    <TableCell>{t.maxImagesPerPlant < 0 ? "Unlimited" : t.maxImagesPerPlant}</TableCell>
                    <TableCell>{formatTierPrice(t)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {t.menuItems?.length
                          ? t.menuItems.map((id) => {
                              const opt = MENU_OPTIONS.find((o) => o.id === id)
                              return (
                                <Badge
                                  key={id}
                                  variant="outline"
                                  className={MENU_ITEM_BADGE_CLASS}
                                >
                                  {opt?.label ?? id}
                                </Badge>
                              )
                            })
                          : "—"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => startEdit(t)} title="Edit tier" aria-label="Edit tier">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteId(t.id)}
                          disabled={tiers.length <= 1}
                          title="Remove tier"
                          aria-label="Remove tier"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Button onClick={handleSaveAll} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save all tiers
          </Button>
        </CardContent>
      </Card>

      {/* Edit tier dialog */}
      <Dialog open={!!editTier} onOpenChange={(open) => !open && setEditTier(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit tier</DialogTitle>
          </DialogHeader>
          {message?.type === "error" && (
            <p className="text-sm text-destructive" role="alert">{message.text}</p>
          )}
          <div className="space-y-4 py-4">
            <div>
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <Label>ID (used when assigning to users)</Label>
              <Input value={form.id} onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Max plants (-1 = unlimited)</Label>
                <Input
                  type="number"
                  min={-1}
                  value={form.maxPlants}
                  onChange={(e) => setForm((f) => ({ ...f, maxPlants: parseInt(e.target.value, 10) || -1 }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Max images per plant (-1 = unlimited)</Label>
                <Input
                  type="number"
                  min={-1}
                  value={form.maxImagesPerPlant}
                  onChange={(e) => setForm((f) => ({ ...f, maxImagesPerPlant: parseInt(e.target.value, 10) || -1 }))}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Price amount (0 = free)</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.amount ?? 0}
                  onChange={(e) => setForm((f) => ({ ...f, amount: Math.max(0, parseFloat(e.target.value) || 0) }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Currency</Label>
                <Input
                  value={form.currency ?? "ZAR"}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value.trim() || "ZAR" }))}
                  className="mt-1"
                  placeholder="ZAR"
                />
              </div>
            </div>
            <div>
              <Label>Billing frequency</Label>
              <Select
                value={form.frequency === "" || form.frequency === undefined ? "none" : form.frequency}
                onValueChange={(v) => setForm((f) => ({ ...f, frequency: v === "none" ? "" : (v as "monthly" | "yearly") }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Free (no billing)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Free (no billing)</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Menu items visible when users in this tier log in</Label>
              <p className="text-xs text-muted-foreground mt-1">Click a tag to toggle it on or off for this tier.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MENU_OPTIONS.map((opt) => {
                  const selected = form.menuItems.includes(opt.id)
                  return (
                    <Badge
                      key={opt.id}
                      variant="outline"
                      role="button"
                      tabIndex={0}
                      className={`cursor-pointer select-none border font-medium ${selected ? "border-primary/50 bg-primary/15 text-primary" : "border-border bg-muted/50 text-muted-foreground/80"}`}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleMenuItem(opt.id) }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleMenuItem(opt.id) } }}
                    >
                      {opt.label}
                    </Badge>
                  )
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTier(null)} disabled={saving}>Cancel</Button>
            <Button onClick={() => saveEdit()} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "Saving…" : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create tier dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add tier</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <Label>ID (e.g. pro, nursery)</Label>
              <Input value={form.id} onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))} className="mt-1" placeholder="pro" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Max plants (-1 = unlimited)</Label>
                <Input
                  type="number"
                  min={-1}
                  value={form.maxPlants}
                  onChange={(e) => setForm((f) => ({ ...f, maxPlants: parseInt(e.target.value, 10) || -1 }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Max images per plant (-1 = unlimited)</Label>
                <Input
                  type="number"
                  min={-1}
                  value={form.maxImagesPerPlant}
                  onChange={(e) => setForm((f) => ({ ...f, maxImagesPerPlant: parseInt(e.target.value, 10) || -1 }))}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Price amount (0 = free)</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.amount ?? 0}
                  onChange={(e) => setForm((f) => ({ ...f, amount: Math.max(0, parseFloat(e.target.value) || 0) }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Currency</Label>
                <Input
                  value={form.currency ?? "ZAR"}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value.trim() || "ZAR" }))}
                  className="mt-1"
                  placeholder="ZAR"
                />
              </div>
            </div>
            <div>
              <Label>Billing frequency</Label>
              <Select
                value={form.frequency === "" || form.frequency === undefined ? "none" : form.frequency}
                onValueChange={(v) => setForm((f) => ({ ...f, frequency: v === "none" ? "" : (v as "monthly" | "yearly") }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Free (no billing)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Free (no billing)</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Menu items visible when users in this tier log in</Label>
              <p className="text-xs text-muted-foreground mt-1">Click a tag to toggle it on or off for this tier.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MENU_OPTIONS.map((opt) => {
                  const selected = form.menuItems.includes(opt.id)
                  return (
                    <Badge
                      key={opt.id}
                      variant="outline"
                      role="button"
                      tabIndex={0}
                      className={`cursor-pointer select-none border font-medium ${selected ? "border-primary/50 bg-primary/15 text-primary" : "border-border bg-muted/50 text-muted-foreground/80"}`}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleMenuItem(opt.id) }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleMenuItem(opt.id) } }}
                    >
                      {opt.label}
                    </Badge>
                  )
                })}
              </div>
            </div>
            </div>
            {message?.type === "error" && (
              <p className="text-sm text-destructive" role="alert">{message.text}</p>
            )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={saveCreate} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "Saving…" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove tier?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Users on this tier will need to be moved to another tier first. Remove tier &quot;{deleteId}&quot;?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteId && removeTier(deleteId)}>Remove</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

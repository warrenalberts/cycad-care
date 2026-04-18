"use client"

import { useState, useEffect, useMemo } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Loader2, Plus, Pencil, Trash2, FlaskConical } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns"

type SupplyType = "fertilizer" | "fungicide" | "other"

interface GardenSupply {
  id: string
  userId: string
  name: string
  type: SupplyType
  description: string
  quantity: string
  unit: string
  createdAt: string
}

const TYPE_LABELS: Record<SupplyType, string> = {
  fertilizer: "Fertilizer",
  fungicide: "Fungicide",
  other: "Other",
}

export default function SuppliesPage() {
  const { user } = useAuth()
  const [supplies, setSupplies] = useState<GardenSupply[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState("")
  const [formType, setFormType] = useState<SupplyType>("other")
  const [formDescription, setFormDescription] = useState("")
  const [formQuantity, setFormQuantity] = useState("")
  const [formUnit, setFormUnit] = useState("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<SupplyType | "">("")

  const filteredSupplies = useMemo(() => {
    if (!typeFilter) return supplies
    return supplies.filter((s) => s.type === typeFilter)
  }, [supplies, typeFilter])

  useEffect(() => {
    if (!user?.id) return
    fetch("/api/supplies", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data) => setSupplies(data.supplies ?? []))
      .catch(() => setSupplies([]))
      .finally(() => setLoading(false))
  }, [user?.id])

  const openCreate = () => {
    setEditingId(null)
    setFormName("")
    setFormType("other")
    setFormDescription("")
    setFormQuantity("")
    setFormUnit("")
    setDialogOpen(true)
  }

  const openEdit = (s: GardenSupply) => {
    setEditingId(s.id)
    setFormName(s.name)
    setFormType(s.type)
    setFormDescription(s.description ?? "")
    setFormQuantity(s.quantity ?? "")
    setFormUnit(s.unit ?? "")
    setDialogOpen(true)
  }

  const saveSupply = async () => {
    const name = formName.trim()
    if (!name) return
    setSaving(true)
    try {
      if (editingId) {
        const res = await fetch(`/api/supplies/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            name,
            type: formType,
            description: formDescription.trim(),
            quantity: formQuantity.trim(),
            unit: formUnit.trim(),
          }),
        })
        if (!res.ok) throw new Error("Update failed")
        const data = await res.json()
        setSupplies((prev) => prev.map((s) => (s.id === editingId ? data.supply : s)))
      } else {
        const res = await fetch("/api/supplies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            name,
            type: formType,
            description: formDescription.trim(),
            quantity: formQuantity.trim(),
            unit: formUnit.trim(),
          }),
        })
        if (!res.ok) throw new Error("Create failed")
        const data = await res.json()
        setSupplies((prev) => [data.supply, ...prev])
      }
      setDialogOpen(false)
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  const deleteSupply = async (id: string) => {
    if (!confirm("Remove this item from your inventory?")) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/supplies/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
      })
      if (!res.ok) throw new Error("Delete failed")
      setSupplies((prev) => prev.filter((s) => s.id !== id))
    } catch (e) {
      console.error(e)
    } finally {
      setDeletingId(null)
    }
  }

  const quantityDisplay = (s: GardenSupply) => {
    if (!s.quantity?.trim()) return "—"
    return s.unit?.trim() ? `${s.quantity} ${s.unit}` : s.quantity
  }

  if (loading) {
    return (
      <div className="flex-1 overflow-auto flex items-center justify-center p-6">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <>
    <div className="flex-1 overflow-auto">
      <div className="p-6 space-y-10 w-full">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Supplies</h1>
            <p className="mt-1 text-muted-foreground">
              Track fertilizers, fungicides and other plant care inventory.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            Add item
          </Button>
        </div>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Inventory (
              <span className="tabular-nums font-normal text-muted-foreground">
                {supplies.length === 0
                  ? "0 items"
                  : filteredSupplies.length === supplies.length
                    ? `${supplies.length} item${supplies.length !== 1 ? "s" : ""}`
                    : `${filteredSupplies.length} / ${supplies.length} items`}
              </span>
              )
            </CardTitle>
          </CardHeader>
          <CardContent>
            {supplies.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center">
                No supplies yet. Add fertilizers, fungicides, or other plant care products to track your inventory.
              </p>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden">
                <Table className="text-sm">
                  <TableHeader>
                    <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                      <TableHead className="p-3 font-medium text-foreground">Name</TableHead>
                      <TableHead className="p-3 font-medium text-foreground w-36">
                        <Select
                          value={typeFilter || "__all__"}
                          onValueChange={(v) => setTypeFilter(v === "__all__" ? "" : (v as SupplyType))}
                        >
                          <SelectTrigger className="h-8 border-0 bg-transparent shadow-none font-medium text-muted-foreground hover:bg-muted/50 w-full justify-between px-0">
                            <SelectValue placeholder="Type" />
                          </SelectTrigger>
                          <SelectContent align="start">
                            <SelectItem value="__all__">All types</SelectItem>
                            <SelectItem value="fertilizer">Fertilizer</SelectItem>
                            <SelectItem value="fungicide">Fungicide</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableHead>
                      <TableHead className="p-3 font-medium text-foreground">Description</TableHead>
                      <TableHead className="p-3 font-medium text-foreground">Quantity</TableHead>
                      <TableHead className="p-3 font-medium text-foreground">Unit</TableHead>
                      <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Created</TableHead>
                      <TableHead className="w-24 p-3 font-medium text-foreground">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSupplies.length === 0 ? (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                          No items match the filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                filteredSupplies.map((s) => (
                  <TableRow key={s.id} className="hover:bg-muted/30">
                    <TableCell className="p-3 font-medium">{s.name}</TableCell>
                    <TableCell className="p-3 text-muted-foreground">{TYPE_LABELS[s.type]}</TableCell>
                    <TableCell className="p-3 text-muted-foreground" title={s.description || undefined}>
                      {s.description || "—"}
                    </TableCell>
                    <TableCell className="p-3 text-muted-foreground">{s.quantity || "—"}</TableCell>
                    <TableCell className="p-3 text-muted-foreground">{s.unit || "—"}</TableCell>
                    <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                      {s.createdAt ? format(new Date(s.createdAt), "MMM d, yyyy") : "—"}
                    </TableCell>
                    <TableCell className="p-3">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(s)}
                          aria-label="Edit"
                          title={`Edit “${s.name}”`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteSupply(s.id)}
                          disabled={deletingId === s.id}
                          aria-label="Delete"
                          title={`Remove “${s.name}” from inventory`}
                        >
                          {deletingId === s.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
                )}
              </TableBody>
            </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>

    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit item" : "Add supply"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="supply-name">Name</Label>
              <Input
                id="supply-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Miracle-Gro, Copper fungicide"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={formType} onValueChange={(v) => setFormType(v as SupplyType)}>
                <SelectTrigger className="border-border bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fertilizer">Fertilizer</SelectItem>
                  <SelectItem value="fungicide">Fungicide</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="supply-desc">Description (optional)</Label>
              <textarea
                id="supply-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                placeholder="Notes, application, etc."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="supply-qty">Quantity (optional)</Label>
                <Input
                  id="supply-qty"
                  value={formQuantity}
                  onChange={(e) => setFormQuantity(e.target.value)}
                  placeholder="e.g. 2"
                  className="border-border bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supply-unit">Unit (optional)</Label>
                <Input
                  id="supply-unit"
                  value={formUnit}
                  onChange={(e) => setFormUnit(e.target.value)}
                  placeholder="e.g. bottles, L, kg"
                  className="border-border bg-background"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveSupply} disabled={saving || !formName.trim()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingId ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

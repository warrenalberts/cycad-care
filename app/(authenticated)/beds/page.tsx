"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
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
import { Loader2, Plus, Pencil, Trash2, LayoutGrid } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns"
import type { SunExposure } from "@/lib/db-beds"

interface GardenBed {
  id: string
  userId: string
  gardenId: string
  name: string
  soilMixtureId: string | null
  sunExposure: SunExposure
  createdAt: string
}

interface SoilMixture {
  id: string
  name: string
}

const SUN_OPTIONS: { value: SunExposure; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "full_sun", label: "Full sun" },
  { value: "morning_sun", label: "Morning sun" },
  { value: "afternoon_sun", label: "Afternoon sun" },
  { value: "partial_shade", label: "Partial shade" },
  { value: "shade", label: "Shade" },
]

function sunLabel(value: SunExposure): string {
  return (SUN_OPTIONS.find((o) => o.value === value)?.label ?? value) || "—"
}

export default function BedsPage() {
  const { user } = useAuth()
  const { selectedGardenId, gardens } = useGarden()
  const [beds, setBeds] = useState<GardenBed[]>([])
  const [mixtures, setMixtures] = useState<SoilMixture[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState("")
  const [formSoilMixtureId, setFormSoilMixtureId] = useState<string | null>(null)
  const [formSunExposure, setFormSunExposure] = useState<SunExposure>("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const selectedGarden = selectedGardenId && selectedGardenId !== "all"
    ? gardens.find((g) => g.id === selectedGardenId)
    : null

  useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return
    }
    fetch("/api/soil-mixtures", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((mixData) => {
        const list = mixData.mixtures ?? []
        setMixtures(list.map((m: { id: string; name: string }) => ({ id: m.id, name: m.name })))
      })
      .catch(() => setMixtures([]))
  }, [user?.id])

  useEffect(() => {
    if (!user?.id || !selectedGardenId) {
      setBeds([])
      setLoading(false)
      return
    }
    setLoading(true)
    const q = selectedGardenId === "all" ? "/api/beds?gardenId=all" : `/api/beds?gardenId=${encodeURIComponent(selectedGardenId)}`
    fetch(q, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => setBeds(data.beds ?? []))
      .catch(() => setBeds([]))
      .finally(() => setLoading(false))
  }, [user?.id, selectedGardenId])

  const openCreate = () => {
    setEditingId(null)
    setFormName("")
    setFormSoilMixtureId(null)
    setFormSunExposure("")
    setDialogOpen(true)
  }

  const openEdit = (b: GardenBed) => {
    setEditingId(b.id)
    setFormName(b.name)
    setFormSoilMixtureId(b.soilMixtureId || null)
    setFormSunExposure(b.sunExposure || "")
    setDialogOpen(true)
  }

  const saveBed = async () => {
    const name = formName.trim()
    if (!name) return
    setSaving(true)
    try {
      if (editingId) {
        const res = await fetch(`/api/beds/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            name,
            soilMixtureId: formSoilMixtureId || null,
            sunExposure: formSunExposure || "",
          }),
        })
        if (!res.ok) throw new Error("Update failed")
        const data = await res.json()
        setBeds((prev) => prev.map((b) => (b.id === editingId ? data.bed : b)))
      } else {
        if (!selectedGardenId || selectedGardenId === "all") return
        const res = await fetch("/api/beds", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            gardenId: selectedGardenId,
            name,
            soilMixtureId: formSoilMixtureId || null,
            sunExposure: formSunExposure || "",
          }),
        })
        if (!res.ok) throw new Error("Create failed")
        const data = await res.json()
        setBeds((prev) => [data.bed, ...prev])
      }
      setDialogOpen(false)
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  const deleteBed = async (id: string) => {
    if (!confirm("Remove this bed?")) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/beds/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
      })
      if (!res.ok) throw new Error("Delete failed")
      setBeds((prev) => prev.filter((b) => b.id !== id))
    } catch (e) {
      console.error(e)
    } finally {
      setDeletingId(null)
    }
  }

  const getSoilMixName = (id: string | null) => {
    if (!id) return "—"
    return mixtures.find((m) => m.id === id)?.name ?? id
  }

  const getGardenName = (gardenId: string) => {
    if (!gardenId) return "—"
    return gardens.find((g) => g.id === gardenId)?.name ?? gardenId
  }

  const showAllGardens = selectedGardenId === "all"
  const canAddBed = selectedGardenId && selectedGardenId !== "all"

  if (loading) {
    return (
      <div className="flex-1 overflow-auto flex items-center justify-center p-6">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!selectedGardenId) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Garden beds</h1>
          <p className="mt-2 text-muted-foreground">
            Select a garden from the dropdown at the top to view and manage beds.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="flex-1 overflow-auto">
        <div className="p-6 space-y-10 w-full">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Garden beds</h1>
              <p className="mt-1 text-muted-foreground">
                {showAllGardens
                  ? "Beds across all gardens. Select a garden to add a new bed."
                  : selectedGarden
                    ? `Beds for ${selectedGarden.name}. Define soil mix and sun exposure per bed.`
                    : "Define beds in your garden and link soil mixes and sun exposure."}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={openCreate}
              className="gap-2"
              disabled={!canAddBed}
              title={!canAddBed ? "Select a specific garden to add a bed" : undefined}
            >
              <Plus className="h-4 w-4" />
              Add bed
            </Button>
          </div>

          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Bed list (
                <span className="tabular-nums font-normal text-muted-foreground">
                  {beds.length} bed{beds.length !== 1 ? "s" : ""}
                </span>
                )
              </CardTitle>
            </CardHeader>
            <CardContent>
              {beds.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center">
                  No beds yet. Add beds to organise your garden (e.g. Raised Bed A, Greenhouse Bench 1).
                </p>
              ) : (
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table className="text-sm">
                    <TableHeader>
                      <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                        <TableHead className="p-3 font-medium text-foreground">Name</TableHead>
                        {showAllGardens && (
                          <TableHead className="p-3 font-medium text-foreground">Garden</TableHead>
                        )}
                        <TableHead className="p-3 font-medium text-foreground">Soil mix</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Sun exposure</TableHead>
                        <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Created</TableHead>
                        <TableHead className="w-24 p-3 font-medium text-foreground">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {beds.map((b) => (
                        <TableRow key={b.id} className="hover:bg-muted/30">
                          <TableCell className="p-3 font-medium">{b.name}</TableCell>
                          {showAllGardens && (
                            <TableCell className="p-3 text-muted-foreground">{getGardenName(b.gardenId)}</TableCell>
                          )}
                          <TableCell className="p-3 text-muted-foreground">{getSoilMixName(b.soilMixtureId)}</TableCell>
                          <TableCell className="p-3 text-muted-foreground">{sunLabel(b.sunExposure)}</TableCell>
                          <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                            {b.createdAt ? format(new Date(b.createdAt), "MMM d, yyyy") : "—"}
                          </TableCell>
                          <TableCell className="p-3">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEdit(b)}
                                aria-label="Edit"
                                title={`Edit ${b.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => deleteBed(b.id)}
                                disabled={deletingId === b.id}
                                aria-label="Delete"
                                title={deletingId === b.id ? "Deleting..." : `Delete ${b.name}`}
                              >
                                {deletingId === b.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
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
            <DialogTitle>{editingId ? "Edit bed" : "Add bed"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="bed-name">Name</Label>
              <Input
                id="bed-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Raised Bed A, Greenhouse Bench 1"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Soil mix</Label>
              <Select
                value={formSoilMixtureId ?? "__none__"}
                onValueChange={(v) => setFormSoilMixtureId(v === "__none__" ? null : v)}
              >
                <SelectTrigger className="border-border bg-background">
                  <SelectValue placeholder="Select a soil mix (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {mixtures.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Choose from your Soil mixtures. Add mixes there first if the list is empty.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Sun exposure</Label>
              <Select
                value={formSunExposure || "__none__"}
                onValueChange={(v) => setFormSunExposure((v === "__none__" ? "" : v) as SunExposure)}
              >
                <SelectTrigger className="border-border bg-background">
                  <SelectValue placeholder="Select sun exposure" />
                </SelectTrigger>
                <SelectContent>
                  {SUN_OPTIONS.map((o) => (
                    <SelectItem key={o.value || "__none__"} value={o.value || "__none__"}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveBed} disabled={saving || !formName.trim()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingId ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

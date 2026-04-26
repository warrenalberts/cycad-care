"use client"

import { useState, useEffect } from "react"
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
import { Loader2, Plus, Pencil, Trash2, Wind, Calendar as CalendarIcon } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns"

interface PollenBankEntry {
  id: string
  userId: string
  name: string
  sourcePlantId: string | null
  collectedAt: string | null
  storageNotes: string
  notes: string
  createdAt: string
  accession: string | null
}

interface PlantOption {
  id: string
  name: string
}

/** DATE as YYYY-MM-DD or full ISO from API — avoid `${iso}T12:00:00` which breaks. */
function parseCalendarDate(raw: string | null | undefined): Date | null {
  if (!raw?.trim()) return null
  const s = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T12:00:00`)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatCalendarDisplay(raw: string | null | undefined): string {
  const d = parseCalendarDate(raw)
  if (!d) return "—"
  try {
    return format(d, "MMM d, yyyy")
  } catch {
    return "—"
  }
}

function formatTimestampDisplay(raw: string | null | undefined): string {
  if (!raw?.trim()) return "—"
  const d = new Date(raw.trim())
  if (Number.isNaN(d.getTime())) return "—"
  try {
    return format(d, "MMM d, yyyy")
  } catch {
    return "—"
  }
}

export default function PollenBankPage() {
  const { user } = useAuth()
  const [entries, setEntries] = useState<PollenBankEntry[]>([])
  const [plants, setPlants] = useState<PlantOption[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState("")
  const [formSourcePlantId, setFormSourcePlantId] = useState<string | null>(null)
  const [formCollectedAt, setFormCollectedAt] = useState("")
  const [formStorageNotes, setFormStorageNotes] = useState("")
  const [formNotes, setFormNotes] = useState("")
  const [formAccession, setFormAccession] = useState("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [collectedAtPickerOpen, setCollectedAtPickerOpen] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    Promise.all([
      fetch("/api/pollen-bank", { credentials: "same-origin" }).then((r) => r.json()),
      fetch("/api/plants?gardenId=all", { credentials: "same-origin" }).then((r) => r.json()),
    ])
      .then(([pollenData, plantData]) => {
        setEntries(pollenData.entries ?? [])
        const list = plantData.plants ?? []
        setPlants(
          list.map((p: { id: string; name: string }) => ({
            id: p.id,
            name: p.name,
          }))
        )
      })
      .catch(() => {
        setEntries([])
        setPlants([])
      })
      .finally(() => setLoading(false))
  }, [user?.id])

  const plantName = (id: string | null) => {
    if (!id) return "—"
    return plants.find((p) => p.id === id)?.name ?? id
  }

  const openCreate = () => {
    setCollectedAtPickerOpen(false)
    setEditingId(null)
    setFormName("")
    setFormSourcePlantId(null)
    setFormCollectedAt("")
    setFormStorageNotes("")
    setFormNotes("")
    setFormAccession("")
    setDialogOpen(true)
  }

  const openEdit = (e: PollenBankEntry) => {
    setCollectedAtPickerOpen(false)
    setEditingId(e.id)
    setFormName(e.name)
    setFormSourcePlantId(e.sourcePlantId || null)
    setFormCollectedAt(e.collectedAt ?? "")
    setFormStorageNotes(e.storageNotes ?? "")
    setFormNotes(e.notes ?? "")
    setFormAccession(e.accession ?? "")
    setDialogOpen(true)
  }

  const saveEntry = async () => {
    const name = formName.trim()
    if (!name) return
    setSaving(true)
    try {
      const payload = {
        name,
        sourcePlantId: formSourcePlantId,
        collectedAt: formCollectedAt.trim() || null,
        storageNotes: formStorageNotes.trim(),
        notes: formNotes.trim(),
        accession: formAccession.trim() || null,
      }
      if (editingId) {
        const res = await fetch(`/api/pollen-bank/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        })
        const data = (await res.json().catch(() => ({}))) as { entry?: PollenBankEntry; error?: string }
        if (!res.ok) {
          alert(data.error ?? "Could not update pollen entry")
          return
        }
        if (!data.entry?.id) {
          alert("Invalid server response")
          return
        }
        setEntries((prev) => prev.map((x) => (x.id === editingId ? data.entry! : x)))
      } else {
        const res = await fetch("/api/pollen-bank", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        })
        const data = (await res.json().catch(() => ({}))) as { entry?: PollenBankEntry; error?: string }
        if (!res.ok) {
          alert(data.error ?? "Could not add pollen entry")
          return
        }
        if (!data.entry?.id) {
          alert("Invalid server response")
          return
        }
        setEntries((prev) => [data.entry!, ...prev])
      }
      setDialogOpen(false)
    } catch (e) {
      console.error(e)
      alert(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const deleteEntry = async (id: string) => {
    if (!confirm("Remove this pollen entry?")) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/pollen-bank/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "same-origin",
      })
      if (!res.ok) throw new Error("Delete failed")
      setEntries((prev) => prev.filter((x) => x.id !== id))
    } catch (e) {
      console.error(e)
    } finally {
      setDeletingId(null)
    }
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
              <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Pollen bank</h1>
              <p className="mt-1 text-muted-foreground">
                Track stored pollen and link it to one of your plants when it came from your garden.
              </p>
            </div>
            <Button type="button" variant="secondary" onClick={openCreate} className="gap-2">
              <Plus className="h-4 w-4" />
              Add pollen
            </Button>
          </div>

          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wind className="h-5 w-5 text-muted-foreground" />
                Pollen list (
                <span className="tabular-nums font-normal text-muted-foreground">
                  {entries.length} entr{entries.length !== 1 ? "ies" : "y"}
                </span>
                )
              </CardTitle>
            </CardHeader>
            <CardContent>
              {entries.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center">
                  No pollen entries yet. Record collections and optionally tie them to a source plant from your list.
                </p>
              ) : (
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table className="text-sm">
                    <TableHeader>
                      <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                        <TableHead className="p-3 font-medium text-foreground">Name</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Accession</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Source plant</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Collected</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Storage</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Notes</TableHead>
                        <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Created</TableHead>
                        <TableHead className="w-24 p-3 font-medium text-foreground">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entries.map((e) => (
                        <TableRow key={e.id} className="hover:bg-muted/30">
                          <TableCell className="p-3 font-medium">{e.name}</TableCell>
                          <TableCell className="p-3 font-mono text-xs text-muted-foreground">
                            {e.accession?.trim() || "—"}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground">{plantName(e.sourcePlantId)}</TableCell>
                          <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                            {formatCalendarDisplay(e.collectedAt)}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground max-w-[140px] truncate" title={e.storageNotes || undefined}>
                            {e.storageNotes || "—"}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground max-w-[160px] truncate" title={e.notes || undefined}>
                            {e.notes || "—"}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                            {formatTimestampDisplay(e.createdAt)}
                          </TableCell>
                          <TableCell className="p-3">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEdit(e)}
                                aria-label="Edit"
                                title={`Edit ${e.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => deleteEntry(e.id)}
                                disabled={deletingId === e.id}
                                aria-label="Delete"
                                title={deletingId === e.id ? "Deleting..." : `Delete ${e.name}`}
                              >
                                {deletingId === e.id ? (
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

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setCollectedAtPickerOpen(false)
        }}
      >
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit pollen" : "Add pollen"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="pollen-name">Name / label</Label>
              <Input
                id="pollen-name"
                value={formName}
                onChange={(ev) => setFormName(ev.target.value)}
                placeholder="e.g. Brugmansia — white form"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pollen-accession">Accession / vial # (optional)</Label>
              <Input
                id="pollen-accession"
                value={formAccession}
                onChange={(ev) => setFormAccession(ev.target.value)}
                placeholder="e.g. POL-003"
                className="border-border bg-background font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label>Source plant (your plants)</Label>
              <Select
                value={formSourcePlantId ?? "__none__"}
                onValueChange={(v) => setFormSourcePlantId(v === "__none__" ? null : v)}
              >
                <SelectTrigger className="border-border bg-background">
                  <SelectValue placeholder="Not from your plants" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None / external source</SelectItem>
                  {plants.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Choose a plant if this pollen was collected from your garden.</p>
            </div>
            <div className="space-y-2">
              <Label className="text-foreground">Date collected (optional)</Label>
              <Popover open={collectedAtPickerOpen} onOpenChange={setCollectedAtPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {(() => {
                      const d = parseCalendarDate(formCollectedAt)
                      if (!d) return "Select date"
                      try {
                        return format(d, "MMM d, yyyy")
                      } catch {
                        return "Select date"
                      }
                    })()}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                  <Calendar
                    mode="single"
                    selected={parseCalendarDate(formCollectedAt) ?? undefined}
                    onSelect={(date) => {
                      if (date) {
                        setFormCollectedAt(format(date, "yyyy-MM-dd"))
                        setCollectedAtPickerOpen(false)
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pollen-storage">Storage</Label>
              <Input
                id="pollen-storage"
                value={formStorageNotes}
                onChange={(ev) => setFormStorageNotes(ev.target.value)}
                placeholder="e.g. Freezer vial A2, silica gel"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pollen-notes">Notes</Label>
              <textarea
                id="pollen-notes"
                value={formNotes}
                onChange={(ev) => setFormNotes(ev.target.value)}
                rows={3}
                placeholder="Cross plans, viability, etc."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={saveEntry} disabled={saving || !formName.trim()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingId ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

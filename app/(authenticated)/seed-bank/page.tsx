"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
import { Loader2, Plus, Pencil, Trash2, Sprout, Calendar as CalendarIcon } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format, formatDistanceToNow } from "date-fns"

interface SeedBankEntry {
  id: string
  userId: string
  name: string
  species: string
  dateObtained: string | null
  pricePaid: string
  soilMixtureId: string | null
  notes: string
  createdAt: string
  origin: string
  breedingCrossId: string | null
  accession: string | null
  sourcePlantId: string | null
}

interface PlantOption {
  id: string
  name: string
  species: string
}

interface BreedingCrossRow {
  id: string
  name: string
}

interface SoilMixture {
  id: string
  name: string
}

/** Parse API/DB date_obtained (DATE as YYYY-MM-DD or ISO string). Returns null if invalid. */
function parseObtainedDate(raw: string | null | undefined): Date | null {
  if (!raw?.trim()) return null
  const s = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T12:00:00`)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatObtainedDisplay(raw: string | null | undefined): string {
  const d = parseObtainedDate(raw)
  if (!d) return "—"
  try {
    return format(d, "MMM d, yyyy")
  } catch {
    return "—"
  }
}

function ageLabel(dateObtained: string | null): string {
  const d = parseObtainedDate(dateObtained)
  if (!d) return "—"
  try {
    return `${formatDistanceToNow(d)} ago`
  } catch {
    return "—"
  }
}

function formatCreatedDisplay(raw: string | null | undefined): string {
  if (!raw?.trim()) return "—"
  const d = new Date(raw.trim())
  if (Number.isNaN(d.getTime())) return "—"
  try {
    return format(d, "MMM d, yyyy")
  } catch {
    return "—"
  }
}

const GARDEN_NONE = "__none__"
const ORIGIN_OPTIONS = [
  { id: "unknown", label: "Unknown" },
  { id: "purchased", label: "Purchased" },
  { id: "self_produced", label: "Self-produced (cross)" },
  { id: "trade_received", label: "Trade / gift received" },
]

export default function SeedBankPage() {
  const { user } = useAuth()
  const router = useRouter()
  const { gardens } = useGarden()
  const [entries, setEntries] = useState<SeedBankEntry[]>([])
  const [mixtures, setMixtures] = useState<SoilMixture[]>([])
  const [crosses, setCrosses] = useState<BreedingCrossRow[]>([])
  const [plants, setPlants] = useState<PlantOption[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState("")
  const [formSpecies, setFormSpecies] = useState("")
  const [formDateObtained, setFormDateObtained] = useState("")
  const [formPricePaid, setFormPricePaid] = useState("")
  const [formSoilMixtureId, setFormSoilMixtureId] = useState<string | null>(null)
  const [formNotes, setFormNotes] = useState("")
  const [formOrigin, setFormOrigin] = useState("unknown")
  const [formBreedingCrossId, setFormBreedingCrossId] = useState<string | null>(null)
  const [formSourcePlantId, setFormSourcePlantId] = useState<string | null>(null)
  const [formAccession, setFormAccession] = useState("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [dateObtainedPickerOpen, setDateObtainedPickerOpen] = useState(false)
  const [germinateOpen, setGerminateOpen] = useState(false)
  const [germinateEntry, setGerminateEntry] = useState<SeedBankEntry | null>(null)
  const [germinateName, setGerminateName] = useState("")
  const [germinateGardenId, setGerminateGardenId] = useState<string>(GARDEN_NONE)
  const [germinateSaving, setGerminateSaving] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    Promise.all([
      fetch("/api/seed-bank", { credentials: "same-origin" }).then((r) => r.json()),
      fetch("/api/soil-mixtures", { credentials: "same-origin" }).then((r) => r.json()),
      fetch("/api/breeding/crosses", { credentials: "same-origin" }).then((r) => r.json()),
      fetch("/api/plants?gardenId=all", { credentials: "same-origin" }).then((r) => r.json()),
    ])
      .then(([seedData, mixData, crossData, plantData]) => {
        setEntries(seedData.entries ?? [])
        const list = mixData.mixtures ?? []
        setMixtures(list.map((m: { id: string; name: string }) => ({ id: m.id, name: m.name })))
        const cr = Array.isArray(crossData.crosses) ? crossData.crosses : []
        setCrosses(
          cr.map((c: { id: string; name?: string }) => ({
            id: c.id,
            name: (c.name?.trim() || c.id).slice(0, 80),
          }))
        )
        const pl = plantData.plants ?? []
        setPlants(
          pl.map((p: { id: string; name: string; species?: string }) => ({
            id: p.id,
            name: p.name,
            species: (p.species ?? "").trim(),
          }))
        )
      })
      .catch(() => {
        setEntries([])
        setMixtures([])
        setPlants([])
      })
      .finally(() => setLoading(false))
  }, [user?.id])

  const openCreate = () => {
    setDateObtainedPickerOpen(false)
    setEditingId(null)
    setFormName("")
    setFormSpecies("")
    setFormDateObtained("")
    setFormPricePaid("")
    setFormSoilMixtureId(null)
    setFormNotes("")
    setFormOrigin("unknown")
    setFormBreedingCrossId(null)
    setFormSourcePlantId(null)
    setFormAccession("")
    setDialogOpen(true)
  }

  const openEdit = (e: SeedBankEntry) => {
    setDateObtainedPickerOpen(false)
    setEditingId(e.id)
    setFormName(e.name)
    setFormSpecies(e.species ?? "")
    setFormDateObtained(e.dateObtained ?? "")
    setFormPricePaid(e.pricePaid ?? "")
    setFormSoilMixtureId(e.soilMixtureId || null)
    setFormNotes(e.notes ?? "")
    setFormOrigin(e.origin ?? "unknown")
    setFormBreedingCrossId(e.breedingCrossId ?? null)
    setFormSourcePlantId(e.sourcePlantId ?? null)
    setFormAccession(e.accession ?? "")
    setDialogOpen(true)
  }

  const openGerminate = (e: SeedBankEntry) => {
    setGerminateEntry(e)
    setGerminateName(e.name)
    setGerminateGardenId(GARDEN_NONE)
    setGerminateOpen(true)
  }

  const runGerminate = async () => {
    if (!germinateEntry) return
    setGerminateSaving(true)
    try {
      const res = await fetch("/api/germplasm/germinate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          seedBankEntryId: germinateEntry.id,
          name: germinateName.trim() || germinateEntry.name,
          gardenId: germinateGardenId === GARDEN_NONE ? undefined : germinateGardenId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        alert((data as { error?: string }).error ?? "Could not create plant")
        return
      }
      const plantId = (data as { plant?: { id: string } }).plant?.id
      setGerminateOpen(false)
      setGerminateEntry(null)
      if (plantId) router.push(`/plant/${plantId}`)
    } catch (err) {
      console.error(err)
      alert("Failed to germinate")
    } finally {
      setGerminateSaving(false)
    }
  }

  const saveEntry = async () => {
    const name = formName.trim()
    if (!name) return
    setSaving(true)
    try {
      const payload = {
        name,
        species: formSpecies.trim(),
        dateObtained: formDateObtained.trim() || null,
        pricePaid: formPricePaid.trim(),
        soilMixtureId: formSoilMixtureId || null,
        notes: formNotes.trim(),
        origin: formOrigin,
        breedingCrossId: formBreedingCrossId || null,
        accession: formAccession.trim() || null,
        sourcePlantId: formSourcePlantId || null,
      }
      if (editingId) {
        const res = await fetch(`/api/seed-bank/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        })
        const data = (await res.json().catch(() => ({}))) as { entry?: SeedBankEntry; error?: string }
        if (!res.ok) {
          alert(data.error ?? "Could not update seed")
          return
        }
        if (!data.entry?.id) {
          alert("Invalid server response")
          return
        }
        setEntries((prev) => prev.map((x) => (x.id === editingId ? data.entry! : x)))
      } else {
        const res = await fetch("/api/seed-bank", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        })
        const data = (await res.json().catch(() => ({}))) as { entry?: SeedBankEntry; error?: string }
        if (!res.ok) {
          alert(data.error ?? "Could not add seed")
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
    } finally {
      setSaving(false)
    }
  }

  const deleteEntry = async (id: string) => {
    if (!confirm("Remove this seed entry?")) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/seed-bank/${id}`, { method: "DELETE", credentials: "same-origin" })
      if (!res.ok) throw new Error("Delete failed")
      setEntries((prev) => prev.filter((x) => x.id !== id))
    } catch (e) {
      console.error(e)
    } finally {
      setDeletingId(null)
    }
  }

  const mixName = (id: string | null) => {
    if (!id) return "—"
    return mixtures.find((m) => m.id === id)?.name ?? id
  }

  const plantName = (id: string | null) => {
    if (!id) return "—"
    return plants.find((p) => p.id === id)?.name ?? id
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
              <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Seed bank</h1>
              <p className="mt-1 text-muted-foreground">
                Track seed packets, link lots to plants you grew them on, species, age from date obtained, price, and
                optional soil mix.
              </p>
            </div>
            <Button type="button" variant="secondary" onClick={openCreate} className="gap-2">
              <Plus className="h-4 w-4" />
              Add seed
            </Button>
          </div>

          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sprout className="h-5 w-5 text-muted-foreground" />
                Seed list (
                <span className="tabular-nums font-normal text-muted-foreground">
                  {entries.length} entr{entries.length !== 1 ? "ies" : "y"}
                </span>
                )
              </CardTitle>
            </CardHeader>
            <CardContent>
              {entries.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center">
                  No seeds yet. Add varieties you own and record when you got them and what you paid.
                </p>
              ) : (
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table className="text-sm">
                    <TableHeader>
                      <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                        <TableHead className="p-3 font-medium text-foreground">Name</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Accession</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Origin</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Source plant</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Species / variety</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Obtained</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Age</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Price paid</TableHead>
                        <TableHead className="p-3 font-medium text-foreground">Soil mix</TableHead>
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
                          <TableCell className="p-3 text-muted-foreground capitalize">
                            {(e.origin ?? "unknown").replace(/_/g, " ")}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground">
                            {e.sourcePlantId ? (
                              <Link
                                href={`/plant/${e.sourcePlantId}`}
                                className="text-primary underline-offset-2 hover:underline"
                              >
                                {plantName(e.sourcePlantId)}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground">{e.species || "—"}</TableCell>
                          <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                            {formatObtainedDisplay(e.dateObtained)}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground">{ageLabel(e.dateObtained)}</TableCell>
                          <TableCell className="p-3 text-muted-foreground">{e.pricePaid?.trim() || "—"}</TableCell>
                          <TableCell className="p-3 text-muted-foreground">{mixName(e.soilMixtureId)}</TableCell>
                          <TableCell className="p-3 text-muted-foreground max-w-[160px] truncate" title={e.notes || undefined}>
                            {e.notes || "—"}
                          </TableCell>
                          <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                            {formatCreatedDisplay(e.createdAt)}
                          </TableCell>
                          <TableCell className="p-3">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openGerminate(e)}
                                aria-label="Germinate to plant"
                                title="Germinate to plant"
                              >
                                <Sprout className="h-4 w-4" />
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => openEdit(e)} aria-label="Edit">
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => deleteEntry(e.id)}
                                disabled={deletingId === e.id}
                                aria-label="Delete"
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
          if (!open) setDateObtainedPickerOpen(false)
        }}
      >
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit seed" : "Add seed"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="seed-name">Name / label</Label>
              <Input
                id="seed-name"
                value={formName}
                onChange={(ev) => setFormName(ev.target.value)}
                placeholder="e.g. San Marzano tomato packet"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="seed-accession">Accession / lot # (optional)</Label>
              <Input
                id="seed-accession"
                value={formAccession}
                onChange={(ev) => setFormAccession(ev.target.value)}
                placeholder="e.g. SLOT-12"
                className="border-border bg-background font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label>Origin</Label>
              <Select value={formOrigin} onValueChange={setFormOrigin}>
                <SelectTrigger className="border-border bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORIGIN_OPTIONS.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Collected from your plant (optional)</Label>
              <Select
                value={formSourcePlantId ?? "__none__"}
                onValueChange={(v) => {
                  const pid = v === "__none__" ? null : v
                  setFormSourcePlantId(pid)
                  if (!pid) return
                  const p = plants.find((x) => x.id === pid)
                  if (p?.species) {
                    setFormSpecies((prev) => (prev.trim() ? prev : p.species))
                  }
                }}
              >
                <SelectTrigger className="border-border bg-background">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {plants.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Tie this lot to a plant in your collection (e.g. seed you saved from it). Species is filled in only if
                the field is empty.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Linked cross (optional)</Label>
              <Select
                value={formBreedingCrossId ?? "__none__"}
                onValueChange={(v) => setFormBreedingCrossId(v === "__none__" ? null : v)}
              >
                <SelectTrigger className="border-border bg-background">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {crosses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Use when this lot is seed from a recorded cross.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="seed-species">Species / variety</Label>
              <Input
                id="seed-species"
                value={formSpecies}
                onChange={(ev) => setFormSpecies(ev.target.value)}
                placeholder="e.g. Solanum lycopersicum"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-foreground">Date obtained (optional)</Label>
              <Popover open={dateObtainedPickerOpen} onOpenChange={setDateObtainedPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {(() => {
                      const d = parseObtainedDate(formDateObtained)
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
                    selected={parseObtainedDate(formDateObtained) ?? undefined}
                    onSelect={(date) => {
                      if (date) {
                        setFormDateObtained(format(date, "yyyy-MM-dd"))
                        setDateObtainedPickerOpen(false)
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <p className="text-xs text-muted-foreground">Used to show how old the seed stock is.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="seed-price">Price paid</Label>
              <Input
                id="seed-price"
                value={formPricePaid}
                onChange={(ev) => setFormPricePaid(ev.target.value)}
                placeholder="e.g. R45, $3.99"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Soil mix (optional)</Label>
              <Select
                value={formSoilMixtureId ?? "__none__"}
                onValueChange={(v) => setFormSoilMixtureId(v === "__none__" ? null : v)}
              >
                <SelectTrigger className="border-border bg-background">
                  <SelectValue placeholder="Link to a soil mixture" />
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
              <p className="text-xs text-muted-foreground">If sown or stored with a specific mix from Soil mixtures.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="seed-notes">Notes</Label>
              <textarea
                id="seed-notes"
                value={formNotes}
                onChange={(ev) => setFormNotes(ev.target.value)}
                rows={3}
                placeholder="Lot number, germination notes, etc."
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

      <Dialog open={germinateOpen} onOpenChange={setGerminateOpen}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Germinate to plant</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Creates a new plant linked to this seed lot. An accession will be assigned automatically unless you
              set one when editing the plant.
            </p>
            <div className="space-y-2">
              <Label htmlFor="germ-name">Plant name</Label>
              <Input
                id="germ-name"
                value={germinateName}
                onChange={(ev) => setGerminateName(ev.target.value)}
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Garden</Label>
              <Select value={germinateGardenId} onValueChange={setGerminateGardenId}>
                <SelectTrigger>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={GARDEN_NONE}>No garden</SelectItem>
                  {gardens.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setGerminateOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={runGerminate} disabled={germinateSaving}>
              {germinateSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create plant"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

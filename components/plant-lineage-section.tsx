"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Plant } from "@/components/plant-card"
import { RegisterOffsetDialog } from "@/components/register-offset-dialog"
import { Loader2 } from "lucide-react"

type LineagePayload = {
  seedLot: {
    id: string
    name: string
    accession: string | null
    origin: string
    breedingCrossId: string | null
    sourcePlantId: string | null
  } | null
  seedSourcePlant: { id: string; name: string; accession?: string } | null
  cross: {
    id: string
    crossedAt: string | null
    notes: string
  } | null
  crossParents: {
    mother: { id: string; name: string; accession?: string } | null
    father: { id: string; name: string; accession?: string } | null
    pollen: { id: string; name: string } | null
  }
  vegetativeParent: { id: string; name: string; accession?: string } | null
  vegetativeChildren: { id: string; name: string; accession?: string }[]
  dispositions: {
    id: string
    disposition: string
    occurredAt: string | null
    counterparty: string
    createdAt: string
  }[]
}

const DISPO_OPTIONS = [
  { id: "sold", label: "Sold" },
  { id: "traded", label: "Traded" },
  { id: "gifted", label: "Gifted" },
  { id: "lost", label: "Lost / destroyed" },
]

export function PlantLineageSection({
  plant,
  canEdit,
  offshootLabel,
}: {
  plant: Plant
  canEdit: boolean
  offshootLabel: (id: string) => string
}) {
  const [data, setData] = useState<LineagePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [dispoOpen, setDispoOpen] = useState(false)
  const [dispoType, setDispoType] = useState("sold")
  const [dispoParty, setDispoParty] = useState("")
  const [dispoDate, setDispoDate] = useState(() => format(new Date(), "yyyy-MM-dd"))
  const [dispoSaving, setDispoSaving] = useState(false)
  const [offsetOpen, setOffsetOpen] = useState(false)

  const load = useCallback(async () => {
    if (!plant.id) return
    setLoading(true)
    try {
      const res = await fetch(`/api/plants/${encodeURIComponent(plant.id)}/lineage`, {
        credentials: "same-origin",
      })
      if (!res.ok) {
        setData(null)
        return
      }
      const json = await res.json()
      setData(json as LineagePayload)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [plant.id])

  useEffect(() => {
    load()
  }, [load])

  const saveDisposition = async () => {
    if (!dispoType.trim()) return
    setDispoSaving(true)
    try {
      const snapshot = {
        plantId: plant.id,
        accession: plant.accession ?? null,
        name: plant.name,
        species: plant.species,
      }
      const res = await fetch("/api/germplasm/dispositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          itemType: "plant",
          itemId: plant.id,
          disposition: dispoType,
          occurredAt: dispoDate.trim() || null,
          counterparty: dispoParty.trim(),
          snapshot,
        }),
      })
      if (!res.ok) return
      setDispoOpen(false)
      setDispoParty("")
      await load()
    } finally {
      setDispoSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="md:col-span-2 flex items-center gap-2 rounded-lg border border-border bg-secondary/20 p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading lineage…
      </div>
    )
  }

  return (
    <>
      <div className="md:col-span-2 space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <h3 className="text-sm font-medium text-foreground">Lineage & custody</h3>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => setOffsetOpen(true)}>
                Register offset
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setDispoOpen(true)}>
                Record disposition
              </Button>
            </div>
          )}
        </div>
        <Tabs defaultValue="origin" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="origin">Origin & biology</TabsTrigger>
            <TabsTrigger value="custody">Custody & sales</TabsTrigger>
          </TabsList>
          <TabsContent value="origin" className="mt-3 space-y-3 text-sm">
            {plant.germinatedFromSeedBankEntryId && data?.seedLot && (
              <p>
                <span className="text-muted-foreground">Germinated from seed lot: </span>
                <span className="font-medium">{data.seedLot.name}</span>
                {data.seedLot.accession ? (
                  <span className="text-muted-foreground"> ({data.seedLot.accession})</span>
                ) : null}
                {data.seedLot.origin ? (
                  <span className="ml-1 rounded border border-border px-1.5 py-0.5 text-xs">
                    {data.seedLot.origin.replace(/_/g, " ")}
                  </span>
                ) : null}
              </p>
            )}
            {plant.germinatedFromSeedBankEntryId && data?.seedSourcePlant && (
              <p>
                <span className="text-muted-foreground">Seed collected from: </span>
                <Link
                  href={`/plant/${data.seedSourcePlant.id}`}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  {data.seedSourcePlant.name}
                </Link>
                {data.seedSourcePlant.accession ? (
                  <span className="text-muted-foreground"> ({data.seedSourcePlant.accession})</span>
                ) : null}
              </p>
            )}
            {plant.germinatedFromSeedBankEntryId && !data?.seedLot && (
              <p className="text-muted-foreground">Linked seed lot not found (may have been removed).</p>
            )}
            {data?.cross && (
              <div className="rounded-md border border-border/60 bg-background/50 p-2">
                <p className="font-medium text-foreground">Breeding cross</p>
                {data.cross.crossedAt && (
                  <p className="text-xs text-muted-foreground">
                    Crossed {format(new Date(`${data.cross.crossedAt}T12:00:00`), "MMM d, yyyy")}
                  </p>
                )}
                <ul className="mt-1 list-inside list-disc text-muted-foreground">
                  {data.crossParents.mother && (
                    <li>
                      Seed parent:{" "}
                      <Link
                        href={`/plant/${data.crossParents.mother.id}`}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        {data.crossParents.mother.name}
                      </Link>
                      {data.crossParents.mother.accession
                        ? ` (${data.crossParents.mother.accession})`
                        : ""}
                    </li>
                  )}
                  {data.crossParents.father && (
                    <li>
                      Pollen parent (plant):{" "}
                      <Link
                        href={`/plant/${data.crossParents.father.id}`}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        {data.crossParents.father.name}
                      </Link>
                      {data.crossParents.father.accession
                        ? ` (${data.crossParents.father.accession})`
                        : ""}
                    </li>
                  )}
                  {data.crossParents.pollen && (
                    <li>Pollen bank: {data.crossParents.pollen.name}</li>
                  )}
                </ul>
                {data.cross.notes ? (
                  <p className="mt-1 text-xs text-muted-foreground">{data.cross.notes}</p>
                ) : null}
              </div>
            )}
            {plant.vegetativeParentPlantId && (
              <p>
                <span className="text-muted-foreground">Vegetative child of: </span>
                {data?.vegetativeParent ? (
                  <Link
                    href={`/plant/${data.vegetativeParent.id}`}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {data.vegetativeParent.name}
                  </Link>
                ) : (
                  <span className="font-mono text-xs">{plant.vegetativeParentPlantId}</span>
                )}
                {data?.vegetativeParent?.accession
                  ? ` (${data.vegetativeParent.accession})`
                  : ""}
                {plant.vegetativeOffshootTypeId && (
                  <span className="text-muted-foreground">
                    {" "}
                    — {offshootLabel(plant.vegetativeOffshootTypeId)}
                  </span>
                )}
                {plant.vegetatedDetachedAt && (
                  <span className="text-muted-foreground">
                    , detached {format(new Date(`${plant.vegetatedDetachedAt}T12:00:00`), "MMM d, yyyy")}
                  </span>
                )}
              </p>
            )}
            {!plant.germinatedFromSeedBankEntryId &&
              !plant.vegetativeParentPlantId &&
              !data?.cross && (
                <p className="text-muted-foreground">
                  No structured provenance yet. Use{" "}
                  <strong className="text-foreground">Seed bank → Germinate</strong> or{" "}
                  <strong className="text-foreground">Register offset</strong> to link parents.
                </p>
              )}
            {data && data.vegetativeChildren.length > 0 && (
              <div>
                <p className="text-muted-foreground">Vegetative offspring</p>
                <ul className="mt-1 list-inside list-disc">
                  {data.vegetativeChildren.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/plant/${c.id}`}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        {c.name}
                      </Link>
                      {c.accession ? ` (${c.accession})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </TabsContent>
          <TabsContent value="custody" className="mt-3 space-y-2 text-sm">
            <p className="text-xs text-muted-foreground">
              Dated plant notes and edit history stay on the plant; dispositions below are for
              trade/sale/gift tracking.
            </p>
            {!data?.dispositions?.length ? (
              <p className="text-muted-foreground">No dispositions recorded.</p>
            ) : (
              <ul className="space-y-2">
                {data.dispositions.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-md border border-border/60 bg-background/50 px-2 py-1.5"
                  >
                    <span className="font-medium capitalize">{d.disposition}</span>
                    {d.occurredAt && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {format(new Date(`${d.occurredAt}T12:00:00`), "MMM d, yyyy")}
                      </span>
                    )}
                    {d.counterparty ? (
                      <span className="block text-xs text-muted-foreground">
                        With: {d.counterparty}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <RegisterOffsetDialog parentPlant={plant} open={offsetOpen} onOpenChange={setOffsetOpen} />

      <Dialog open={dispoOpen} onOpenChange={setDispoOpen}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record disposition</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={dispoType} onValueChange={setDispoType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISPO_OPTIONS.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dispo-date">Date</Label>
              <Input
                id="dispo-date"
                type="date"
                value={dispoDate}
                onChange={(e) => setDispoDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dispo-party">Counterparty (optional)</Label>
              <Input
                id="dispo-party"
                value={dispoParty}
                onChange={(e) => setDispoParty(e.target.value)}
                placeholder="Buyer, trade partner, etc."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDispoOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={saveDisposition} disabled={dispoSaving}>
              {dispoSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

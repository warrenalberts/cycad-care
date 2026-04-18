"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import type { Plant } from "@/components/plant-card"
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
import { useGarden } from "@/lib/garden-context"
import { useSiteData } from "@/lib/site-data-context"
import { Loader2 } from "lucide-react"

const GARDEN_NONE = "__none__"

export function RegisterOffsetDialog({
  parentPlant,
  open,
  onOpenChange,
}: {
  parentPlant: Plant
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const { gardens } = useGarden()
  const { offshootTypes } = useSiteData()
  const [name, setName] = useState("")
  const [offshootTypeId, setOffshootTypeId] = useState("")
  const [detachedAt, setDetachedAt] = useState("")
  const [accessionOverride, setAccessionOverride] = useState("")
  const [gardenId, setGardenId] = useState(GARDEN_NONE)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(`${parentPlant.name} offset`)
    setOffshootTypeId(offshootTypes[0]?.id ?? "")
    setDetachedAt("")
    setAccessionOverride("")
    setGardenId(GARDEN_NONE)
    setSaving(false)
  }, [open, parentPlant.name, offshootTypes])

  const submit = async () => {
    const n = name.trim()
    if (!n) return
    setSaving(true)
    try {
      const res = await fetch("/api/germplasm/vegetative-offset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          parentPlantId: parentPlant.id,
          name: n,
          species: parentPlant.species,
          gardenId: gardenId === GARDEN_NONE ? undefined : gardenId,
          vegetativeOffshootTypeId: offshootTypeId.trim() || undefined,
          vegetatedDetachedAt: detachedAt.trim() || null,
          accession: accessionOverride.trim() || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        alert((data as { error?: string }).error ?? "Could not register offset")
        return
      }
      const newId = (data as { plant?: { id: string } }).plant?.id
      onOpenChange(false)
      if (newId) router.push(`/plant/${newId}`)
    } catch (e) {
      console.error(e)
      alert("Failed to register offset")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Register vegetative offset</DialogTitle>
          <p className="text-sm font-normal text-muted-foreground">
            Creates a new plant row linked to{" "}
            <span className="font-medium text-foreground">{parentPlant.name}</span>
            {parentPlant.accession ? ` (${parentPlant.accession})` : ""}. Accession defaults to{" "}
            <span className="font-mono text-xs">{parentPlant.accession ?? "GT-…"}-O1</span> style when the parent
            has an accession.
          </p>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-2">
            <Label htmlFor="off-name">New plant name</Label>
            <Input
              id="off-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border-border bg-background"
            />
          </div>
          <div className="space-y-2">
            <Label>Offshoot type</Label>
            {offshootTypes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Optional: add labels (pup, offset, …) under Plant config. You can still create the plant without a
                type.
              </p>
            ) : (
              <Select value={offshootTypeId || offshootTypes[0]!.id} onValueChange={setOffshootTypeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {offshootTypes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="off-detach">Detach date (optional)</Label>
            <Input
              id="off-detach"
              type="date"
              value={detachedAt}
              onChange={(e) => setDetachedAt(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="off-acc">Accession override (optional)</Label>
            <Input
              id="off-acc"
              value={accessionOverride}
              onChange={(e) => setAccessionOverride(e.target.value)}
              placeholder="Leave blank for auto"
              className="font-mono text-sm"
            />
          </div>
          <div className="space-y-2">
            <Label>Garden</Label>
            <Select value={gardenId} onValueChange={setGardenId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={GARDEN_NONE}>Same as parent default</SelectItem>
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
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={saving || !name.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create plant"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

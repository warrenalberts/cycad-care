"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { Plant } from "@/components/plant-card"
import { BentoEditorialContent } from "@/components/mockups/bento-editorial-content"
import {
  buildBentoViewFromMock,
  buildBentoViewFromPlant,
} from "@/components/mockups/bento-editorial-view"
import { plantDetailDesignMock as mock } from "@/components/mockups/plant-detail-design-mocks"
import { LogPlantEventDialog } from "@/components/log-plant-event-dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import Link from "next/link"

export function BentoEditorialLiveTab() {
  const { user } = useAuth()
  const { selectedGardenId, gardens } = useGarden()
  const { preferences } = usePreferences()
  const { statuses, categories } = useSiteData()

  const [plants, setPlants] = useState<Plant[]>([])
  const [plantsLoading, setPlantsLoading] = useState(false)
  const [selectedId, setSelectedId] = useState<string>("")
  const [plant, setPlant] = useState<Plant | null>(null)
  const [logOpen, setLogOpen] = useState(false)

  const gardenName = useMemo(() => {
    if (!plant?.gardenId || plant.gardenId === "1") return null
    return gardens.find((g) => g.id === plant.gardenId)?.name ?? null
  }, [gardens, plant?.gardenId])

  useEffect(() => {
    if (!user?.id) {
      setPlants([])
      return
    }
    let cancelled = false
    setPlantsLoading(true)
    const gardenIdParam = selectedGardenId === "all" ? "all" : selectedGardenId
    fetch(`/api/plants?userId=${encodeURIComponent(user.id)}&gardenId=${encodeURIComponent(gardenIdParam)}`, {
      credentials: "same-origin",
    })
      .then((r) => r.json())
      .then((data: { plants?: Plant[] }) => {
        if (!cancelled) setPlants(Array.isArray(data.plants) ? data.plants : [])
      })
      .catch(() => {
        if (!cancelled) setPlants([])
      })
      .finally(() => {
        if (!cancelled) setPlantsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, selectedGardenId])

  useEffect(() => {
    if (!selectedId) {
      setPlant(null)
      setLogOpen(false)
      return
    }
    const p = plants.find((x) => String(x.id) === selectedId) ?? null
    setPlant(p)
  }, [selectedId, plants])

  const handlePlantUpdate = useCallback((updated: Plant) => {
    setPlant(updated)
    setPlants((prev) => prev.map((p) => (String(p.id) === String(updated.id) ? updated : p)))
  }, [])

  const view = useMemo(() => {
    if (!plant) return buildBentoViewFromMock(mock)
    const statusLabel = statuses.find((s) => s.id === plant.status)?.label ?? plant.status ?? "—"
    const categoryLabel = categories.find((c) => c.id === plant.category)?.label ?? plant.category ?? "—"
    return buildBentoViewFromPlant(plant, {
      statusLabel,
      categoryLabel,
      unit: preferences.unit,
      currency: preferences.currency,
      gardenName,
    })
  }, [plant, statuses, categories, preferences.unit, preferences.currency, gardenName])

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/20 px-4 py-3">
        <Label htmlFor="bento-editorial-plant" className="text-sm font-medium text-foreground">
          Plant for live actions
        </Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose one of your plants to enable <strong className="font-medium text-foreground">Log event</strong>,{" "}
          <strong className="font-medium text-foreground">QR</strong>, and the{" "}
          <strong className="font-medium text-foreground">Track over time</strong> charts (growth, flowering, new
          leaves). Leave empty to keep the static preview layout.
        </p>
        <Select
          value={selectedId || "__none__"}
          onValueChange={(v) => setSelectedId(v === "__none__" ? "" : v)}
          disabled={!user || plantsLoading}
        >
          <SelectTrigger id="bento-editorial-plant" className="mt-2 max-w-md border-border bg-background">
            <SelectValue placeholder={plantsLoading ? "Loading plants…" : "Static preview (no plant)"} />
          </SelectTrigger>
          <SelectContent className="border-border bg-card">
            <SelectItem value="__none__">Static preview (design mock data)</SelectItem>
            {plants.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!plantsLoading && user && plants.length === 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            No plants in this garden yet.{" "}
            <Link href="/plants" className="font-medium text-primary underline-offset-4 hover:underline">
              Add a plant
            </Link>{" "}
            or switch garden in the header.
          </p>
        )}
      </div>

      <BentoEditorialContent
        view={view}
        plant={plant}
        onPlantUpdate={handlePlantUpdate}
        onLogClick={() => setLogOpen(true)}
        preferences={preferences}
      />

      <LogPlantEventDialog
        plant={plant}
        open={logOpen}
        onClose={() => setLogOpen(false)}
        onLogged={(updated) => {
          handlePlantUpdate(updated)
          setLogOpen(false)
        }}
      />
    </div>
  )
}

"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { useSiteData } from "@/lib/site-data-context"
import type { Plant } from "@/components/plant-card"
import { Badge } from "@/components/ui/badge"
import { AddPlantDialog } from "@/components/add-plant-dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, ChevronDown } from "lucide-react"
import { format } from "date-fns"

/** Same status color scheme as dashboard plant cards */
const statusStyles: Record<string, string> = {
  thriving: "bg-chart-1/15 text-chart-1 border-chart-1/30",
  healthy: "bg-primary/15 text-primary border-primary/30",
  growing: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  "needs-attention": "bg-chart-5/15 text-chart-5 border-chart-5/30",
}

function FilterCombobox({
  value,
  onChange,
  options,
  placeholder,
  allLabel,
}: {
  value: string
  onChange: (v: string) => void
  options: string[]
  placeholder: string
  allLabel: string
}) {
  const [open, setOpen] = useState(false)
  const openSinceRef = useRef<number>(0)
  const filtered = useMemo(
    () =>
      value.trim()
        ? options.filter((o) => o.toLowerCase().includes(value.trim().toLowerCase()))
        : options,
    [options, value]
  )
  const handleOpenChange = (next: boolean) => {
    if (next) {
      openSinceRef.current = Date.now()
      setOpen(true)
    } else {
      const elapsed = Date.now() - openSinceRef.current
      if (elapsed < 150) return
      setOpen(false)
    }
  }
  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <div
          className="relative flex items-center [&:has(input:focus)]:outline-none"
          role="combobox"
          aria-expanded={open}
        >
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => {
              openSinceRef.current = Date.now()
              setOpen(true)
            }}
            placeholder={placeholder}
            className="h-7 pr-6 text-xs border-border bg-muted/50"
          />
          <ChevronDown className="absolute right-2 h-3.5 w-3.5 shrink-0 text-muted-foreground pointer-events-none" />
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] max-h-56 overflow-auto p-1"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <button
          type="button"
          tabIndex={-1}
          className="w-full text-left px-2 py-1.5 text-xs rounded-sm hover:bg-muted focus:bg-muted focus:outline-none"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange("")
            setOpen(false)
          }}
        >
          All {allLabel}
        </button>
        {filtered.length === 0 ? (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">No matches</div>
        ) : (
          filtered.slice(0, 150).map((opt) => (
            <button
              key={opt}
              type="button"
              tabIndex={-1}
              className="w-full text-left px-2 py-1.5 text-xs rounded-sm hover:bg-muted focus:bg-muted focus:outline-none truncate"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(opt)
                setOpen(false)
              }}
            >
              {opt}
            </button>
          ))
        )}
      </PopoverContent>
    </Popover>
  )
}

export default function PlantsPage() {
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const { selectedGardenId, gardens } = useGarden()
  const { statuses } = useSiteData()
  const [plants, setPlants] = useState<Plant[]>([])
  const [loading, setLoading] = useState(true)
  const targetGardenId = selectedGardenId === "all" ? gardens[0]?.id ?? "1" : selectedGardenId
  const searchFromUrl = searchParams.get("search") ?? ""
  const [nameFilter, setNameFilter] = useState(searchFromUrl)
  useEffect(() => {
    setNameFilter(searchFromUrl)
  }, [searchFromUrl])
  const [speciesFilter, setSpeciesFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [locationFilter, setLocationFilter] = useState("")
  const [datePlantedFilter, setDatePlantedFilter] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [sunlightFilter, setSunlightFilter] = useState("")
  const [wateringFilter, setWateringFilter] = useState("")
  const [lastWateredFilter, setLastWateredFilter] = useState("")

  useEffect(() => {
    if (!user?.id) return
    fetch("/api/plants", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data) => setPlants(data.plants ?? []))
      .catch(() => setPlants([]))
      .finally(() => setLoading(false))
  }, [user?.id])

  const filteredPlants = useMemo(() => {
    return plants.filter((plant) => {
      const name = (plant.name ?? "").toLowerCase()
      const species = (plant.species ?? "").toLowerCase()
      const status = (plant.status ?? "").toLowerCase()
      const location = (plant.location ?? "").toLowerCase()
      const category = (plant.category ?? "").toLowerCase()
      const sunlight = (plant.sunlight ?? "").toLowerCase()
      const watering = (plant.wateringSchedule ?? "").toLowerCase()
      const dateStr = plant.datePlanted
        ? format(new Date(plant.datePlanted), "MMM d, yyyy")
        : ""
      const lastWateredStr = plant.lastWatered
        ? format(new Date(plant.lastWatered), "MMM d, yyyy")
        : ""
      const n = nameFilter.trim().toLowerCase()
      const s = speciesFilter.trim().toLowerCase()
      const st = statusFilter.trim().toLowerCase()
      const l = locationFilter.trim().toLowerCase()
      const d = datePlantedFilter.trim().toLowerCase()
      const c = categoryFilter.trim().toLowerCase()
      const sun = sunlightFilter.trim().toLowerCase()
      const wat = wateringFilter.trim().toLowerCase()
      const lw = lastWateredFilter.trim().toLowerCase()
      if (n && !name.includes(n)) return false
      if (s && !species.includes(s)) return false
      if (st && !status.includes(st)) return false
      if (l && !location.includes(l)) return false
      if (d && !dateStr.toLowerCase().includes(d)) return false
      if (c && !category.includes(c)) return false
      if (sun && !sunlight.includes(sun)) return false
      if (wat && !watering.includes(wat)) return false
      if (lw && !lastWateredStr.toLowerCase().includes(lw)) return false
      return true
    })
  }, [plants, nameFilter, speciesFilter, statusFilter, locationFilter, datePlantedFilter, categoryFilter, sunlightFilter, wateringFilter, lastWateredFilter])

  const distinctValues = useMemo(() => {
    const names = new Set<string>()
    const species = new Set<string>()
    const statuses = new Set<string>()
    const locations = new Set<string>()
    const dates = new Set<string>()
    const categories = new Set<string>()
    const sunlights = new Set<string>()
    const waterings = new Set<string>()
    const lastWateredDates = new Set<string>()
    plants.forEach((p) => {
      if (p.name?.trim()) names.add(p.name.trim())
      if (p.species?.trim()) species.add(p.species.trim())
      if (p.status?.trim()) statuses.add(p.status.trim())
      if (p.location?.trim()) locations.add(p.location.trim())
      if (p.datePlanted) dates.add(format(new Date(p.datePlanted), "MMM d, yyyy"))
      if (p.category?.trim()) categories.add(p.category.trim())
      if (p.sunlight?.trim()) sunlights.add(p.sunlight.trim())
      if (p.wateringSchedule?.trim()) waterings.add(p.wateringSchedule.trim())
      if (p.lastWatered) lastWateredDates.add(format(new Date(p.lastWatered), "MMM d, yyyy"))
    })
    return {
      names: Array.from(names).sort(),
      species: Array.from(species).sort(),
      statuses: Array.from(statuses).sort(),
      locations: Array.from(locations).sort(),
      dates: Array.from(dates).sort(),
      categories: Array.from(categories).sort(),
      sunlights: Array.from(sunlights).sort(),
      waterings: Array.from(waterings).sort(),
      lastWateredDates: Array.from(lastWateredDates).sort(),
    }
  }, [plants])

  const handleAddPlant = (plantOrData: Plant | Omit<Plant, "id" | "userId">) => {
    const newPlant: Plant =
      "id" in plantOrData && "userId" in plantOrData && plantOrData.id != null
        ? (plantOrData as Plant)
        : {
            ...(plantOrData as Omit<Plant, "id" | "userId">),
            id: String(Date.now()),
            userId: user!.id,
            gardenId: targetGardenId,
          }
    setPlants((prev) => [newPlant, ...prev])
  }

  if (loading) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="p-6 flex items-center justify-center min-h-[200px]">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6 space-y-10 w-full">
        {/* Page heading + Add Plant inline, same as Dashboard */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Plants</h1>
            <p className="mt-1 text-muted-foreground">
              View and filter your plants. Click a name to open plant details.
            </p>
          </div>
          <AddPlantDialog onAdd={handleAddPlant} defaultGardenId={targetGardenId} />
        </div>
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Plant list (
              <span className="tabular-nums font-normal text-muted-foreground">
                {plants.length === 0
                  ? "0 plants"
                  : filteredPlants.length === plants.length
                    ? `${plants.length} plants`
                    : `${filteredPlants.length} / ${plants.length} plants`}
              </span>
              )
            </CardTitle>
          </CardHeader>
          <CardContent>
            {plants.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center">
                No plants. Add plants from Dashboard or Garden view.
              </p>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden">
                <Table className="text-sm">
              <TableHeader>
                <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                  <TableHead className="p-3 font-medium text-foreground">Name</TableHead>
                  <TableHead className="p-3 font-medium text-foreground">Species</TableHead>
                  <TableHead className="p-3 font-medium text-foreground">Status</TableHead>
                  <TableHead className="p-3 font-medium text-foreground">Location</TableHead>
                  <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Date planted</TableHead>
                  <TableHead className="p-3 font-medium text-foreground">Category</TableHead>
                  <TableHead className="p-3 font-medium text-foreground">Sunlight</TableHead>
                  <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Watering</TableHead>
                  <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Last watered</TableHead>
                </TableRow>
                <TableRow className="hover:bg-transparent border-b border-border">
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={nameFilter}
                      onChange={setNameFilter}
                      options={distinctValues.names}
                      placeholder="Type or select name"
                      allLabel="names"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={speciesFilter}
                      onChange={setSpeciesFilter}
                      options={distinctValues.species}
                      placeholder="Type or select species"
                      allLabel="species"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={statusFilter}
                      onChange={setStatusFilter}
                      options={distinctValues.statuses}
                      placeholder="Type or select status"
                      allLabel="statuses"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={locationFilter}
                      onChange={setLocationFilter}
                      options={distinctValues.locations}
                      placeholder="Type or select location"
                      allLabel="locations"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={datePlantedFilter}
                      onChange={setDatePlantedFilter}
                      options={distinctValues.dates}
                      placeholder="Type or select date"
                      allLabel="dates"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={categoryFilter}
                      onChange={setCategoryFilter}
                      options={distinctValues.categories}
                      placeholder="Type or select category"
                      allLabel="categories"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={sunlightFilter}
                      onChange={setSunlightFilter}
                      options={distinctValues.sunlights}
                      placeholder="Type or select sunlight"
                      allLabel="sunlight"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={wateringFilter}
                      onChange={setWateringFilter}
                      options={distinctValues.waterings}
                      placeholder="Type or select watering"
                      allLabel="watering"
                    />
                  </TableCell>
                  <TableCell className="p-3 align-top">
                    <FilterCombobox
                      value={lastWateredFilter}
                      onChange={setLastWateredFilter}
                      options={distinctValues.lastWateredDates}
                      placeholder="Type or select date"
                      allLabel="dates"
                    />
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPlants.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={9} className="py-12 text-center text-sm text-muted-foreground">
                      No rows match the filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPlants.map((plant) => {
                    const statusLabel = plant.status
                      ? (statuses.find((s) => s.id === plant.status)?.label ?? plant.status)
                      : ""
                    return (
                    <TableRow key={plant.id} className="hover:bg-muted/30">
                      <TableCell className="p-3 font-medium">
                        <Link
                          href={`/plant/${plant.id}`}
                          className="text-primary hover:underline focus:underline"
                        >
                          {plant.name}
                        </Link>
                      </TableCell>
                      <TableCell className="p-3 text-muted-foreground">{plant.species || "—"}</TableCell>
                      <TableCell className="p-3">
                        {statusLabel ? (
                          <Badge variant="outline" className={`border ${statusStyles[plant.status] || "bg-muted text-muted-foreground"}`}>
                            {statusLabel}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="p-3 text-muted-foreground">{plant.location || "—"}</TableCell>
                      <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                        {plant.datePlanted ? format(new Date(plant.datePlanted), "MMM d, yyyy") : "—"}
                      </TableCell>
                      <TableCell className="p-3 text-muted-foreground">{plant.category || "—"}</TableCell>
                      <TableCell className="p-3 text-muted-foreground">{plant.sunlight || "—"}</TableCell>
                      <TableCell className="p-3 text-muted-foreground">{plant.wateringSchedule || "—"}</TableCell>
                      <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                        {plant.lastWatered ? format(new Date(plant.lastWatered), "MMM d, yyyy") : "—"}
                      </TableCell>
                    </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import { formatHeight } from "@/lib/format-units"
import Image from "next/image"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Plant } from "@/components/plant-card"
import { Leaf, Loader2, LayoutGrid, Pencil, Eye, MapPin, Trash2, ImagePlus, ImageIcon } from "lucide-react"

interface GardenLayout {
  id: string
  userId: string
  name: string
  width: number
  height: number
  plantPositions: Array<{
    plantId: string
    x: number
    y: number
    zoneLabel: string
  }>
  backgroundImageUrl?: string | null
}

export function GardenView() {
  const { user } = useAuth()
  const { selectedGardenId, setSelectedGardenId, gardens, refetchGardens } = useGarden()
  const { preferences } = usePreferences()
  const [garden, setGarden] = useState<GardenLayout | null>(null)
  const [plants, setPlants] = useState<Plant[]>([])
  const [hoveredZone, setHoveredZone] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [editMode, setEditMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editWidth, setEditWidth] = useState("1000")
  const [editHeight, setEditHeight] = useState("600")
  const [selectedPlantToPlace, setSelectedPlantToPlace] = useState<string | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState<{ plantId: string; offsetX: number; offsetY: number } | null>(null)
  const router = useRouter()
  const [localPositions, setLocalPositions] = useState<GardenLayout["plantPositions"]>([])
  const dragPositionsRef = useRef<GardenLayout["plantPositions"]>([])
  const persistPositionsRef = useRef<(positions: GardenLayout["plantPositions"]) => void>(() => {})
  const backgroundInputRef = useRef<HTMLInputElement>(null)
  const [backgroundSaving, setBackgroundSaving] = useState(false)

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    if (selectedGardenId === "all") {
      setGarden(null)
      setPlants([])
      setLoading(false)
      return
    }

    async function fetchData() {
      try {
        const [gardenRes, plantsRes] = await Promise.all([
          fetch(`/api/garden?userId=${user.id}&gardenId=${encodeURIComponent(selectedGardenId)}`),
          fetch(`/api/plants?userId=${user.id}&gardenId=${encodeURIComponent(selectedGardenId)}`),
        ])
        const gardenData = await gardenRes.json()
        const plantsData = await plantsRes.json()
        const g = gardenData.garden ?? null
        setGarden(g)
        setPlants(plantsData.plants || [])
        setLocalPositions(g?.plantPositions ?? [])
        if (g) {
          setEditWidth(String(g.width))
          setEditHeight(String(g.height))
        }
      } catch (error) {
        console.error("Error fetching garden data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [user, selectedGardenId])

  useEffect(() => {
    if (garden) setLocalPositions(garden.plantPositions)
  }, [garden?.plantPositions])

  const getPlantById = (plantId: string) => plants.find((p) => p.id === plantId)
  const placedPlantIds = new Set(localPositions.map((p) => p.plantId))
  const unplacedPlants = plants.filter((p) => !placedPlantIds.has(p.id))

  const { statuses } = useSiteData()
  const getStatusLabel = (status: string) => statuses.find((s) => s.id === status)?.label ?? status.replace(/-/g, " ")
  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      thriving: "bg-primary/20 text-foreground",
      healthy: "bg-chart-2/35 text-foreground",
      growing: "bg-chart-4/40 text-foreground",
      "needs-attention": "bg-destructive/15 text-destructive",
    }
    return colors[status] || "bg-muted text-muted-foreground"
  }

  const persistPositions = useCallback(
    async (positions: GardenLayout["plantPositions"]) => {
      if (!user || !garden) return
      setSaving(true)
      try {
        const res = await fetch("/api/garden", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.id,
            gardenId: garden.id,
            plantPositions: positions,
          }),
        })
        if (res.ok) {
          const data = await res.json()
          setGarden(data.garden)
          setLocalPositions(data.garden.plantPositions)
          refetchGardens?.()
        }
      } catch (e) {
        console.error(e)
      } finally {
        setSaving(false)
      }
    },
    [user, garden, refetchGardens]
  )
  persistPositionsRef.current = persistPositions

  const persistSize = useCallback(async () => {
    if (!user || !garden) return
    const w = Math.max(200, parseInt(editWidth, 10) || 1000)
    const h = Math.max(200, parseInt(editHeight, 10) || 600)
    setSaving(true)
    try {
      const res = await fetch("/api/garden", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, gardenId: garden.id, width: w, height: h }),
      })
      if (res.ok) {
        const data = await res.json()
        setGarden(data.garden)
        setEditWidth(String(data.garden.width))
        setEditHeight(String(data.garden.height))
        refetchGardens?.()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }, [user, garden, editWidth, editHeight, refetchGardens])

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editMode || !selectedPlantToPlace || !mapRef.current || !garden) return
    const rect = mapRef.current.getBoundingClientRect()
    const relX = (e.clientX - rect.left) / rect.width
    const relY = (e.clientY - rect.top) / rect.height
    const x = Math.round(relX * garden.width)
    const y = Math.round(relY * garden.height)
    const clampedX = Math.max(0, Math.min(garden.width, x))
    const clampedY = Math.max(0, Math.min(garden.height, y))
    const newPositions = [
      ...localPositions,
      { plantId: selectedPlantToPlace, x: clampedX, y: clampedY, zoneLabel: String(localPositions.length + 1) },
    ]
    setLocalPositions(newPositions)
    setSelectedPlantToPlace(null)
    persistPositions(newPositions)
  }

  const handleMarkerMouseDown = (e: React.MouseEvent, position: (typeof localPositions)[0]) => {
    if (!editMode || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const el = mapRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const relX = (e.clientX - rect.left) / rect.width
    const relY = (e.clientY - rect.top) / rect.height
    const mapX = relX * garden!.width
    const mapY = relY * garden!.height
    dragPositionsRef.current = localPositions
    setDragging({ plantId: position.plantId, offsetX: mapX - position.x, offsetY: mapY - position.y })
  }

  useEffect(() => {
    if (!dragging || !garden) return
    const onMove = (e: MouseEvent) => {
      if (!mapRef.current) return
      const rect = mapRef.current.getBoundingClientRect()
      const relX = (e.clientX - rect.left) / rect.width
      const relY = (e.clientY - rect.top) / rect.height
      const x = Math.round(relX * garden.width - dragging.offsetX)
      const y = Math.round(relY * garden.height - dragging.offsetY)
      const clampedX = Math.max(0, Math.min(garden.width, x))
      const clampedY = Math.max(0, Math.min(garden.height, y))
      setLocalPositions((prev) => {
        const next = prev.map((p) => (p.plantId === dragging.plantId ? { ...p, x: clampedX, y: clampedY } : p))
        dragPositionsRef.current = next
        return next
      })
    }
    const onUp = () => {
      if (dragging) {
        persistPositionsRef.current(dragPositionsRef.current)
        setDragging(null)
      }
    }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    return () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
  }, [dragging, garden])

  const removeFromMap = (plantId: string) => {
    const next = localPositions.filter((p) => p.plantId !== plantId)
    setLocalPositions(next)
    persistPositions(next)
  }

  const handleBackgroundImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user || !garden) return
    const reader = new FileReader()
    reader.onload = async () => {
      const dataUrl = reader.result as string
      setBackgroundSaving(true)
      try {
        const res = await fetch("/api/garden", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.id,
            gardenId: garden.id,
            backgroundImageUrl: dataUrl,
          }),
        })
        if (res.ok) {
          const data = await res.json()
          setGarden(data.garden)
          refetchGardens?.()
        }
      } catch (err) {
        console.error(err)
      } finally {
        setBackgroundSaving(false)
        e.target.value = ""
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveBackgroundImage = async () => {
    if (!user || !garden) return
    setBackgroundSaving(true)
    try {
      const res = await fetch("/api/garden", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          gardenId: garden.id,
          backgroundImageUrl: null,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setGarden(data.garden)
        refetchGardens?.()
      }
    } catch (err) {
      console.error(err)
    } finally {
      setBackgroundSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading garden...</p>
        </div>
      </div>
    )
  }

  if (selectedGardenId === "all") {
    return (
      <div className="flex-1 overflow-auto flex items-center justify-center p-6">
        <Card className="p-8 max-w-md text-center">
          <LayoutGrid className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-foreground font-medium mb-1">View a single garden</p>
          <p className="text-muted-foreground text-sm mb-6">
            Select a garden from the dropdown in the header to see its layout, or create a new garden.
          </p>
          {gardens.length > 0 ? (
            <div className="flex flex-wrap gap-2 justify-center">
              {gardens.map((g) => (
                <Button
                  key={g.id}
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedGardenId(g.id)}
                >
                  {g.name}
                </Button>
              ))}
            </div>
          ) : null}
        </Card>
      </div>
    )
  }

  if (!garden) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="p-6 max-w-md">
          <p className="text-foreground font-medium">Garden not found</p>
          <p className="text-muted-foreground text-sm mt-1">
            Please check your garden setup or select another garden from the header.
          </p>
        </Card>
      </div>
    )
  }

  const displayPositions = localPositions

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground mb-2">{garden.name}</h1>
            <p className="text-muted-foreground">
              {editMode
                ? "Drag plants to move, or add plants from the list. Change map size below and Save."
                : "Hover over plant zones to see details."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={editMode ? "ghost" : "secondary"}
              size="sm"
              onClick={() => setEditMode(false)}
              className="gap-1.5"
            >
              <Eye className="h-4 w-4" />
              View
            </Button>
            <Button
              variant={editMode ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setEditMode(true)}
              className="gap-1.5"
            >
              <Pencil className="h-4 w-4" />
              Edit layout
            </Button>
          </div>
        </div>

        {editMode && (
          <>
            <Card className="mb-6 p-4 border-border bg-card">
              <div className="flex flex-wrap items-end gap-4">
                <div className="grid gap-2">
                  <Label className="text-foreground text-xs">Map width (px)</Label>
                  <Input
                    type="number"
                    min={200}
                    max={2000}
                    value={editWidth}
                    onChange={(e) => setEditWidth(e.target.value)}
                    className="w-24 border-border"
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="text-foreground text-xs">Map height (px)</Label>
                  <Input
                    type="number"
                    min={200}
                    max={2000}
                    value={editHeight}
                    onChange={(e) => setEditHeight(e.target.value)}
                    className="w-24 border-border"
                  />
                </div>
                <Button size="sm" onClick={persistSize} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save size"}
                </Button>
              </div>
            </Card>
            <Card className="mb-6 p-4 border-border bg-card">
              <h3 className="font-medium text-foreground mb-2 flex items-center gap-2">
                <ImageIcon className="h-4 w-4" />
                Garden map image
              </h3>
              <p className="text-xs text-muted-foreground mb-3">
                Upload an aerial or overhead photo of your garden to use as the background for plotting plants.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                {garden.backgroundImageUrl ? (
                  <div className="flex items-center gap-4">
                    <div className="w-24 h-24 rounded-lg border border-border overflow-hidden bg-muted shrink-0">
                      <img
                        src={garden.backgroundImageUrl}
                        alt="Garden map"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <input
                        ref={backgroundInputRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        id="garden-background-upload"
                        onChange={handleBackgroundImageChange}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={backgroundSaving}
                        onClick={() => backgroundInputRef.current?.click()}
                      >
                        {backgroundSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                        {backgroundSaving ? "Saving…" : "Change image"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={backgroundSaving}
                        onClick={handleRemoveBackgroundImage}
                      >
                        Remove image
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <input
                      ref={backgroundInputRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      id="garden-background-upload"
                      onChange={handleBackgroundImageChange}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={backgroundSaving}
                      onClick={() => backgroundInputRef.current?.click()}
                    >
                      {backgroundSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                      {backgroundSaving ? "Saving…" : "Upload garden map image"}
                    </Button>
                  </>
                )}
              </div>
            </Card>
          </>
        )}

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Map */}
          <div className="mb-6 flex-1">
            <div
              ref={mapRef}
              className="garden-map-container relative border-2 border-border rounded-lg overflow-hidden shadow-lg cursor-crosshair"
              style={{
                width: "100%",
                maxWidth: `${garden.width}px`,
                aspectRatio: `${garden.width} / ${garden.height}`,
                backgroundColor: garden.backgroundImageUrl ? "transparent" : undefined,
                backgroundImage: garden.backgroundImageUrl ? `url(${garden.backgroundImageUrl})` : undefined,
                backgroundSize: garden.backgroundImageUrl ? "cover" : undefined,
                backgroundPosition: garden.backgroundImageUrl ? "center" : undefined,
                ...(!garden.backgroundImageUrl && { background: "linear-gradient(to bottom, hsl(var(--secondary)), hsl(var(--secondary) / 0.5))" }),
              }}
              onClick={handleMapClick}
            >
              <div className={`absolute inset-0 pointer-events-none ${garden.backgroundImageUrl ? "opacity-20" : "opacity-10"}`}>
                <svg width="100%" height="100%" className="block">
                  <defs>
                    <pattern id="garden-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="currentColor" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#garden-grid)" />
                </svg>
              </div>
              {editMode && selectedPlantToPlace && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs px-3 py-1.5 rounded-full z-10">
                  Click map to place <strong>{getPlantById(selectedPlantToPlace)?.name ?? "plant"}</strong>
                </div>
              )}
              {displayPositions.map((position) => {
                const plant = getPlantById(position.plantId)
                const isHovered = hoveredZone === position.zoneLabel && !editMode
                const isDragging = dragging?.plantId === position.plantId
                const w = garden.width
                const h = garden.height
                const leftPct = (position.x / w) * 100
                const topPct = (position.y / h) * 100

                return (
                  <div
                    key={position.plantId}
                    className="absolute cursor-grab active:cursor-grabbing"
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      transform: "translate(-50%, -50%)",
                      zIndex: isDragging ? 30 : 10,
                    }}
                    onMouseDown={(e) => handleMarkerMouseDown(e, position)}
                    {...(!editMode && {
                      onClick: (e: React.MouseEvent) => {
                        e.stopPropagation()
                        if (plant) router.push(`/plant/${plant.id}`)
                      },
                    })}
                    onMouseEnter={() => !editMode && setHoveredZone(position.zoneLabel)}
                    onMouseLeave={() => setHoveredZone(null)}
                  >
                    <div
                      className={`w-16 h-16 rounded-full border-2 flex items-center justify-center overflow-hidden transition-all select-none ${
                        isDragging ? "scale-110 border-primary bg-primary/30 shadow-lg" : ""
                      } ${isHovered ? "scale-125 border-primary bg-primary/20 shadow-lg" : "border-primary/50 bg-primary/10"} ${editMode ? "cursor-grab" : "cursor-pointer"}`}
                    >
                      {plant?.images?.length ? (
                        <div className="relative w-full h-full">
                          <Image
                            src={plant.images[Math.min(plant.primaryImageIndex ?? 0, plant.images.length - 1)]}
                            alt=""
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        </div>
                      ) : (
                        <div className="text-center pointer-events-none">
                          <div className="text-sm font-bold text-primary">
                            {plant?.name?.slice(0, 2) ?? position.zoneLabel}
                          </div>
                          <Leaf className="w-4 h-4 text-primary mx-auto" />
                        </div>
                      )}
                    </div>
                    {editMode && (
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute -top-1 -right-1 h-6 w-6 rounded-full cursor-pointer z-20"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeFromMap(position.plantId)
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                    {isHovered && plant && !editMode && (
                      <div className="absolute left-full ml-4 top-1/2 -translate-y-1/2 bg-card border border-border rounded-lg p-3 min-w-48 shadow-xl z-20 pointer-events-none">
                        <div className="space-y-2">
                          <p className="font-medium text-foreground">{plant.name}</p>
                          <p className="text-xs text-muted-foreground">{plant.species}</p>
                          <Badge className={getStatusColor(plant.status)}>{getStatusLabel(plant.status)}</Badge>
                          <div className="text-xs text-muted-foreground">
                            Height: {formatHeight(plant.height, preferences.unit)} · {plant.wateringSchedule}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {editMode && (
            <Card className="lg:w-64 shrink-0 border-border bg-card p-4 h-fit">
              <h3 className="font-medium text-foreground mb-2 flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Plants to place
              </h3>
              <p className="text-xs text-muted-foreground mb-3">
                Select a plant, then click on the map to add it.
              </p>
              {unplacedPlants.length === 0 ? (
                <p className="text-sm text-muted-foreground">All plants are on the map.</p>
              ) : (
                <ul className="space-y-2">
                  {unplacedPlants.map((p) => (
                    <li key={p.id}>
                      <Button
                        variant={selectedPlantToPlace === p.id ? "secondary" : "outline"}
                        size="sm"
                        className="w-full justify-start text-left"
                        onClick={() => setSelectedPlantToPlace(selectedPlantToPlace === p.id ? null : p.id)}
                      >
                        {p.name}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        {/* Legend */}
        {!editMode && (
          <Card className="p-4 mt-6">
            <h3 className="font-medium text-foreground mb-3">Status Legend</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["Thriving", "Healthy", "Growing", "Needs Attention"].map((label, i) => (
                <div key={label} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: ["#9CA089", "#868B6B", "#C5BEAB", "#5D624C"][i],
                    }}
                  />
                  <span className="text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}

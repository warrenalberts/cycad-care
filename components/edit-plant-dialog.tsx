"use client"

import React, { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Edit2, Upload, X, Loader2, CalendarIcon } from "lucide-react"
import { format } from "date-fns"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { Plant, Offspring } from "@/components/plant-card"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/lib/auth-context"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import { useGarden } from "@/lib/garden-context"
import { getHeightPlaceholder, getSizePlaceholder, getCurrencySymbol, heightStringToCm } from "@/lib/format-units"
import { convertDisplayAmountToLedger, ledgerAmountToDisplayInputString } from "@/lib/fx"

const GARDEN_NONE = "__none__"

interface EditPlantDialogProps {
  plant: Plant
  onUpdate: (plant: Plant) => void
}

interface OffspringItem {
  type: string
  size: string
  notes?: string
}

export function EditPlantDialog({ plant, onUpdate }: EditPlantDialogProps) {
  const { user } = useAuth()
  const { preferences, moneyFx } = usePreferences()
  const { statuses, categories, sunlight, offshootTypes, species } = useSiteData()
  const { gardens } = useGarden()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [maxImagesPerPlant, setMaxImagesPerPlant] = useState<number | null>(null)
  const [newImages, setNewImages] = useState<string[]>([])
  const [primaryImageIndex, setPrimaryImageIndex] = useState(0)
  const [offspring, setOffspring] = useState<OffspringItem[]>(plant.offspring || [])
  const [newOffspring, setNewOffspring] = useState<OffspringItem>({ type: "pup", size: "" })
  const [datePlantedOpen, setDatePlantedOpen] = useState(false)
  const [lastWateredOpen, setLastWateredOpen] = useState(false)
  const [purchaseDateOpen, setPurchaseDateOpen] = useState(false)

  const [formData, setFormData] = useState({
    name: plant.name,
    accession: plant.accession ?? "",
    species: plant.species,
    category: plant.category,
    location: plant.location,
    sunlight: plant.sunlight,
    wateringSchedule: plant.wateringSchedule,
    height: plant.height ?? "",
    width: plant.width ?? "",
    source: plant.source,
    purchasePrice: ledgerAmountToDisplayInputString(plant.purchasePrice, preferences.currency, moneyFx),
    marketValue: ledgerAmountToDisplayInputString(plant.marketValue, preferences.currency, moneyFx),
    status: plant.status,
    lastWatered: plant.lastWatered,
    datePlanted: plant.datePlanted ?? "",
    purchaseDate: plant.purchaseDate ?? "",
    forSale: plant.forSale ?? false,
    saleVisibility: (plant.saleVisibility ?? "friends") as "friends" | "everyone",
    gardenId: plant.gardenId || GARDEN_NONE,
  })

  useEffect(() => {
    if (!open || !user?.id) return
    fetch("/api/tier-limits", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => {
        const tiers = Array.isArray(data.tiers) ? data.tiers : []
        const planId = user.plan ?? "free"
        const tier = tiers.find((t: { id: string; maxImagesPerPlant?: number }) => t.id === planId) ?? tiers[0]
        const limit = tier?.maxImagesPerPlant
        setMaxImagesPerPlant(typeof limit === "number" && limit >= 0 ? limit : null)
      })
      .catch(() => setMaxImagesPerPlant(null))
  }, [open, user?.id, user?.plan])

  const existingImages = useMemo(
    () => (plant.images && plant.images.length > 0 ? plant.images : []),
    [plant.images, plant.id]
  )

  const previewImages = useMemo(
    () => [...existingImages, ...newImages],
    [existingImages, newImages]
  )

  useEffect(() => {
    if (open) {
      setFormData({
        name: plant.name,
        accession: plant.accession ?? "",
        species: plant.species,
        category: plant.category,
        location: plant.location,
        sunlight: plant.sunlight,
        wateringSchedule: plant.wateringSchedule,
        height: plant.height ?? "",
        width: plant.width ?? "",
        source: plant.source,
        purchasePrice: ledgerAmountToDisplayInputString(plant.purchasePrice, preferences.currency, moneyFx),
        marketValue: ledgerAmountToDisplayInputString(plant.marketValue, preferences.currency, moneyFx),
        status: plant.status,
        lastWatered: plant.lastWatered,
        datePlanted: plant.datePlanted ?? "",
        purchaseDate: plant.purchaseDate ?? "",
        forSale: plant.forSale ?? false,
        saleVisibility: (plant.saleVisibility ?? "friends") as "friends" | "everyone",
        gardenId: plant.gardenId || GARDEN_NONE,
      })
      setOffspring(plant.offspring || [])
      setNewImages([])
      const ex = plant.images && plant.images.length > 0 ? plant.images : []
      const len = ex.length
      const p = plant.primaryImageIndex ?? 0
      setPrimaryImageIndex(len === 0 ? 0 : Math.min(Math.max(0, p), len - 1))
    }
  }, [open, plant, preferences.currency, moneyFx])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    const existingCount = plant.images?.length ?? 0
    const cap = maxImagesPerPlant != null ? Math.max(0, maxImagesPerPlant - existingCount) : 999
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const reader = new FileReader()
      reader.onload = (event) => {
        if (!event.target?.result) return
        setNewImages((prev) => {
          if (prev.length >= cap) return prev
          return [...prev, event.target!.result as string]
        })
      }
      reader.readAsDataURL(file)
    }
    e.target.value = ""
  }

  const removeNewImage = (index: number) => {
    const exLen = plant.images?.length ?? 0
    const removedGlobal = exLen + index
    const nextNew = newImages.filter((_, i) => i !== index)
    const L = exLen + nextNew.length
    setNewImages(nextNew)
    setPrimaryImageIndex((p) => {
      if (L === 0) return 0
      if (p < removedGlobal) return p
      if (p > removedGlobal) return p - 1
      return Math.min(p, L - 1)
    })
  }

  const addOffspring = () => {
    if (newOffspring.size.trim()) {
      setOffspring((prev) => [...prev, newOffspring])
      setNewOffspring({ type: offshootTypes[0]?.id ?? "pup", size: "" })
    }
  }

  const removeOffspring = (index: number) => {
    setOffspring((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const widthTrimmed = formData.width?.trim() ?? ""
    if (widthTrimmed && heightStringToCm(widthTrimmed) === null) {
      alert("Width must be a valid measurement (e.g. 45 cm or 18 in)")
      return
    }
    setLoading(true)

    try {
      // Merge existing images with newly uploaded ones
      const ex = plant.images && plant.images.length > 0 ? plant.images : []
      const updatedImages = newImages.length > 0 ? [...ex, ...newImages] : ex
      const primarySafe =
        updatedImages.length === 0
          ? 0
          : Math.min(Math.max(0, primaryImageIndex), updatedImages.length - 1)

      const ppTrim = formData.purchasePrice.trim()
      const mvTrim = formData.marketValue.trim()
      const ppParsed = ppTrim ? parseFloat(ppTrim.replace(",", ".")) : NaN
      const mvParsed = mvTrim ? parseFloat(mvTrim.replace(",", ".")) : NaN
      const purchasePrice =
        ppTrim === "" ? plant.purchasePrice : Number.isNaN(ppParsed) ? plant.purchasePrice : convertDisplayAmountToLedger(ppParsed, preferences.currency, moneyFx)
      const marketValue =
        mvTrim === "" ? plant.marketValue : Number.isNaN(mvParsed) ? plant.marketValue : convertDisplayAmountToLedger(mvParsed, preferences.currency, moneyFx)

      const updates = {
        ...formData,
        purchasePrice,
        marketValue,
        forSale: !!formData.forSale,
        saleVisibility: formData.saleVisibility ?? "friends",
        gardenId: formData.gardenId === GARDEN_NONE ? null : formData.gardenId,
        images: updatedImages,
        primaryImageIndex: primarySafe,
        offspring,
      }

      const response = await fetch("/api/plants/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          id: plant.id,
          userId: plant.userId,
          updates,
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        const msg =
          typeof data?.error === "string" && data.error.trim()
            ? data.error.trim()
            : response.status === 401
              ? "Session expired. Sign in again."
              : "Failed to update plant"
        throw new Error(msg)
      }
      onUpdate(data.plant)
      setOpen(false)
    } catch (error) {
      console.error("Error updating plant:", error)
      alert(error instanceof Error ? error.message : "Failed to update plant. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 bg-transparent">
          <Edit2 className="h-4 w-4" />
          <span className="hidden sm:inline">Edit</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Plant Details</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info - matches Add Plant: Name, Species, Category, Status */}
          <div className="space-y-4">
            <h3 className="font-medium text-foreground">Basic Information</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name" className="text-foreground">Plant Name</Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Cherry Tomato"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="accession" className="text-foreground">Accession / stock #</Label>
                <Input
                  id="accession"
                  name="accession"
                  value={formData.accession}
                  onChange={handleInputChange}
                  placeholder="e.g. GT-0042 (unique in your account)"
                  className="border-border bg-background font-mono text-sm text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="species" className="text-foreground">Species</Label>
                <Select value={formData.species} onValueChange={(value) => handleSelectChange("species", value)}>
                  <SelectTrigger id="species" className="border-border bg-background text-foreground">
                    <SelectValue placeholder="Select species" />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-card text-foreground">
                    {species.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="category" className="text-foreground">Category</Label>
                <Select value={formData.category} onValueChange={(value) => handleSelectChange("category", value)}>
                  <SelectTrigger className="border-border bg-background text-foreground">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-card text-foreground">
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="status" className="text-foreground">Status</Label>
                <Select value={formData.status} onValueChange={(value) => handleSelectChange("status", value)}>
                  <SelectTrigger className="border-border bg-background text-foreground">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-card text-foreground">
                    {statuses.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="gardenId" className="text-foreground">Garden</Label>
                <Select value={formData.gardenId} onValueChange={(value) => handleSelectChange("gardenId", value)}>
                  <SelectTrigger id="gardenId" className="border-border bg-background text-foreground">
                    <SelectValue placeholder="Select garden" />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-card text-foreground">
                    <SelectItem value={GARDEN_NONE}>No garden</SelectItem>
                    {gardens.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Growing Conditions - matches Add Plant: Location, Height, Sunlight, Watering, Date Planted, Last Watered */}
          <div className="space-y-4">
            <h3 className="font-medium text-foreground">Growing Conditions</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="location" className="text-foreground">Location</Label>
                <Input
                  id="location"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="e.g. Raised Bed A"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="height" className="text-foreground">Current Height</Label>
                <Input
                  id="height"
                  name="height"
                  value={formData.height}
                  onChange={handleInputChange}
                  placeholder={getHeightPlaceholder(preferences.unit)}
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="width" className="text-foreground">Width / Spread</Label>
                <Input
                  id="width"
                  name="width"
                  value={formData.width}
                  onChange={handleInputChange}
                  placeholder={getHeightPlaceholder(preferences.unit)}
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="sunlight" className="text-foreground">Sunlight</Label>
                <Select value={formData.sunlight} onValueChange={(value) => handleSelectChange("sunlight", value)}>
                  <SelectTrigger id="sunlight" className="border-border bg-background text-foreground">
                    <SelectValue placeholder="Select sunlight" />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-card text-foreground">
                    {sunlight.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="wateringSchedule" className="text-foreground">Watering Schedule</Label>
                <Input
                  id="wateringSchedule"
                  name="wateringSchedule"
                  value={formData.wateringSchedule}
                  onChange={handleInputChange}
                  placeholder="e.g. Every 2 days"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="datePlanted" className="text-foreground">Date Planted</Label>
                <Popover open={datePlantedOpen} onOpenChange={setDatePlantedOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="datePlanted"
                      type="button"
                      variant="outline"
                      className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.datePlanted
                        ? format(new Date(formData.datePlanted), "MMM d, yyyy")
                        : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.datePlanted ? new Date(formData.datePlanted) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          setFormData((p) => ({ ...p, datePlanted: format(date, "yyyy-MM-dd") }))
                          setDatePlantedOpen(false)
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <Label htmlFor="lastWatered" className="text-foreground">Last Watered</Label>
                <Popover open={lastWateredOpen} onOpenChange={setLastWateredOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="lastWatered"
                      type="button"
                      variant="outline"
                      className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.lastWatered
                        ? format(new Date(formData.lastWatered), "MMM d, yyyy")
                        : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.lastWatered ? new Date(formData.lastWatered) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          setFormData((p) => ({ ...p, lastWatered: format(date, "yyyy-MM-dd") }))
                          setLastWateredOpen(false)
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>

          {/* Acquisition Info - matches Add Plant */}
          <div className="space-y-3 rounded-lg border border-border bg-secondary/20 p-3">
            <h3 className="font-medium text-foreground">Acquisition Information</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="source" className="text-foreground">Source</Label>
                <Input
                  id="source"
                  name="source"
                  value={formData.source}
                  onChange={handleInputChange}
                  placeholder="e.g. Local nursery"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="purchaseDate" className="text-foreground">Purchase Date</Label>
                <Popover open={purchaseDateOpen} onOpenChange={setPurchaseDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="purchaseDate"
                      type="button"
                      variant="outline"
                      className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.purchaseDate
                        ? format(new Date(formData.purchaseDate), "MMM d, yyyy")
                        : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.purchaseDate ? new Date(formData.purchaseDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          setFormData((p) => ({ ...p, purchaseDate: format(date, "yyyy-MM-dd") }))
                          setPurchaseDateOpen(false)
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <Label htmlFor="purchasePrice" className="text-foreground">Purchase Price ({getCurrencySymbol(preferences.currency)})</Label>
                <Input
                  id="purchasePrice"
                  name="purchasePrice"
                  type="number"
                  step="0.01"
                  value={formData.purchasePrice}
                  onChange={handleInputChange}
                  placeholder="0.00"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="marketValue" className="text-foreground">Current Market Value ({getCurrencySymbol(preferences.currency)})</Label>
                <Input
                  id="marketValue"
                  name="marketValue"
                  type="number"
                  step="0.01"
                  value={formData.marketValue}
                  onChange={handleInputChange}
                  placeholder="0.00"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="forSale"
                  checked={!!formData.forSale}
                  onChange={(e) => setFormData((prev) => ({ ...prev, forSale: e.target.checked }))}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="forSale" className="text-foreground font-normal cursor-pointer">Mark as ready to sell</Label>
              </div>
              {formData.forSale && (
                <div className="sm:col-span-2 space-y-2">
                  <Label className="text-foreground">Visible to</Label>
                  <Select
                    value={formData.saleVisibility}
                    onValueChange={(value: "friends" | "everyone") =>
                      setFormData((prev) => ({ ...prev, saleVisibility: value }))
                    }
                  >
                    <SelectTrigger className="border-border bg-background text-foreground w-full max-w-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-border bg-card text-foreground">
                      <SelectItem value="friends">Friends only</SelectItem>
                      <SelectItem value="everyone">Everyone</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Photos — existing + new; choose dashboard image when 2+ */}
          <div className="space-y-4">
            <h3 className="font-medium text-foreground">Plant Photos</h3>
            <div className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Label htmlFor="edit-plant-photos" className="text-foreground">
                  Add New Photos
                </Label>
                <input
                  id="edit-plant-photos"
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
                <label
                  htmlFor="edit-plant-photos"
                  className="inline-flex h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium cursor-pointer hover:bg-accent hover:text-accent-foreground"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  Choose files to add
                </label>
              </div>
              {previewImages.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {previewImages.length > 1
                    ? "Select which photo appears on your dashboard and as the main image."
                    : "Add another photo to choose a different dashboard image."}
                </p>
              )}
              {previewImages.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-3">
                  {previewImages.map((img, i) => {
                    const isNew = i >= existingImages.length
                    const newIdx = i - existingImages.length
                    return (
                      <div
                        key={`${i}-${isNew ? "n" : "e"}-${img.slice(0, 48)}`}
                        className="relative aspect-square overflow-hidden rounded-lg bg-secondary"
                      >
                        <img src={img || "/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                        {isNew && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute right-1 top-1 z-10 h-6 w-6"
                            onClick={() => removeNewImage(newIdx)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        )}
                        {previewImages.length > 1 && (
                          <label className="absolute bottom-0 left-0 right-0 z-10 flex cursor-pointer items-center gap-2 bg-foreground/70 px-2 py-1.5 text-xs text-background">
                            <input
                              type="radio"
                              name={`edit-plant-dashboard-${plant.id}`}
                              className="h-3.5 w-3.5 shrink-0"
                              checked={primaryImageIndex === i}
                              onChange={() => setPrimaryImageIndex(i)}
                            />
                            <span>Dashboard</span>
                          </label>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Offspring - matches Add Plant */}
          <div className="space-y-3 rounded-lg border border-border bg-secondary/20 p-3">
            <h3 className="font-medium text-foreground">Off-shoots, Suckers, or Pups</h3>
            <div className="space-y-2">
              {offspring.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2 rounded-lg bg-secondary/30 p-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {item.type}
                      </Badge>
                      <span className="text-sm font-medium">{item.size}</span>
                    </div>
                    {item.notes && <p className="mt-1 text-xs text-muted-foreground">{item.notes}</p>}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeOffspring(idx)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}

              <div className="space-y-2 rounded-lg border border-border p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Select value={newOffspring.type} onValueChange={(value) => setNewOffspring({ ...newOffspring, type: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {offshootTypes.map((o) => (
                        <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder={`Size (${getSizePlaceholder(preferences.unit)})`}
                    value={newOffspring.size}
                    onChange={(e) => setNewOffspring({ ...newOffspring, size: e.target.value })}
                  />
                </div>
                <Input
                  placeholder="Notes (optional)"
                  value={newOffspring.notes || ""}
                  onChange={(e) => setNewOffspring({ ...newOffspring, notes: e.target.value })}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addOffspring}
                  className="w-full bg-transparent"
                >
                  Add Offspring
                </Button>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

"use client"

import React, { useState, useEffect, useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Plus, Upload, X, Loader2, CalendarIcon } from "lucide-react"
import { format } from "date-fns"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { Plant, Offspring } from "@/components/plant-card"
import { Badge } from "@/components/ui/badge"
import { UpgradePlanDialog } from "@/components/upgrade-plan-dialog"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import { getHeightPlaceholder, getSizePlaceholder, getCurrencySymbol, heightStringToCm } from "@/lib/format-units"
import { convertDisplayAmountToLedger } from "@/lib/fx"
import { singleNoteRecord } from "@/lib/plant-notes-records"

interface AddPlantDialogProps {
  /** Called with the created plant from the server (full Plant) or with new plant data when API didn't return one. */
  onAdd: (plant: Plant | Omit<Plant, "id" | "userId">) => void
  /** Garden to add the plant to (used when saving to API and for optimistic update) */
  defaultGardenId?: string
}

interface OffspringItem {
  type: string
  size: string
  notes?: string
}

/** POST /api/plants/save only returns 403 for plan limit, so any 403 here means show upgrade dialog. */
function isPlanLimitError(status: number): boolean {
  return status === 403
}

export function AddPlantDialog({ onAdd, defaultGardenId = "1" }: AddPlantDialogProps) {
  const router = useRouter()
  const { user } = useAuth()
  const { preferences, moneyFx } = usePreferences()
  const { categories, statuses, sunlight, offshootTypes, species } = useSiteData()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false)
  const [maxImagesPerPlant, setMaxImagesPerPlant] = useState<number | null>(null)
  const [maxPlantsLimit, setMaxPlantsLimit] = useState<number | null>(null)
  const [currentPlantCount, setCurrentPlantCount] = useState<number | null>(null)
  const [uploadedImages, setUploadedImages] = useState<string[]>([])
  const [offspring, setOffspring] = useState<OffspringItem[]>([])
  const [newOffspring, setNewOffspring] = useState<OffspringItem>({ type: "pup", size: "" })
  const [datePlantedOpen, setDatePlantedOpen] = useState(false)
  const [lastWateredOpen, setLastWateredOpen] = useState(false)
  const [purchaseDateOpen, setPurchaseDateOpen] = useState(false)

  const today = new Date().toISOString().split("T")[0]
  const [formData, setFormData] = useState({
    name: "",
    species: "",
    category: "",
    location: "",
    sunlight: "",
    wateringSchedule: "",
    height: "",
    width: "",
    datePlanted: "",
    lastWatered: today,
    status: "",
    notes: "",
    source: "",
    purchaseDate: "",
    purchasePrice: "",
    marketValue: "",
    forSale: false,
    saleVisibility: "friends" as "friends" | "everyone",
  })
  const [widthError, setWidthError] = useState<string | null>(null)
  const photoFileInputRef = useRef<HTMLInputElement>(null)

  const loadLimitAndCount = useCallback(() => {
    if (!user?.id) return
    fetch("/api/tier-limits", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => {
        const tiers = Array.isArray(data.tiers) ? data.tiers : []
        const planId = user.plan ?? "free"
        const tier = tiers.find((t: { id: string; maxImagesPerPlant?: number; maxPlants?: number }) => t.id === planId) ?? tiers[0]
        const imgLimit = tier?.maxImagesPerPlant
        const plantLimit = tier?.maxPlants
        setMaxImagesPerPlant(typeof imgLimit === "number" && imgLimit >= 0 ? imgLimit : null)
        setMaxPlantsLimit(typeof plantLimit === "number" && plantLimit >= 0 ? plantLimit : null)
      })
      .catch(() => {
        setMaxImagesPerPlant(null)
        setMaxPlantsLimit(null)
      })
    fetch("/api/plants", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data?.plants) ? data.plants : []
        setCurrentPlantCount(list.length)
      })
      .catch(() => setCurrentPlantCount(null))
  }, [user?.id, user?.plan])

  useEffect(() => {
    if (open && user?.id) loadLimitAndCount()
  }, [open, user?.id, loadLimitAndCount])

  const handleAddPlantClick = useCallback(async () => {
    if (!user?.id) return
    try {
      const [tiersRes, plantsRes] = await Promise.all([
        fetch("/api/tier-limits", { credentials: "same-origin" }),
        fetch("/api/plants", { credentials: "same-origin" }),
      ])
      const tiersData = await tiersRes.json()
      const plantsData = await plantsRes.json()
      const tiers = Array.isArray(tiersData.tiers) ? tiersData.tiers : []
      const planId = user.plan ?? "free"
      const tier = tiers.find((t: { id: string; maxPlants?: number }) => t.id === planId) ?? tiers[0]
      const maxPlants = typeof tier?.maxPlants === "number" && tier.maxPlants >= 0 ? tier.maxPlants : -1
      const count = Array.isArray(plantsData?.plants) ? plantsData.plants.length : 0
      if (maxPlants >= 0 && count >= maxPlants) {
        setUpgradeDialogOpen(true)
      } else {
        setOpen(true)
        loadLimitAndCount()
      }
    } catch {
      setOpen(true)
      loadLimitAndCount()
    }
  }, [user?.id, user?.plan, loadLimitAndCount])

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    const cap = maxImagesPerPlant != null ? maxImagesPerPlant : 999
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const reader = new FileReader()
      reader.onload = (event) => {
        if (!event.target?.result) return
        setUploadedImages((prev) => {
          if (prev.length >= cap) return prev
          return [...prev, event.target!.result as string]
        })
      }
      reader.readAsDataURL(file)
    }
    e.target.value = ""
  }

  const removeImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index))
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

    if (
      typeof maxPlantsLimit === "number" &&
      maxPlantsLimit >= 0 &&
      typeof currentPlantCount === "number" &&
      currentPlantCount >= maxPlantsLimit
    ) {
      setOpen(false)
      setTimeout(() => setUpgradeDialogOpen(true), 100)
      return
    }

    const widthTrimmed = formData.width?.trim() ?? ""
    if (widthTrimmed && heightStringToCm(widthTrimmed) === null) {
      setWidthError("Width must be a valid measurement (e.g. 45 cm or 18 in)")
      return
    }
    setWidthError(null)

    const images = uploadedImages.length > 0 ? uploadedImages : ["/images/tomato.jpg"]
    const todayStr = new Date().toISOString().split("T")[0]
    const { notes: firstNoteDraft, ...formRest } = formData
    const planted = formRest.datePlanted?.trim() || todayStr
    const newPlant: Omit<Plant, "id" | "userId"> = {
      ...formRest,
      gardenId: defaultGardenId,
      images,
      status: formRest.status || (statuses.length ? statuses[0].id : "growing"),
      datePlanted: planted,
      lastWatered: formRest.lastWatered?.trim() || todayStr,
      purchaseDate: formRest.purchaseDate?.trim() || undefined,
      purchasePrice: (() => {
        const t = formRest.purchasePrice.trim()
        if (!t) return undefined
        const n = parseFloat(t.replace(",", "."))
        return Number.isNaN(n) ? undefined : convertDisplayAmountToLedger(n, preferences.currency, moneyFx)
      })(),
      marketValue: (() => {
        const t = formRest.marketValue.trim()
        if (!t) return undefined
        const n = parseFloat(t.replace(",", "."))
        return Number.isNaN(n) ? undefined : convertDisplayAmountToLedger(n, preferences.currency, moneyFx)
      })(),
      forSale: !!formRest.forSale,
      saleVisibility: formRest.forSale ? formRest.saleVisibility : undefined,
      offspring: offspring.length > 0 ? offspring : undefined,
      notesRecords: singleNoteRecord(firstNoteDraft, planted.slice(0, 10)),
    }

    try {
      setLoading(true)
      
      const plant = {
        id: String(Date.now()),
        userId: user!.id,
        gardenId: defaultGardenId,
        ...newPlant,
        status: newPlant.status || (statuses.length ? statuses[0].id : "growing"),
        lastWatered: newPlant.lastWatered || todayStr,
        saleVisibility: newPlant.forSale ? (newPlant.saleVisibility ?? "friends") : undefined,
      }

      const res = await fetch("/api/plants/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ plant }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const errMsg = (data?.error as string) || ""
        const isPlanLimit = isPlanLimitError(res.status)
        if (isPlanLimit) {
          setOpen(false)
          setTimeout(() => setUpgradeDialogOpen(true), 100)
        } else {
          alert(errMsg || "Failed to save plant. Please try again.")
        }
        return
      }

      // Call the parent handler with the plant returned from the server (so id and data are from DB)
      const created = data?.plant
      if (created && typeof created.id === "string") {
        onAdd(created as Plant)
      } else {
        onAdd(newPlant)
      }

      // Reset form
      const todayReset = new Date().toISOString().split("T")[0]
      setFormData({
        name: "",
        species: "",
        category: "",
        location: "",
        sunlight: "",
        wateringSchedule: "",
        height: "",
        width: "",
        datePlanted: "",
        lastWatered: todayReset,
        status: "",
        notes: "",
        source: "",
        purchaseDate: "",
        purchasePrice: "",
        marketValue: "",
        forSale: false,
        saleVisibility: "friends",
      })
      setWidthError(null)
      setUploadedImages([])
      setOffspring([])
      setOpen(false)
    } catch (error) {
      console.error("Error adding plant:", error)
      alert("Failed to add plant. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant="secondary" className="gap-2" onClick={handleAddPlantClick}>
        <Plus className="h-4 w-4" />
        Add Plant
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card text-foreground sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl text-foreground">Add New Plant</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Plant Photos Section — use sr-only + programmatic click: display:none file inputs often won't open the picker inside dialogs (browser security). */}
          <div className="space-y-2">
            <Label className="text-foreground font-medium">Plant Photos (Multiple)</Label>
            <input
              ref={photoFileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageUpload}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              disabled={maxImagesPerPlant != null && uploadedImages.length >= maxImagesPerPlant}
            />
            <div className="rounded-lg border-2 border-dashed border-border bg-secondary/30 px-6 py-8">
              <button
                type="button"
                disabled={maxImagesPerPlant != null && uploadedImages.length >= maxImagesPerPlant}
                onClick={() => photoFileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-md py-4 text-center outline-none transition-colors hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                aria-label="Choose photos to upload"
              >
                <Upload className="h-8 w-8 text-muted-foreground" aria-hidden />
                <span className="text-sm font-medium text-primary">Click to upload photos</span>
              </button>
              {maxImagesPerPlant != null && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Max {maxImagesPerPlant} image{maxImagesPerPlant !== 1 ? "s" : ""} per plant on your plan.
                </p>
              )}
            </div>
            {uploadedImages.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {uploadedImages.map((img, idx) => (
                  <div key={idx} className="relative aspect-square overflow-hidden rounded-lg border border-border">
                    <img src={img || "/placeholder.svg"} alt={`Upload ${idx}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="absolute right-1 top-1 rounded-full bg-destructive p-1 text-white hover:bg-destructive/90"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Basic Info Section */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-foreground">
                Plant Name
              </Label>
              <Input
                id="name"
                required
                placeholder="e.g. Cherry Tomato"
                value={formData.name}
                onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="species" className="text-foreground">
                Species
              </Label>
              <Select
                value={formData.species}
                onValueChange={(val) => setFormData((p) => ({ ...p, species: val }))}
              >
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
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-foreground">Category</Label>
              <Select
                value={formData.category}
                onValueChange={(val) => setFormData((p) => ({ ...p, category: val }))}
                required
              >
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
            <div className="space-y-2">
              <Label htmlFor="location" className="text-foreground">
                Location
              </Label>
              <Input
                id="location"
                required
                placeholder="e.g. Raised Bed A"
                value={formData.location}
                onChange={(e) => setFormData((p) => ({ ...p, location: e.target.value }))}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-foreground">Sunlight</Label>
              <Select
                value={formData.sunlight}
                onValueChange={(val) => setFormData((p) => ({ ...p, sunlight: val }))}
                required
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue placeholder="Select sunlight" />
                </SelectTrigger>
                <SelectContent className="border-border bg-card text-foreground">
                  {sunlight.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="watering" className="text-foreground">
                Watering Schedule
              </Label>
              <Input
                id="watering"
                required
                placeholder="e.g. Every 2 days"
                value={formData.wateringSchedule}
                onChange={(e) => setFormData((p) => ({ ...p, wateringSchedule: e.target.value }))}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-foreground">Status</Label>
              <Select
                value={formData.status || (statuses[0]?.id ?? "")}
                onValueChange={(val) => setFormData((p) => ({ ...p, status: val }))}
              >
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
            <div className="space-y-2">
              <Label htmlFor="height" className="text-foreground">
                Current Height
              </Label>
              <Input
                id="height"
                placeholder={getHeightPlaceholder(preferences.unit)}
                value={formData.height}
                onChange={(e) => setFormData((p) => ({ ...p, height: e.target.value }))}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="width" className="text-foreground">
                Width / Spread
              </Label>
              <Input
                id="width"
                placeholder={getHeightPlaceholder(preferences.unit)}
                value={formData.width}
                onChange={(e) => {
                  setFormData((p) => ({ ...p, width: e.target.value }))
                  if (widthError) setWidthError(null)
                }}
                className={`border-border bg-background text-foreground placeholder:text-muted-foreground ${widthError ? "border-destructive" : ""}`}
              />
              {widthError && (
                <p className="text-xs text-destructive">{widthError}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="datePlanted" className="text-foreground">
                Date Planted
              </Label>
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
            <div className="space-y-2">
              <Label htmlFor="lastWatered" className="text-foreground">
                Last Watered
              </Label>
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

          {/* Acquisition Info Section */}
          <div className="space-y-3 rounded-lg border border-border bg-secondary/20 p-3">
            <h3 className="font-medium text-foreground">Acquisition Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="source" className="text-foreground">
                  Source
                </Label>
                <Input
                  id="source"
                  placeholder="e.g. Local nursery, Garden center"
                  value={formData.source}
                  onChange={(e) => setFormData((p) => ({ ...p, source: e.target.value }))}
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchaseDate" className="text-foreground">
                  Purchase Date
                </Label>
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
              <div className="space-y-2">
                <Label htmlFor="purchasePrice" className="text-foreground">
                  Purchase Price ({getCurrencySymbol(preferences.currency)})
                </Label>
                <Input
                  id="purchasePrice"
                  type="number"
                  step="0.01"
                  placeholder="e.g. 12.99"
                  value={formData.purchasePrice}
                  onChange={(e) => setFormData((p) => ({ ...p, purchasePrice: e.target.value }))}
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="marketValue" className="text-foreground">
                  Current Market Value ({getCurrencySymbol(preferences.currency)})
                </Label>
                <Input
                  id="marketValue"
                  type="number"
                  step="0.01"
                  placeholder="e.g. 18.50"
                  value={formData.marketValue}
                  onChange={(e) => setFormData((p) => ({ ...p, marketValue: e.target.value }))}
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="forSale"
                  checked={!!formData.forSale}
                  onChange={(e) => setFormData((p) => ({ ...p, forSale: e.target.checked }))}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="forSale" className="text-foreground font-normal cursor-pointer">Mark as ready to sell</Label>
              </div>
              {formData.forSale && (
                <div className="col-span-2 space-y-2">
                  <Label className="text-foreground">Visible to</Label>
                  <Select
                    value={formData.saleVisibility}
                    onValueChange={(val: "friends" | "everyone") => setFormData((p) => ({ ...p, saleVisibility: val }))}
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

          {/* Offspring Section */}
          <div className="space-y-3 rounded-lg border border-border bg-secondary/20 p-3">
            <h3 className="font-medium text-foreground">Off-shoots, Suckers, or Pups</h3>
            <div className="grid grid-cols-3 gap-2">
              <Select value={newOffspring.type} onValueChange={(val) => setNewOffspring((p) => ({ ...p, type: val as any }))}>
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-card text-foreground">
                  {offshootTypes.map((o) => (
                    <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder={`Size (${getSizePlaceholder(preferences.unit)})`}
                value={newOffspring.size}
                onChange={(e) => setNewOffspring((p) => ({ ...p, size: e.target.value }))}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground"
              />
              <Button
                type="button"
                onClick={addOffspring}
                variant="outline"
                className="border-border text-foreground hover:bg-muted bg-transparent"
              >
                Add
              </Button>
            </div>
            <Input
              placeholder="Notes about this offspring (optional)"
              value={newOffspring.notes || ""}
              onChange={(e) => setNewOffspring((p) => ({ ...p, notes: e.target.value }))}
              className="border-border bg-background text-foreground placeholder:text-muted-foreground"
            />
            {offspring.length > 0 && (
              <div className="space-y-2">
                {offspring.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded bg-background/50 p-2">
                    <div className="flex flex-1 items-center gap-2">
                      <Badge variant="outline">{item.type}</Badge>
                      <span className="text-sm">{item.size}</span>
                      {item.notes && <span className="text-xs text-muted-foreground">{item.notes}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeOffspring(idx)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes" className="text-foreground">
              Note <span className="font-normal text-muted-foreground">(optional, dated)</span>
            </Label>
            <Textarea
              id="notes"
              placeholder="Saved as one dated note using the date planted above (or today if empty)…"
              value={formData.notes}
              onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
              className="min-h-[80px] border-border bg-background text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
              className="border-border text-foreground hover:bg-muted"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="bg-primary text-primary-foreground hover:bg-primary/90">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Plant"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
      <UpgradePlanDialog
        open={upgradeDialogOpen}
        onOpenChange={setUpgradeDialogOpen}
        onUpgrade={() => router.push("/upgrade")}
      />
    </>
  )
}

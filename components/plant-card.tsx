"use client"

import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Droplets, Sun, MapPin, Ruler, CalendarPlus } from "lucide-react"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import { formatHeight } from "@/lib/format-units"

export interface Offspring {
  /** Offshoot type id (e.g. offshoot, sucker, pup or custom from Plant config) */
  type: string
  size: string
  notes?: string
}

export interface PlantEvent {
  type: string
  date: string
  number?: number
  loggedAt: string
}

export interface Plant {
  id: string
  userId: string
  /** Which garden this plant belongs to; omitted or "1" for legacy single-garden */
  gardenId?: string
  name: string
  species: string
  images: string[]
  /** 0-based index of image to show on dashboard; default 0 */
  primaryImageIndex?: number
  status: string
  location: string
  datePlanted: string
  lastWatered: string
  wateringSchedule: string
  sunlight: string
  height: string
  width: string
  category: string
  source?: string
  purchaseDate?: string
  purchasePrice?: number
  marketValue?: number
  forSale?: boolean
  /** When forSale is true: "friends" = only friends see listing; "everyone" = all users see it */
  saleVisibility?: "friends" | "everyone"
  offspring?: Offspring[]
  events?: PlantEvent[]
  /** Uploaded documents (e.g. PDFs, receipts) stored as data URLs or links */
  documents?: { id: string; name: string; url: string; date?: string }[]
  /** Height over time for growth chart (cm) */
  growthRecords?: { date: string; heightCm: number; note?: string }[]
  /** Flowering events over time (count = number of flowers/blooms if noted) */
  floweringRecords?: { date: string; count?: number; note?: string }[]
  /** New leaf sprout events over time (count = number of new leaves if noted) */
  leafSproutRecords?: { date: string; count?: number; note?: string }[]
  /** List of note entries (date + content) for the detail page */
  notesRecords?: { id: string; date: string; content: string }[]
  /** List of images with upload date (for Photos table); derived from DB images column */
  imageRecords?: { url: string; uploadedAt: string; note?: string }[]
  /** Per-user unique stock/accession label */
  accession?: string
  germinatedFromSeedBankEntryId?: string
  vegetativeParentPlantId?: string
  vegetativeOffshootTypeId?: string
  vegetatedDetachedAt?: string
  clonalLineageRootPlantId?: string
}

const statusStyles: Record<string, string> = {
  thriving: "bg-chart-1/15 text-chart-1 border-chart-1/30",
  healthy: "bg-primary/15 text-primary border-primary/30",
  growing: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  "needs-attention": "bg-chart-5/15 text-chart-5 border-chart-5/30",
}

interface PlantCardProps {
  plant: Plant
  onClick: (plant: Plant) => void
  onLogEvent?: (plant: Plant) => void
}

export function PlantCard({ plant, onClick, onLogEvent }: PlantCardProps) {
  const { preferences } = usePreferences()
  const { statuses } = useSiteData()
  const statusLabel = statuses.find((s) => s.id === plant.status)?.label ?? plant.status
  return (
    <Card
      className="group cursor-pointer overflow-hidden border-border bg-card transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
      onClick={() => onClick(plant)}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image
          src={
            plant.images && plant.images.length > 0
              ? plant.images[Math.min(plant.primaryImageIndex ?? 0, plant.images.length - 1)]
              : "/placeholder.svg"
          }
          alt={plant.name}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-110"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <div className="absolute left-3 top-3">
          <Badge variant="outline" className={`border ${statusStyles[plant.status] || "bg-muted text-muted-foreground"}`}>
            {statusLabel}
          </Badge>
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-1">
          {onLogEvent && (
            <Button
              variant="secondary"
              size="icon"
              className="h-8 w-8 rounded-full bg-card/90 text-foreground backdrop-blur-sm hover:bg-card shadow-sm"
              onClick={(e) => {
                e.stopPropagation()
                onLogEvent(plant)
              }}
              aria-label="Log plant event"
            >
              <CalendarPlus className="h-4 w-4" />
            </Button>
          )}
          <Badge variant="secondary" className="bg-card/90 text-foreground backdrop-blur-sm">
            {plant.category}
          </Badge>
        </div>
      </div>

      <CardContent className="p-5">
        <div className="mb-3">
          <h3 className="font-heading text-xl text-foreground">{plant.name}</h3>
          <p className="text-sm italic text-muted-foreground">{plant.species}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Droplets className="h-4 w-4 text-chart-3" />
            <span>{plant.wateringSchedule}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sun className="h-4 w-4 text-chart-2" />
            <span>{plant.sunlight}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 text-primary" />
            <span>{plant.location}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Ruler className="h-4 w-4 text-muted-foreground" />
            <span>{formatHeight(plant.height, preferences.unit)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

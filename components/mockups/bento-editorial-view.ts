import { format } from "date-fns"
import type { Plant } from "@/components/plant-card"
import type { PlantDetailDesignMock } from "@/components/mockups/plant-detail-design-mocks"
import { formatCurrency, formatHeight } from "@/lib/format-units"

export type BentoEditorialLineage = {
  clonalRoot: string
  vegetativeParent: string
  offshootSummary: string
}

export type BentoEditorialEvent = { type: string; date: string; detail: string }

export type BentoEditorialView = {
  gardenLabel: string
  name: string
  species: string
  statusLabel: string
  categoryLabel: string
  accession: string
  heroImageSrc: string | null
  wateringSchedule: string
  lastWatered: string
  sunlight: string
  height: string
  width: string
  marketValue: string
  purchasePrice: string
  tasksNearby: { title: string; due: string }[]
  growthSpark: { date: string; label: string; cm: number }[]
  offspring: { type: string; size: string; notes?: string }[]
  source: string
  datePlanted: string
  purchaseDate: string
  forSaleLabel: string
  location: string
  humidityNote: string
  soilNote: string
  potSize: string
  lineage: BentoEditorialLineage
  events: BentoEditorialEvent[]
  /** Shown in “At a glance”; omit row when null */
  lastFedDisplay: string | null
}

export function buildBentoViewFromMock(d: PlantDetailDesignMock): BentoEditorialView {
  return {
    gardenLabel: d.gardenLabel,
    name: d.name,
    species: d.species,
    statusLabel: d.statusLabel,
    categoryLabel: d.categoryLabel,
    accession: d.accession,
    heroImageSrc: null,
    wateringSchedule: d.wateringSchedule,
    lastWatered: d.lastWatered,
    sunlight: d.sunlight,
    height: d.height,
    width: d.width,
    marketValue: d.marketValue,
    purchasePrice: d.purchasePrice,
    tasksNearby: [...d.tasksNearby],
    growthSpark: d.growthSeries.map((p) => ({ date: p.date, label: p.label, cm: p.cm })),
    offspring: d.offspring.map((o) => ({ type: o.type, size: o.size, notes: o.notes })),
    source: d.source,
    datePlanted: d.datePlanted,
    purchaseDate: d.purchaseDate,
    forSaleLabel: d.forSale ? `Yes (${d.saleVisibility})` : "No",
    location: d.location,
    humidityNote: d.humidityNote,
    soilNote: d.soilNote,
    potSize: d.potSize,
    lineage: {
      clonalRoot: d.lineage.clonalRoot,
      vegetativeParent: d.lineage.vegetativeParent,
      offshootSummary: `${d.lineage.offshootType} · detached ${d.lineage.detachedAt}`,
    },
    events: d.events.map((e) => ({ type: e.type, date: e.date, detail: e.detail })),
    lastFedDisplay: d.lastFed,
  }
}

function fmtDate(s: string | undefined) {
  if (!s) return "—"
  try {
    return format(new Date(s), "MMM d, yyyy")
  } catch {
    return s
  }
}

export function buildBentoViewFromPlant(
  plant: Plant,
  opts: {
    statusLabel: string
    categoryLabel: string
    unit: "metric" | "imperial"
    currency: string
    gardenName: string | null
  }
): BentoEditorialView {
  const growth = (plant.growthRecords ?? [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({
      date: r.date,
      label: format(new Date(r.date), "MMM ''yy"),
      cm: r.heightCm,
    }))

  const events: BentoEditorialEvent[] = (plant.events ?? []).map((e) => ({
    type: e.type,
    date: e.date,
    detail: e.number != null ? String(e.number) : "—",
  }))

  const clonal =
    plant.clonalLineageRootPlantId != null && plant.clonalLineageRootPlantId !== ""
      ? `Clonal root plant ID: ${plant.clonalLineageRootPlantId}`
      : "—"
  const parent =
    plant.vegetativeParentPlantId != null && plant.vegetativeParentPlantId !== ""
      ? plant.vegetativeParentPlantId
      : "—"
  const detached = plant.vegetatedDetachedAt ? fmtDate(plant.vegetatedDetachedAt) : "—"
  const offType = plant.vegetativeOffshootTypeId ?? "—"

  return {
    /** Only a real garden name from context; omit generic “Garden 1” style labels. */
    gardenLabel: opts.gardenName?.trim() ?? "",
    name: plant.name,
    species: plant.species,
    statusLabel: opts.statusLabel,
    categoryLabel: opts.categoryLabel,
    accession: plant.accession?.trim() || "—",
    heroImageSrc: plant.images?.length ? plant.images[Math.min(plant.primaryImageIndex ?? 0, plant.images.length - 1)]! : null,
    wateringSchedule: plant.wateringSchedule || "—",
    lastWatered: fmtDate(plant.lastWatered),
    sunlight: plant.sunlight || "—",
    height: formatHeight(plant.height, opts.unit),
    width: formatHeight(plant.width, opts.unit),
    marketValue: formatCurrency(plant.marketValue, opts.currency),
    purchasePrice: formatCurrency(plant.purchasePrice, opts.currency),
    tasksNearby: [],
    growthSpark: growth,
    offspring: plant.offspring ?? [],
    source: plant.source?.trim() || "—",
    datePlanted: fmtDate(plant.datePlanted),
    purchaseDate: fmtDate(plant.purchaseDate),
    forSaleLabel: plant.forSale
      ? `Yes (${plant.saleVisibility === "everyone" ? "everyone" : "friends"})`
      : "No",
    location: plant.location || "—",
    humidityNote: "—",
    soilNote: "—",
    potSize: "—",
    lineage: {
      clonalRoot: clonal,
      vegetativeParent: parent,
      offshootSummary: `${offType} · detached ${detached}`,
    },
    events: events.length ? events : [],
    lastFedDisplay: null,
  }
}

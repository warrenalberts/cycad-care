"use client"

import Image from "next/image"
import {
  Activity,
  ArrowRight,
  Droplets,
  Flower2,
  GitBranch,
  LayoutDashboard,
  Leaf,
  MapPin,
  QrCode,
  Ruler,
  Sun,
  TrendingUp,
} from "lucide-react"
import type { Plant } from "@/components/plant-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { BentoEditorialView } from "@/components/mockups/bento-editorial-view"
import { PlantGrowthChart, PlantEventChart } from "@/components/plant-detail-modal"
import { PlantQrDialog } from "@/components/plant-qr-dialog"
import { cn } from "@/lib/utils"
import { useMemo, useState, type ReactNode } from "react"

const IMG = "/placeholder.svg"

const statusStyles: Record<string, string> = {
  thriving: "bg-chart-1/15 text-chart-1 border-chart-1/30",
  healthy: "bg-primary/15 text-primary border-primary/30",
  growing: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  "needs-attention": "bg-chart-5/15 text-chart-5 border-chart-5/30",
}

function SparkBars({
  values,
  className,
  colorClass = "bg-primary/80",
}: {
  values: number[]
  className?: string
  colorClass?: string
}) {
  const max = Math.max(...values, 1)
  return (
    <div className={cn("flex h-14 items-end gap-0.5", className)}>
      {values.map((v, i) => (
        <div
          key={i}
          className={cn("w-1.5 rounded-t-sm transition-all", colorClass)}
          style={{ height: `${Math.max(8, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  )
}

function MockHeroImage({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-muted/40 ring-1 ring-border/60", className)}>
      <Image src={IMG} alt="" fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" priority />
      <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
    </div>
  )
}

export function BentoEditorialContent({
  view,
  plant,
  onPlantUpdate,
  onLogClick,
  preferences,
  afterQuote,
  appendix,
  editSlot,
  qrMode = "internal",
  onQrClick,
}: {
  view: BentoEditorialView
  plant: Plant | null
  onPlantUpdate?: (p: Plant) => void
  onLogClick: () => void
  preferences: { unit: "metric" | "imperial"; currency: string }
  /** Inserted after the hero / care grid (e.g. lineage section). */
  afterQuote?: ReactNode
  /** Full-width blocks below the main 2-column grid (e.g. notes, gallery, photos). */
  appendix?: ReactNode
  /** Replaces the default disabled Edit control (e.g. EditPlantDialog trigger). */
  editSlot?: ReactNode
  /** `external`: parent owns PlantQrDialog and calls onQrClick to open. */
  qrMode?: "internal" | "external"
  onQrClick?: () => void
}) {
  const [qrOpen, setQrOpen] = useState(false)
  const statusClass = statusStyles[plant?.status ?? ""] ?? "bg-muted/30 text-muted-foreground border-border"
  const growthVals = view.growthSpark.map((p) => p.cm)
  const gallerySrcs =
    plant?.images?.filter(Boolean).slice(0, 3) ?? [null, null, null].map(() => null as string | null)
  const railEvents = useMemo(
    () => [...view.events].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [view.events]
  )

  const grid = (
    <div className="grid gap-8 lg:grid-cols-[1fr_min(320px,34%)]">
      <div className="min-w-0 space-y-6">
        <header className="border-b border-border pb-3">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1 space-y-3">
              {view.gardenLabel.trim() ? (
                <p className="text-xs font-medium uppercase tracking-widest text-primary">{view.gardenLabel}</p>
              ) : null}
              <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{view.name}</h2>
              <p className="max-w-2xl text-lg italic leading-relaxed text-muted-foreground">{view.species}</p>
            </div>
            <div className="flex w-full min-h-0 shrink-0 flex-col items-end gap-2 sm:w-auto sm:gap-0">
              <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:pt-1">
                <Badge variant="outline" className={cn("border", statusClass)}>
                  {view.statusLabel}
                </Badge>
                <Badge variant="secondary">{view.categoryLabel}</Badge>
                {view.accession.trim() && view.accession !== "—" ? (
                  <Badge variant="outline" className="font-mono text-xs">
                    {view.accession}
                  </Badge>
                ) : null}
              </div>
              <div className="mt-0 flex flex-wrap gap-2 sm:mt-auto sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  disabled={!plant}
                  onClick={() => {
                    if (!plant) return
                    if (qrMode === "external") onQrClick?.()
                    else setQrOpen(true)
                  }}
                >
                  <QrCode className="h-4 w-4 shrink-0" /> QR
                </Button>
                <div className="[&_button]:w-full sm:[&_button]:w-auto">
                  {editSlot ?? (
                    <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto" disabled>
                      Edit
                    </Button>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1"
                  disabled={!plant || !onPlantUpdate}
                  onClick={onLogClick}
                >
                  Log <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Button>
              </div>
            </div>
          </div>
        </header>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-7">
            {view.heroImageSrc ? (
              <div className="relative aspect-[16/10] w-full min-h-[200px] overflow-hidden rounded-xl ring-1 ring-border/60">
                <Image
                  src={view.heroImageSrc}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 55vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
              </div>
            ) : (
              <MockHeroImage className="aspect-[16/10] w-full min-h-[200px]" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 md:col-span-5 md:content-start">
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <Droplets className="mb-1 h-4 w-4 text-primary" />
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Water</p>
              <p className="text-sm font-medium leading-snug">{view.wateringSchedule}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Last {view.lastWatered}</p>
            </div>
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <Sun className="mb-1 h-4 w-4 text-chart-2" />
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Light</p>
              <p className="text-sm font-medium leading-snug">{view.sunlight}</p>
            </div>
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <Ruler className="mb-1 h-4 w-4 text-chart-1" />
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Size</p>
              <p className="text-sm font-medium">
                {view.height} · {view.width}
              </p>
            </div>
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <TrendingUp className="mb-1 h-4 w-4 text-primary" />
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Value</p>
              <p className="text-sm font-medium">{view.marketValue}</p>
              <p className="text-[10px] text-muted-foreground">Paid {view.purchasePrice}</p>
            </div>
          </div>
        </div>

        {afterQuote}

        {view.tasksNearby.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {view.tasksNearby.map((t) => (
              <div
                key={t.title}
                className="flex items-center justify-between rounded-lg border border-dashed border-border bg-muted/15 px-3 py-2 text-sm"
              >
                <span className="font-medium">{t.title}</span>
                <Badge variant="outline" className="shrink-0 text-xs">
                  {t.due}
                </Badge>
              </div>
            ))}
          </div>
        )}

        {plant ? (
          <section className="space-y-3">
            <div>
              <h3 className="font-heading text-lg font-semibold">Track over time</h3>
              <p className="text-sm text-muted-foreground">
                Add height, flowering, and new-leaf records — same as on the full plant detail page. Data saves to
                this plant.
              </p>
            </div>
            <div className="grid items-stretch gap-4 lg:grid-cols-3">
              <Card className="flex h-full min-h-0 flex-col border-border">
                <CardHeader className="shrink-0 pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <TrendingUp className="h-4 w-4" />
                    Growth
                  </CardTitle>
                  <CardDescription>Height samples over time</CardDescription>
                </CardHeader>
                <CardContent className="flex min-h-0 flex-1 flex-col pt-0">
                  <PlantGrowthChart plant={plant} preferences={preferences} onUpdate={onPlantUpdate ?? undefined} />
                </CardContent>
              </Card>
              <Card className="flex h-full min-h-0 flex-col border-border">
                <CardHeader className="shrink-0 pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Flower2 className="h-4 w-4" />
                    Flowering
                  </CardTitle>
                  <CardDescription>Log bloom events (count optional)</CardDescription>
                </CardHeader>
                <CardContent className="flex min-h-0 flex-1 flex-col pt-0">
                  <PlantEventChart
                    plant={plant}
                    recordKey="floweringRecords"
                    title="Flowering"
                    lineColor="hsl(var(--chart-1))"
                    onUpdate={onPlantUpdate ?? undefined}
                  />
                </CardContent>
              </Card>
              <Card className="flex h-full min-h-0 flex-col border-border">
                <CardHeader className="shrink-0 pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Leaf className="h-4 w-4" />
                    New leaves
                  </CardTitle>
                  <CardDescription>Leaf sprout events</CardDescription>
                </CardHeader>
                <CardContent className="flex min-h-0 flex-1 flex-col pt-0">
                  <PlantEventChart
                    plant={plant}
                    recordKey="leafSproutRecords"
                    title="New leaves"
                    lineColor="hsl(var(--chart-2))"
                    onUpdate={onPlantUpdate ?? undefined}
                  />
                </CardContent>
              </Card>
            </div>
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            <Card className="border-border lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Growth trajectory (preview)</CardTitle>
                <CardDescription>Select a plant above to add real measurements and see live charts.</CardDescription>
              </CardHeader>
              <CardContent>
                {growthVals.length > 0 ? (
                  <>
                    <SparkBars values={growthVals} className="px-1" />
                    <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
                      {view.growthSpark.map((p) => (
                        <span key={p.date}>{p.label}</span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No preview data.</p>
                )}
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Offspring &amp; pups</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {view.offspring.length === 0 ? (
                  <p className="text-xs text-muted-foreground">None recorded.</p>
                ) : (
                  view.offspring.map((o, i) => (
                    <div key={i} className="rounded-md border border-border/80 bg-secondary/20 p-2 text-sm">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize">
                          {o.type}
                        </Badge>
                        <span className="text-muted-foreground">{o.size}</span>
                      </div>
                      {o.notes && <p className="mt-1 text-xs text-muted-foreground">{o.notes}</p>}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {plant && view.offspring.length > 0 && (
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Offspring &amp; pups</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {view.offspring.map((o, i) => (
                <div key={i} className="rounded-md border border-border/80 bg-secondary/20 p-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize">
                      {o.type}
                    </Badge>
                    <span className="text-muted-foreground">{o.size}</span>
                  </div>
                  {o.notes && <p className="mt-1 text-xs text-muted-foreground">{o.notes}</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Acquisition</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">Source · </span>
                {view.source}
              </p>
              <p>
                <span className="text-muted-foreground">Date planted · </span>
                {view.datePlanted}
              </p>
              <p>
                <span className="text-muted-foreground">Purchased · </span>
                {view.purchaseDate}
              </p>
              <p>
                <span className="text-muted-foreground">Listing · </span>
                {view.forSaleLabel}
              </p>
              <Separator />
              <p className="flex justify-between text-sm">
                <span className="text-muted-foreground">Market value</span>
                <span className="font-medium">{view.marketValue}</span>
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Environment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <MapPin className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" />
                {view.location}
              </p>
              {view.humidityNote !== "—" && <p className="text-muted-foreground">{view.humidityNote}</p>}
              {view.soilNote !== "—" && <p className="text-muted-foreground">{view.soilNote}</p>}
              {view.potSize !== "—" && <p className="text-muted-foreground">{view.potSize}</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        {plant && qrMode === "internal" && (
          <PlantQrDialog
            open={qrOpen}
            onOpenChange={setQrOpen}
            plantId={String(plant.id)}
            plantName={plant.name}
            accession={plant.accession}
          />
        )}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <LayoutDashboard className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              At a glance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Planted</span>
              <span className="text-right text-xs">{view.datePlanted}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Acquired</span>
              <span className="text-right text-xs">{view.purchaseDate}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="shrink-0 text-muted-foreground">From</span>
              <span className="min-w-0 max-w-[65%] truncate text-right text-xs text-foreground" title={view.source}>
                {view.source}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Last watered</span>
              <span className="text-right text-xs">{view.lastWatered}</span>
            </div>
            {view.lastFedDisplay ? (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Last fed</span>
                <span className="text-right text-xs">{view.lastFedDisplay}</span>
              </div>
            ) : null}
            <Separator />
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-muted-foreground">Size</span>
              <span className="text-right">
                {view.height} · {view.width}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-muted-foreground">Market value</span>
              <span className="text-right font-medium text-foreground">{view.marketValue}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <GitBranch className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              Lineage
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">Root · </span>
              {view.lineage.clonalRoot}
            </p>
            <p>
              <span className="font-medium text-foreground">Parent · </span>
              <span className="font-mono">{view.lineage.vegetativeParent}</span>
            </p>
            <p>{view.lineage.offshootSummary}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Activity className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              Recent activity
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-52 space-y-2 overflow-y-auto text-xs">
            {railEvents.length === 0 ? (
              <p className="text-muted-foreground">No events logged on this plant yet.</p>
            ) : (
              railEvents.map((e, i) => (
                <div key={i} className="border-b border-border/50 pb-2 last:border-0 last:pb-0">
                  <p className="font-medium text-foreground">{e.type}</p>
                  <p className="text-muted-foreground">{e.date}</p>
                  <p className="text-muted-foreground">{e.detail}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Gallery</p>
          <div className="flex gap-2">
            {[0, 1, 2].map((i) => {
              const src = gallerySrcs[i] ?? IMG
              return (
                <div
                  key={i}
                  className="relative h-16 flex-1 overflow-hidden rounded-md bg-muted ring-1 ring-border"
                >
                  <Image src={src} alt="" fill className="object-cover" sizes="64px" />
                </div>
              )
            })}
          </div>
        </div>
      </aside>
    </div>
  )

  if (appendix) {
    return (
      <>
        {grid}
        <div className="mt-10 space-y-6">{appendix}</div>
      </>
    )
  }

  return grid
}

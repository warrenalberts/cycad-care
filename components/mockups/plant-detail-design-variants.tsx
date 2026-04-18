"use client"

import Image from "next/image"
import {
  ArrowRight,
  Calendar,
  Clock,
  Droplets,
  FileText,
  GitBranch,
  MapPin,
  QrCode,
  Ruler,
  Sparkles,
  Sun,
  TrendingUp,
  LayoutGrid,
  ListTree,
  BarChart3,
  Newspaper,
  Layers,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { plantDetailDesignMock as m, type PlantDetailDesignMock } from "@/components/mockups/plant-detail-design-mocks"
import { BentoEditorialLiveTab } from "@/components/mockups/bento-editorial-live-tab"
import { cn } from "@/lib/utils"

const statusClass =
  "bg-chart-1/15 text-chart-1 border-chart-1/30"

const IMG = "/placeholder.svg"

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

/** 1 — Dense bento / command grid */
function VariantBento({ d }: { d: PlantDetailDesignMock }) {
  const growthVals = d.growthSeries.map((p) => p.cm)
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-12 md:grid-rows-[auto_auto_auto]">
        <div className="md:col-span-7 md:row-span-2">
          <MockHeroImage className="aspect-[16/10] md:min-h-[220px] w-full" />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground md:text-2xl">{d.name}</h2>
            <Badge variant="outline" className={cn("border", statusClass)}>
              {d.statusLabel}
            </Badge>
            <Badge variant="secondary" className="text-xs font-normal">
              {d.categoryLabel}
            </Badge>
          </div>
          <p className="mt-1 text-sm italic text-muted-foreground">{d.species}</p>
          <p className="mt-2 font-mono text-xs text-muted-foreground">Accession {d.accession}</p>
        </div>

        <Card className="border-border bg-card md:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Care snapshot</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <Droplets className="mb-1 h-4 w-4 text-primary" />
              <p className="text-xs text-muted-foreground">Water</p>
              <p className="font-medium leading-snug">{d.wateringSchedule}</p>
              <p className="mt-1 text-xs text-muted-foreground">Last: {d.lastWatered}</p>
            </div>
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <Sun className="mb-1 h-4 w-4 text-chart-2" />
              <p className="text-xs text-muted-foreground">Light</p>
              <p className="font-medium leading-snug">{d.sunlight}</p>
            </div>
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <Ruler className="mb-1 h-4 w-4 text-chart-1" />
              <p className="text-xs text-muted-foreground">Size</p>
              <p className="font-medium">
                {d.height} · {d.width}
              </p>
            </div>
            <div className="rounded-lg border border-border/80 bg-secondary/30 p-3">
              <TrendingUp className="mb-1 h-4 w-4 text-primary" />
              <p className="text-xs text-muted-foreground">Value</p>
              <p className="font-medium">{d.marketValue}</p>
              <p className="text-xs text-muted-foreground">Paid {d.purchasePrice}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card md:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <GitBranch className="h-4 w-4" />
              Lineage &amp; provenance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between gap-2 border-b border-border/60 py-1.5">
              <span className="text-muted-foreground">Clonal root</span>
              <span className="max-w-[60%] text-right text-foreground">{d.lineage.clonalRoot}</span>
            </div>
            <div className="flex justify-between gap-2 border-b border-border/60 py-1.5">
              <span className="text-muted-foreground">Vegetative parent</span>
              <span className="font-mono text-foreground">{d.lineage.vegetativeParent}</span>
            </div>
            <div className="flex justify-between gap-2 py-1.5">
              <span className="text-muted-foreground">Detached</span>
              <span className="text-foreground">{d.lineage.detachedAt}</span>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-3 md:col-span-12 md:grid-cols-4">
          {d.tasksNearby.map((t) => (
            <div
              key={t.title}
              className="flex items-center justify-between rounded-lg border border-dashed border-border bg-muted/20 px-3 py-2 text-sm"
            >
              <span className="font-medium">{t.title}</span>
              <Badge variant="outline" className="shrink-0 text-xs">
                {t.due}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="border-border lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Growth trajectory (mock)</CardTitle>
            <CardDescription>Same data as live growth chart — visual sketch only</CardDescription>
          </CardHeader>
          <CardContent>
            <SparkBars values={growthVals} className="px-2" />
            <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
              {d.growthSeries.map((p) => (
                <span key={p.date}>{p.label}</span>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Offspring &amp; pups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {d.offspring.map((o, i) => (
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
      </div>
    </div>
  )
}

/** 2 — Editorial: typographic hero + sticky fact rail */
function VariantEditorial({ d }: { d: PlantDetailDesignMock }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_min(380px,36%)]">
      <div className="space-y-8">
        <header className="space-y-4 border-b border-border pb-8">
          <p className="text-xs font-medium uppercase tracking-widest text-primary">{d.gardenLabel}</p>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{d.name}</h2>
          <p className="max-w-2xl text-lg italic leading-relaxed text-muted-foreground">{d.species}</p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className={cn("border", statusClass)}>
              {d.statusLabel}
            </Badge>
            <Badge variant="secondary">{d.categoryLabel}</Badge>
            <Badge variant="outline" className="font-mono text-xs">
              {d.accession}
            </Badge>
          </div>
        </header>

        <section className="space-y-3">
          <h3 className="font-heading text-lg font-semibold">Field notes</h3>
          <blockquote className="border-l-4 border-primary/40 bg-secondary/20 py-3 pl-4 pr-4 text-sm leading-relaxed text-foreground">
            {d.notesSummary}
          </blockquote>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Acquisition</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">Source · </span>
                {d.source}
              </p>
              <p>
                <span className="text-muted-foreground">Purchased · </span>
                {d.purchaseDate}
              </p>
              <p>
                <span className="text-muted-foreground">Listing · </span>
                {d.forSale ? `Yes (${d.saleVisibility})` : "No"}
              </p>
              <Separator />
              <p className="flex justify-between">
                <span className="text-muted-foreground">Market value</span>
                <span className="font-medium">{d.marketValue}</span>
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
                {d.location}
              </p>
              <p>
                <Sun className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" />
                {d.sunlight}
              </p>
              <p>
                <Droplets className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" />
                {d.wateringSchedule}
              </p>
              <p className="text-xs text-muted-foreground">{d.humidityNote}</p>
              <p className="text-xs text-muted-foreground">{d.soilNote}</p>
              <p className="text-xs text-muted-foreground">{d.potSize}</p>
            </CardContent>
          </Card>
        </section>

        <section>
          <h3 className="mb-3 font-heading text-lg font-semibold">Recent notes</h3>
          <div className="space-y-3">
            {d.notesRecords.map((n) => (
              <div key={n.id} className="rounded-lg border border-border bg-card p-4">
                <time className="text-xs font-medium text-muted-foreground">
                  {n.date}
                </time>
                <p className="mt-2 text-sm leading-relaxed">{n.content}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <MockHeroImage className="aspect-[4/5] w-full" />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1 gap-1">
            <QrCode className="h-4 w-4" /> QR
          </Button>
          <Button variant="outline" size="sm" className="flex-1 gap-1">
            Edit
          </Button>
          <Button size="sm" className="flex-1 gap-1">
            Log event <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">At a glance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Planted</span>
              <span>{d.datePlanted}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Last watered</span>
              <span>{d.lastWatered}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Last fed</span>
              <span>{d.lastFed}</span>
            </div>
            <Separator />
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Height × spread</span>
              <span className="text-right text-xs">
                {d.height} · {d.width}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Activity</CardTitle>
          </CardHeader>
          <CardContent className="max-h-48 space-y-2 overflow-y-auto text-xs">
            {d.events.map((e, i) => (
              <div key={i} className="flex gap-2 border-b border-border/50 pb-2 last:border-0">
                <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium text-foreground">{e.type}</p>
                  <p className="text-muted-foreground">{e.date}</p>
                  <p className="text-muted-foreground">{e.detail}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}

/** 3 — Spec sheet: maximum tabular density */
function VariantDatasheet({ d }: { d: PlantDetailDesignMock }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">{d.name}</h2>
          <p className="text-sm text-muted-foreground">{d.species}</p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{d.accession}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className={cn("border", statusClass)}>
            {d.statusLabel}
          </Badge>
          <Badge variant="secondary">{d.categoryLabel}</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden border-border">
          <CardHeader className="border-b border-border bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Identity &amp; taxonomy</CardTitle>
          </CardHeader>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="w-[40%] text-muted-foreground">Display name</TableCell>
                <TableCell className="font-medium">{d.name}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Species / cultivar</TableCell>
                <TableCell>{d.species}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Accession</TableCell>
                <TableCell className="font-mono text-xs">{d.accession}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Category</TableCell>
                <TableCell>{d.categoryLabel}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Status</TableCell>
                <TableCell>{d.statusLabel}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Garden</TableCell>
                <TableCell>{d.gardenLabel}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>

        <Card className="overflow-hidden border-border">
          <CardHeader className="border-b border-border bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Commerce</CardTitle>
          </CardHeader>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="w-[40%] text-muted-foreground">Source</TableCell>
                <TableCell>{d.source}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Purchase date</TableCell>
                <TableCell>{d.purchaseDate}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Purchase price</TableCell>
                <TableCell>{d.purchasePrice}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Market value</TableCell>
                <TableCell className="font-medium">{d.marketValue}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">For sale</TableCell>
                <TableCell>
                  {d.forSale ? `Yes — ${d.saleVisibility}` : "No"}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>
      </div>

      <Card className="overflow-hidden border-border">
        <CardHeader className="border-b border-border bg-muted/30 py-3">
          <CardTitle className="text-sm font-semibold">Growing conditions &amp; measurements</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[28%]">Attribute</TableHead>
              <TableHead>Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="text-muted-foreground">Location</TableCell>
              <TableCell>{d.location}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Sunlight</TableCell>
              <TableCell>{d.sunlight}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Watering schedule</TableCell>
              <TableCell>{d.wateringSchedule}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Last watered</TableCell>
              <TableCell>{d.lastWatered}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Last fertilized</TableCell>
              <TableCell>{d.lastFed}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Humidity</TableCell>
              <TableCell>{d.humidityNote}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Substrate</TableCell>
              <TableCell>{d.soilNote}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Container</TableCell>
              <TableCell>{d.potSize}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Height</TableCell>
              <TableCell>{d.height}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Width / spread</TableCell>
              <TableCell>{d.width}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="text-muted-foreground">Date planted</TableCell>
              <TableCell>{d.datePlanted}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden border-border">
          <CardHeader className="border-b border-border bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Lineage</CardTitle>
          </CardHeader>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="text-muted-foreground">Clonal root</TableCell>
                <TableCell className="text-xs">{d.lineage.clonalRoot}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Seed bank</TableCell>
                <TableCell>{d.lineage.seedBank}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Vegetative parent</TableCell>
                <TableCell className="font-mono text-xs">{d.lineage.vegetativeParent}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Offshoot type</TableCell>
                <TableCell>{d.lineage.offshootType}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">Detached</TableCell>
                <TableCell>{d.lineage.detachedAt}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>

        <Card className="overflow-hidden border-border">
          <CardHeader className="border-b border-border bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Offspring</CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Type</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.offspring.map((o, i) => (
                <TableRow key={i}>
                  <TableCell className="capitalize">{o.type}</TableCell>
                  <TableCell>{o.size}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{o.notes}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      <Card className="overflow-hidden border-border">
        <CardHeader className="border-b border-border bg-muted/30 py-3">
          <CardTitle className="text-sm font-semibold">Event log</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-32">Date</TableHead>
              <TableHead className="w-40">Type</TableHead>
              <TableHead>Detail</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.events.map((e, i) => (
              <TableRow key={i}>
                <TableCell className="whitespace-nowrap font-mono text-xs">{e.date}</TableCell>
                <TableCell className="font-medium">{e.type}</TableCell>
                <TableCell className="text-muted-foreground">{e.detail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden border-border">
          <CardHeader className="border-b border-border bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Notes (dated)</CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-32">Date</TableHead>
                <TableHead>Content</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.notesRecords.map((n) => (
                <TableRow key={n.id}>
                  <TableCell className="align-top text-xs text-muted-foreground">{n.date}</TableCell>
                  <TableCell className="text-sm">{n.content}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>

        <Card className="overflow-hidden border-border">
          <CardHeader className="border-b border-border bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Photos &amp; documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Uploaded</TableHead>
                  <TableHead>Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.photos.map((p, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs">{p.uploadedAt}</TableCell>
                    <TableCell className="text-sm">{p.note}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Separator />
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>File</TableHead>
                  <TableHead className="w-28">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.documents.map((doc, i) => (
                  <TableRow key={i}>
                    <TableCell className="flex items-center gap-2 text-sm">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      {doc.name}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{doc.date}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Growth (cm)</CardTitle>
          </CardHeader>
          <CardContent>
            <SparkBars values={d.growthSeries.map((x) => x.cm)} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Flowering (count)</CardTitle>
          </CardHeader>
          <CardContent>
            <SparkBars
              values={d.floweringSeries.map((x) => x.count)}
              colorClass="bg-chart-1/80"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">New leaves</CardTitle>
          </CardHeader>
          <CardContent>
            <SparkBars
              values={d.leafSproutSeries.map((x) => x.count)}
              colorClass="bg-chart-2/80"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/** 4 — Analytics-first: KPI strip + chart row + collapsible detail blocks */
function VariantAnalytics({ d }: { d: PlantDetailDesignMock }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-2xl font-bold">{d.name}</h2>
          <p className="text-sm text-muted-foreground">{d.species}</p>
        </div>
        <Badge variant="outline" className={cn("w-fit border", statusClass)}>
          {d.statusLabel}
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Height", value: d.height, sub: `Planted ${d.datePlanted}`, icon: Ruler },
          { label: "Market value", value: d.marketValue, sub: `Cost ${d.purchasePrice}`, icon: TrendingUp },
          { label: "Last watered", value: d.lastWatered, sub: d.wateringSchedule, icon: Droplets },
          { label: "Light", value: "Indirect + AM sun", sub: d.sunlight.slice(0, 42) + "…", icon: Sun },
        ].map((k) => {
          const Icon = k.icon
          return (
          <Card key={k.label} className="border-border bg-gradient-to-br from-card to-secondary/20">
            <CardContent className="flex gap-3 pt-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
                <p className="truncate font-heading text-lg font-semibold">{k.value}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{k.sub}</p>
              </div>
            </CardContent>
          </Card>
          )
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4" />
              Growth · flowering · leaf sprouts
            </CardTitle>
            <CardDescription>Mock mini-series — same underlying numbers as production charts</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-3">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Height (cm)</p>
              <SparkBars values={d.growthSeries.map((x) => x.cm)} className="h-24" />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Flowers</p>
              <SparkBars
                values={d.floweringSeries.map((x) => x.count)}
                className="h-24"
                colorClass="bg-chart-1/80"
              />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">New leaves</p>
              <SparkBars
                values={d.leafSproutSeries.map((x) => x.count)}
                className="h-24"
                colorClass="bg-chart-2/80"
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {d.tasksNearby.map((t) => (
              <div key={t.title} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">{t.title}</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {t.due}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-sm">Identity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-muted-foreground">Accession · </span>
              <span className="font-mono text-xs">{d.accession}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Category · </span>
              {d.categoryLabel}
            </p>
            <p>
              <span className="text-muted-foreground">Location · </span>
              {d.location}
            </p>
          </CardContent>
        </Card>
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-sm">Lineage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>{d.lineage.clonalRoot}</p>
            <p>Parent {d.lineage.vegetativeParent} · {d.lineage.offshootType}</p>
            <p>Detached {d.lineage.detachedAt}</p>
          </CardContent>
        </Card>
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-sm">Media</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="relative h-20 flex-1 overflow-hidden rounded-md bg-muted ring-1 ring-border">
                <Image src={IMG} alt="" fill className="object-cover" sizes="80px" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/** 5 — Timeline + two-column density (operations left, narrative right) */
function VariantTimeline({ d }: { d: PlantDetailDesignMock }) {
  const merged = [
    ...d.events.map((e) => ({ kind: "event" as const, date: e.date, title: e.type, body: e.detail })),
    ...d.notesRecords.map((n) => ({ kind: "note" as const, date: n.date, title: "Note", body: n.content })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,340px)_1fr]">
      <div className="space-y-4">
        <MockHeroImage className="aspect-video w-full" />
        <div>
          <h2 className="font-heading text-xl font-bold leading-tight">{d.name}</h2>
          <p className="mt-1 text-sm italic text-muted-foreground">{d.species}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline" className={cn("border", statusClass)}>
              {d.statusLabel}
            </Badge>
            <Badge variant="outline" className="font-mono text-xs">
              {d.accession}
            </Badge>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Quick facts</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-md bg-muted/40 p-2">
              <p className="text-muted-foreground">Water</p>
              <p className="font-medium text-foreground">{d.lastWatered}</p>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <p className="text-muted-foreground">Fed</p>
              <p className="font-medium text-foreground">{d.lastFed}</p>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <p className="text-muted-foreground">Size</p>
              <p className="font-medium text-foreground">{d.height}</p>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <p className="text-muted-foreground">Value</p>
              <p className="font-medium text-foreground">{d.marketValue}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {d.documents.map((doc) => (
              <div
                key={doc.name}
                className="flex items-center justify-between gap-2 rounded-md border border-border/80 px-2 py-1.5 text-xs"
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  {doc.name}
                </span>
                <span className="shrink-0 text-muted-foreground">{doc.date}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="min-w-0 space-y-6">
        <section>
          <h3 className="mb-4 flex items-center gap-2 font-heading text-lg font-semibold">
            <ListTree className="h-5 w-5 text-primary" />
            Unified timeline (events + notes)
          </h3>
          <div className="relative border-l border-border pl-6">
            {merged.map((item, i) => (
              <div key={`${item.date}-${i}`} className="relative pb-8 last:pb-0">
                <div
                  className={cn(
                    "absolute -left-[25px] top-1.5 h-3 w-3 rounded-full border-2 border-background",
                    item.kind === "event" ? "bg-primary" : "bg-chart-2"
                  )}
                />
                <time className="text-xs font-medium text-muted-foreground">{item.date}</time>
                <p className="font-medium text-foreground">{item.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Growing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>{d.sunlight}</p>
              <p>{d.wateringSchedule}</p>
              <p>{d.humidityNote}</p>
              <p>{d.soilNote}</p>
              <p>{d.potSize}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Commerce &amp; offspring</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                {d.source} · {d.purchaseDate}
              </p>
              <p className="text-muted-foreground">
                {d.forSale ? `Listed (${d.saleVisibility})` : "Not listed"}
              </p>
              <Separator />
              <ul className="space-y-2">
                {d.offspring.map((o, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="outline" className="capitalize">
                      {o.type}
                    </Badge>
                    <span>{o.size}</span>
                    <span className="text-muted-foreground">— {o.notes}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        <section>
          <h3 className="mb-3 font-heading text-lg font-semibold">Photo log</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {d.photos.map((p, i) => (
              <Card key={i} className="overflow-hidden">
                <div className="relative aspect-[4/3] bg-muted">
                  <Image src={IMG} alt="" fill className="object-cover" sizes="200px" />
                </div>
                <CardContent className="p-3 text-xs">
                  <p className="font-medium text-foreground">{p.uploadedAt}</p>
                  <p className="mt-1 text-muted-foreground">{p.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export function PlantDetailDesignVariants() {
  return (
    <Tabs defaultValue="bento" className="w-full">
      <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-muted/40 p-1">
        <TabsTrigger value="bento" className="gap-1.5 text-xs sm:text-sm">
          <LayoutGrid className="h-3.5 w-3.5" /> Bento command
        </TabsTrigger>
        <TabsTrigger value="editorial" className="gap-1.5 text-xs sm:text-sm">
          <Newspaper className="h-3.5 w-3.5" /> Editorial + rail
        </TabsTrigger>
        <TabsTrigger value="bento-editorial" className="gap-1.5 text-xs sm:text-sm">
          <Layers className="h-3.5 w-3.5" /> Bento + editorial
        </TabsTrigger>
        <TabsTrigger value="datasheet" className="gap-1.5 text-xs sm:text-sm">
          <ListTree className="h-3.5 w-3.5" /> Data sheet
        </TabsTrigger>
        <TabsTrigger value="analytics" className="gap-1.5 text-xs sm:text-sm">
          <BarChart3 className="h-3.5 w-3.5" /> Analytics first
        </TabsTrigger>
        <TabsTrigger value="timeline" className="gap-1.5 text-xs sm:text-sm">
          <Sparkles className="h-3.5 w-3.5" /> Timeline fusion
        </TabsTrigger>
      </TabsList>
      <TabsContent value="bento" className="rounded-xl border border-border bg-card/50 p-4 shadow-sm">
        <VariantBento d={m} />
      </TabsContent>
      <TabsContent value="editorial" className="rounded-xl border border-border bg-card/50 p-4 shadow-sm">
        <VariantEditorial d={m} />
      </TabsContent>
      <TabsContent value="bento-editorial" className="rounded-xl border border-border bg-card/50 p-4 shadow-sm">
        <BentoEditorialLiveTab />
      </TabsContent>
      <TabsContent value="datasheet" className="rounded-xl border border-border bg-card/50 p-4 shadow-sm">
        <VariantDatasheet d={m} />
      </TabsContent>
      <TabsContent value="analytics" className="rounded-xl border border-border bg-card/50 p-4 shadow-sm">
        <VariantAnalytics d={m} />
      </TabsContent>
      <TabsContent value="timeline" className="rounded-xl border border-border bg-card/50 p-4 shadow-sm">
        <VariantTimeline d={m} />
      </TabsContent>
    </Tabs>
  )
}

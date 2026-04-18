"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { useSiteData } from "@/lib/site-data-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Plant } from "@/components/plant-card"
import {
  Package,
  Loader2,
  RefreshCw,
  Droplets,
  Layers,
  CircleDot,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"

export function BulkOperationsView() {
  const { user } = useAuth()
  const { selectedGardenId, gardens } = useGarden()
  const { categories, statuses, species } = useSiteData()
  const [plants, setPlants] = useState<Plant[]>([])
  const [loading, setLoading] = useState(true)
  const [applying, setApplying] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const NONE = "__none__"
  const [bulkStatus, setBulkStatus] = useState<string>(NONE)
  const [bulkCategory, setBulkCategory] = useState<string>(NONE)
  const [markWatered, setMarkWatered] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const gardenIdParam = selectedGardenId === "all" ? "all" : selectedGardenId

  const gardenLabel = useMemo(() => {
    if (selectedGardenId === "all") return "All gardens"
    return gardens.find((g) => g.id === selectedGardenId)?.name ?? "Selected garden"
  }, [selectedGardenId, gardens])

  const statusById = useMemo(
    () => Object.fromEntries(statuses.map((s) => [s.id, s.label] as const)),
    [statuses]
  )
  const categoryById = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.label] as const)),
    [categories]
  )
  const speciesById = useMemo(
    () => Object.fromEntries(species.map((s) => [s.id, s.label] as const)),
    [species]
  )

  const fetchPlants = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const res = await fetch(`/api/plants?gardenId=${encodeURIComponent(gardenIdParam)}`, {
        credentials: "same-origin",
      })
      const data = await res.json()
      setPlants(data.plants || [])
    } catch (err) {
      console.error("Failed to fetch plants:", err)
      setPlants([])
    } finally {
      setLoading(false)
    }
  }, [user, gardenIdParam])

  useEffect(() => {
    fetchPlants()
  }, [fetchPlants])

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selectedIds.size === plants.length) setSelectedIds(new Set())
    else setSelectedIds(new Set(plants.map((p) => p.id)))
  }

  const resetPending = () => {
    setBulkStatus(NONE)
    setBulkCategory(NONE)
    setMarkWatered(false)
  }

  const pendingChangeCount =
    (bulkStatus !== NONE ? 1 : 0) + (bulkCategory !== NONE ? 1 : 0) + (markWatered ? 1 : 0)

  const applyBulk = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) {
      setMessage({ type: "error", text: "Select at least one plant." })
      return
    }
    const updates: Record<string, unknown> = {}
    if (bulkStatus !== NONE) updates.status = bulkStatus
    if (bulkCategory !== NONE) updates.category = bulkCategory
    if (markWatered) updates.lastWatered = new Date().toISOString().split("T")[0]
    if (Object.keys(updates).length === 0) {
      setMessage({
        type: "error",
        text: "Choose at least one update: status, category, or mark last watered today.",
      })
      return
    }
    setApplying(true)
    setMessage(null)
    try {
      const res = await fetch("/api/plants/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ plantIds: ids, updates }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Bulk update failed." })
        return
      }
      const count = (data.updated || []).length
      setMessage({ type: "success", text: `Updated ${count} plant(s).` })
      setSelectedIds(new Set())
      resetPending()
      fetchPlants()
    } catch {
      setMessage({ type: "error", text: "Request failed." })
    } finally {
      setApplying(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6">
        <header className="flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Bulk operations</h1>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground md:text-base">
                Apply the same changes to many plants at once: status, category, and last watered
                date (today). Only plants in the current scope are listed.
              </p>
              <p className="mt-2 text-sm font-medium text-foreground">
                Scope: <span className="text-muted-foreground font-normal">{gardenLabel}</span>
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="shrink-0 self-start" onClick={fetchPlants} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh list
          </Button>
        </header>

        {message && (
          <Alert variant={message.type === "error" ? "destructive" : "default"} className={message.type === "success" ? "border-primary/30 bg-primary/5" : undefined}>
            {message.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-primary" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertTitle>{message.type === "success" ? "Done" : "Something went wrong"}</AlertTitle>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
          {/* Plants: second on mobile (below actions), first column on desktop */}
          <Card className="order-2 min-w-0 flex-1 lg:order-1">
            <CardHeader className="space-y-1 pb-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg">Select plants</CardTitle>
                  <CardDescription>
                    {plants.length} plant{plants.length === 1 ? "" : "s"} in scope
                    {selectedIds.size > 0 ? (
                      <span className="text-foreground"> · {selectedIds.size} selected</span>
                    ) : null}
                  </CardDescription>
                </div>
                {plants.length > 0 ? (
                  <Badge variant="secondary" className="w-fit shrink-0">
                    {selectedIds.size === plants.length ? "All selected" : `${selectedIds.size} / ${plants.length}`}
                  </Badge>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-md border">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <th className="w-12 p-3">
                          <Checkbox
                            checked={plants.length > 0 && selectedIds.size === plants.length}
                            onCheckedChange={toggleAll}
                            aria-label="Select all plants"
                          />
                        </th>
                        <th className="p-3">Name</th>
                        <th className="hidden p-3 md:table-cell">Species</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Category</th>
                        <th className="p-3 whitespace-nowrap">Last watered</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plants.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-muted-foreground">
                            No plants in this scope. Change the garden filter in the header or add
                            plants first.
                          </td>
                        </tr>
                      ) : (
                        plants.map((plant) => (
                          <tr key={plant.id} className="border-b last:border-0 hover:bg-muted/40">
                            <td className="p-3 align-middle">
                              <Checkbox
                                checked={selectedIds.has(plant.id)}
                                onCheckedChange={() => toggleOne(plant.id)}
                                aria-label={`Select ${plant.name}`}
                              />
                            </td>
                            <td className="p-3 align-middle font-medium">
                              <div className="max-w-[220px] truncate" title={plant.name}>
                                {plant.name}
                              </div>
                              <div className="mt-0.5 text-xs text-muted-foreground md:hidden">
                                {speciesById[plant.species] ?? plant.species ?? "—"}
                              </div>
                            </td>
                            <td className="hidden max-w-[180px] truncate p-3 align-middle text-muted-foreground md:table-cell" title={speciesById[plant.species] ?? plant.species}>
                              {speciesById[plant.species] ?? plant.species ?? "—"}
                            </td>
                            <td className="p-3 align-middle">
                              {(statusById[plant.status] ?? plant.status) || "—"}
                            </td>
                            <td className="p-3 align-middle">
                              {(categoryById[plant.category] ?? plant.category) || "—"}
                            </td>
                            <td className="p-3 align-middle text-muted-foreground whitespace-nowrap">
                              {plant.lastWatered || "—"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions: first on mobile, sticky sidebar on desktop */}
          <div className="order-1 w-full shrink-0 lg:order-2 lg:sticky lg:top-4 lg:w-[min(100%,20rem)]">
            <Card>
              <CardHeader className="space-y-1 pb-4">
                <CardTitle className="text-lg">Updates to apply</CardTitle>
                <CardDescription>
                  Pick one or more fields. They are applied together to every selected plant in one
                  request.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 pt-0">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-sm font-medium">
                    <CircleDot className="h-4 w-4 text-muted-foreground" aria-hidden />
                    Status
                  </Label>
                  <Select value={bulkStatus} onValueChange={setBulkStatus}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="No change" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No change</SelectItem>
                      {statuses.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-sm font-medium">
                    <Layers className="h-4 w-4 text-muted-foreground" aria-hidden />
                    Category
                  </Label>
                  <Select value={bulkCategory} onValueChange={setBulkCategory}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="No change" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No change</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="rounded-lg border bg-muted/20 p-4">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="mark-watered"
                      className="mt-0.5"
                      checked={markWatered}
                      onCheckedChange={(v) => setMarkWatered(v === true)}
                    />
                    <div className="space-y-1">
                      <Label htmlFor="mark-watered" className="flex cursor-pointer items-center gap-2 text-sm font-medium leading-snug">
                        <Droplets className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
                        Mark last watered today
                      </Label>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Sets last watered to today&apos;s date for each selected plant.
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">Summary</p>
                  <ul className="list-inside list-disc space-y-1">
                    <li>
                      {bulkStatus !== NONE
                        ? `Status → ${statusById[bulkStatus] ?? bulkStatus}`
                        : "Status: no change"}
                    </li>
                    <li>
                      {bulkCategory !== NONE
                        ? `Category → ${categoryById[bulkCategory] ?? bulkCategory}`
                        : "Category: no change"}
                    </li>
                    <li>{markWatered ? "Last watered: set to today" : "Last watered: no change"}</li>
                  </ul>
                  <p className="pt-1">
                    {pendingChangeCount === 0
                      ? "Select at least one update above."
                      : `${pendingChangeCount} field${pendingChangeCount === 1 ? "" : "s"} will be updated.`}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <Button
                    className="w-full"
                    onClick={applyBulk}
                    disabled={applying || selectedIds.size === 0 || pendingChangeCount === 0}
                  >
                    {applying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Apply to {selectedIds.size} plant{selectedIds.size === 1 ? "" : "s"}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="w-full" onClick={resetPending}>
                    Clear pending updates
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

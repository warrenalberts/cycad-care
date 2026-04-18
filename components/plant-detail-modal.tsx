"use client"

import React, { useRef, useState, useEffect, useMemo } from "react"
import { createPortal, flushSync } from "react-dom"

import Image from "next/image"
import type { Plant, Offspring } from "@/components/plant-card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import {
  Droplets,
  Sun,
  MapPin,
  Ruler,
  Calendar as CalendarIcon,
  Clock,
  Edit2,
  Store,
  Upload,
  Loader2,
  X,
  Trash2,
  FileText,
  TrendingUp,
  Flower2,
  Leaf,
  QrCode,
  ArrowRight,
} from "lucide-react"
import { format } from "date-fns"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts"
import { EditPlantDialog } from "@/components/edit-plant-dialog"
import { LogPlantEventDialog } from "@/components/log-plant-event-dialog"
import { PlantLineageSection } from "@/components/plant-lineage-section"
import { PlantQrDialog } from "@/components/plant-qr-dialog"
import { BentoEditorialContent } from "@/components/mockups/bento-editorial-content"
import { buildBentoViewFromPlant } from "@/components/mockups/bento-editorial-view"
import { PlantDetailPageBentoAppendix } from "@/components/plant-detail-page-bento-appendix"
import { useGarden } from "@/lib/garden-context"
import { usePreferences } from "@/lib/preferences-context"
import { useSiteData } from "@/lib/site-data-context"
import { formatHeight, formatSize, formatCurrency, heightStringToCm, getHeightPlaceholder, formatLengthFromCm } from "@/lib/format-units"
import { ChartContainer } from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

const statusStyles: Record<string, string> = {
  thriving: "bg-chart-1/15 text-chart-1 border-chart-1/30",
  healthy: "bg-primary/15 text-primary border-primary/30",
  growing: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  "needs-attention": "bg-chart-5/15 text-chart-5 border-chart-5/30",
}

function LightboxOverlay({
  imageSrc,
  imageAlt,
  onClose,
}: {
  imageSrc: string
  imageAlt: string
  onClose: () => void
}) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const handleClose = () => {
    flushSync(() => onCloseRef.current())
  }

  useEffect(() => {
    const handler = (e: Event) => {
      const target = (e.target as HTMLElement)
      if (target.closest("[data-lightbox-close]")) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        handleClose()
      }
    }
    document.addEventListener("click", handler, true)
    document.addEventListener("mousedown", handler, true)
    document.addEventListener("touchstart", handler, { capture: true, passive: false })
    return () => {
      document.removeEventListener("click", handler, true)
      document.removeEventListener("mousedown", handler, true)
      document.removeEventListener("touchstart", handler, true)
    }
  }, [])

  return (
    <>
      <div
        className="fixed inset-0 flex items-center justify-center bg-foreground/90 p-4 cursor-default"
        style={{ zIndex: 2147483647 }}
        role="dialog"
        aria-modal="true"
        aria-label={imageAlt}
        onClick={(e) => e.target === e.currentTarget && handleClose()}
      >
        <img
          src={imageSrc}
          alt={imageAlt}
          className="max-w-full max-h-[85vh] w-auto h-auto object-contain pointer-events-none"
          style={{ maxHeight: "85vh" }}
        />
      </div>
      {/* Close button in its own fixed layer so nothing can cover it; explicit pointer-events + cursor */}
      <div
        className="fixed right-4 top-4 flex items-center justify-center"
        style={{ zIndex: 2147483648, pointerEvents: "auto", cursor: "pointer" }}
        data-lightbox-close
        onClick={(e) => { e.stopPropagation(); handleClose(); }}
        onKeyDown={(e) => e.key === "Enter" && handleClose()}
        role="button"
        tabIndex={0}
        aria-label="Close"
      >
        <button
          type="button"
          aria-label="Close"
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary-foreground bg-primary text-primary-foreground shadow-lg hover:bg-primary/90"
          style={{ cursor: "pointer", pointerEvents: "auto" }}
          onClick={(e) => { e.stopPropagation(); handleClose(); }}
        >
          <X className="h-6 w-6" />
        </button>
      </div>
    </>
  )
}

interface PlantDetailContentProps {
  plant: Plant
  onUpdate?: (plant: Plant) => void
  /** Called when user sets which image is shown on dashboard; dashboard can update card immediately */
  onSetDashboardImage?: (plantId: string, index: number) => void
  /** When viewing from marketplace, show who listed the plant */
  sellerLabel?: string
  /** Optional: notify when full-size lightbox opens/closes (e.g. so modal can prevent closing on outside click) */
  onLightboxOpenChange?: (open: boolean) => void
  /** Full-page plant detail uses the bento + editorial layout; modal keeps the default grid. */
  layout?: "default" | "bento-editorial"
}

export function PlantDetailContent({
  plant,
  onUpdate,
  onSetDashboardImage,
  sellerLabel,
  onLightboxOpenChange,
  layout = "default",
}: PlantDetailContentProps) {
  const [fullSizeImageIndex, setFullSizeImageIndex] = React.useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  const [settingPrimaryIndex, setSettingPrimaryIndex] = useState<number | null>(null)
  const [noteDialogOpen, setNoteDialogOpen] = useState(false)
  const [editingNote, setEditingNote] = useState<{ id: string; date: string; content: string } | null>(null)
  const [noteFormDate, setNoteFormDate] = useState("")
  const [noteFormContent, setNoteFormContent] = useState("")
  const [noteFormErrors, setNoteFormErrors] = useState<{ date?: string; content?: string }>({})
  const [noteSaving, setNoteSaving] = useState(false)
  const [noteDatePickerOpen, setNoteDatePickerOpen] = useState(false)
  const [photoDialogOpen, setPhotoDialogOpen] = useState(false)
  const [selectedPhoto, setSelectedPhoto] = useState<{ url: string; uploadedAt: string; note?: string } | null>(null)
  const [photoNoteEdit, setPhotoNoteEdit] = useState("")
  const [photoNoteSaving, setPhotoNoteSaving] = useState(false)
  const [photoDeleting, setPhotoDeleting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { preferences, moneyFx } = usePreferences()
  const { statuses, categories, offshootTypes } = useSiteData()
  const [qrOpen, setQrOpen] = React.useState(false)
  const [logEventOpen, setLogEventOpen] = useState(false)
  const [lineageUiEnabled, setLineageUiEnabled] = React.useState(true)
  const { gardens } = useGarden()
  const offshootLabel = (id: string) => offshootTypes.find((o) => o.id === id)?.label ?? id

  const gardenName = useMemo(() => {
    if (!plant.gardenId || plant.gardenId === "1") return null
    return gardens.find((g) => g.id === plant.gardenId)?.name ?? null
  }, [gardens, plant.gardenId])

  useEffect(() => {
    let cancelled = false
    fetch("/api/germplasm/settings", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { lineageUiEnabled: true }))
      .then((d: { lineageUiEnabled?: boolean }) => {
        if (!cancelled) setLineageUiEnabled(d.lineageUiEnabled !== false)
      })
      .catch(() => {
        if (!cancelled) setLineageUiEnabled(true)
      })
    return () => {
      cancelled = true
    }
  }, [])
  const statusLabel = statuses.find((s) => s.id === plant.status)?.label ?? plant.status ?? ""
  const categoryLabel = categories.find((c) => c.id === plant.category)?.label ?? plant.category ?? ""

  const bentoView = useMemo(() => {
    if (layout !== "bento-editorial") return null
    return buildBentoViewFromPlant(plant, {
      statusLabel,
      categoryLabel,
      unit: preferences.unit,
      currency: preferences.currency,
      gardenName,
    })
  }, [layout, plant, statusLabel, categoryLabel, preferences.unit, preferences.currency, gardenName])

  useEffect(() => {
    onLightboxOpenChange?.(fullSizeImageIndex !== null)
  }, [fullSizeImageIndex, onLightboxOpenChange])

  useEffect(() => {
    if (fullSizeImageIndex === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullSizeImageIndex(null)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [fullSizeImageIndex])

  const images = plant.images && plant.images.length > 0 ? plant.images : ["/placeholder.svg"]
  /** Always 3 slots; use placeholder for missing indices */
  const imageSlots = [images[0] ?? "/placeholder.svg", images[1] ?? "/placeholder.svg", images[2] ?? "/placeholder.svg"]
  const primaryIndex = plant.primaryImageIndex ?? 0
  const canSetDashboardImage = (onUpdate != null || onSetDashboardImage != null) && images.length > 1

  const notesList = (plant.notesRecords ?? []).filter(
    (n): n is { id: string; date: string; content: string } =>
      n != null && typeof n === "object" && typeof (n as { id?: unknown }).id === "string" && typeof (n as { date?: unknown }).date === "string" && typeof (n as { content?: unknown }).content === "string"
  ).sort((a, b) => b.date.localeCompare(a.date))

  const photoRecordsList = (plant.imageRecords ?? (plant.images ?? []).map((url) => ({ url, uploadedAt: "" })))
    .filter((r) => r.url.length > 0)
    .sort((a, b) => (b.uploadedAt || "").localeCompare(a.uploadedAt || ""))

  const openPhotoDialog = (photo?: { url: string; uploadedAt: string; note?: string }) => {
    setSelectedPhoto(photo ?? null)
    setPhotoNoteEdit(photo?.note ?? "")
    setPhotoDialogOpen(true)
  }

  const savePhotoNote = async () => {
    if (!selectedPhoto || !onUpdate) return
    setPhotoNoteSaving(true)
    try {
      const nextRecords = photoRecordsList.map((r) =>
        r.url === selectedPhoto.url ? { ...r, note: photoNoteEdit.trim() || undefined } : r
      )
      const res = await fetch("/api/plants/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plant.id, userId: plant.userId, updates: { imageRecords: nextRecords } }),
      })
      if (!res.ok) throw new Error("Save failed")
      const data = await res.json()
      onUpdate(data.plant)
      setSelectedPhoto((prev) => (prev ? { ...prev, note: photoNoteEdit.trim() || undefined } : null))
    } catch (err) {
      console.error("Error saving photo note:", err)
    } finally {
      setPhotoNoteSaving(false)
    }
  }

  const deletePhoto = async () => {
    if (!selectedPhoto || !onUpdate) return
    setPhotoDeleting(true)
    try {
      const nextRecords = photoRecordsList.filter((r) => r.url !== selectedPhoto.url)
      const res = await fetch("/api/plants/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plant.id, userId: plant.userId, updates: { imageRecords: nextRecords } }),
      })
      if (!res.ok) throw new Error("Delete failed")
      const data = await res.json()
      onUpdate(data.plant)
      setPhotoDialogOpen(false)
      setSelectedPhoto(null)
    } catch (err) {
      console.error("Error deleting photo:", err)
    } finally {
      setPhotoDeleting(false)
    }
  }

  const openNoteDialog = (note?: { id: string; date: string; content: string }) => {
    if (note) {
      setEditingNote(note)
      setNoteFormDate(note.date.slice(0, 10))
      setNoteFormContent(note.content)
    } else {
      setEditingNote(null)
      setNoteFormDate(format(new Date(), "yyyy-MM-dd"))
      setNoteFormContent("")
    }
    setNoteFormErrors({})
    setNoteDialogOpen(true)
  }

  const validateNoteForm = (): boolean => {
    const dateTrim = noteFormDate.trim()
    const contentTrim = noteFormContent.trim()
    const errors: { date?: string; content?: string } = {}
    if (!dateTrim) errors.date = "Date is required"
    else {
      const d = new Date(dateTrim)
      if (Number.isNaN(d.getTime())) errors.date = "Enter a valid date"
    }
    if (!contentTrim) errors.content = "Content is required"
    setNoteFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const saveNote = async () => {
    if (!onUpdate || !validateNoteForm()) return
    setNoteSaving(true)
    try {
      const dateStr = noteFormDate.trim().slice(0, 10)
      const content = noteFormContent.trim()
      const list = [...notesList]
      if (editingNote) {
        const idx = list.findIndex((n) => n.id === editingNote.id)
        if (idx >= 0) list[idx] = { ...list[idx]!, date: dateStr, content }
      } else {
        list.unshift({ id: crypto.randomUUID(), date: dateStr, content })
      }
      const res = await fetch("/api/plants/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plant.id, userId: plant.userId, updates: { notesRecords: list } }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setNoteFormErrors({ content: (data as { error?: string }).error ?? "Failed to save" })
        return
      }
      const data = await res.json()
      onUpdate(data.plant)
      setNoteDialogOpen(false)
    } finally {
      setNoteSaving(false)
    }
  }

  const handleSetAsDashboardImage = async (index: number) => {
    if (index < 0 || !(plant.images?.length > 1)) return
    onSetDashboardImage?.(String(plant.id), index)
    setSettingPrimaryIndex(index)
    try {
      const res = await fetch("/api/plants/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plant.id,
          userId: plant.userId,
          updates: { primaryImageIndex: index },
        }),
      })
      if (!res.ok) {
        const text = await res.text()
        let data: { error?: string } = {}
        try {
          data = text ? JSON.parse(text) : {}
        } catch {
          console.error("Set dashboard image failed:", res.status, "raw body:", JSON.stringify(text?.slice(0, 300)))
          throw new Error(text?.slice(0, 100) || `Update failed (${res.status})`)
        }
        const serverMessage = typeof data?.error === "string" ? data.error : `Update failed (${res.status})`
        if (typeof data?.error !== "string") {
          console.error("Set dashboard image failed: server returned no error message. status:", res.status, "raw body:", JSON.stringify(text?.slice(0, 300)))
        }
        throw new Error(serverMessage)
      }
      const data = await res.json()
      onUpdate?.(data.plant)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to set dashboard image"
      console.error("handleSetAsDashboardImage error:", err)
      alert(msg)
    } finally {
      setSettingPrimaryIndex(null)
    }
  }

  const handleDetailImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length || !onUpdate) return
    setUploading(true)
    try {
      const existing = photoRecordsList
      const uploadedAt = new Date().toISOString()
      const newDataUrls = await Promise.all(
        Array.from(files).map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = (ev) => resolve((ev.target?.result as string) || "")
              reader.onerror = () => reject(reader.error)
              reader.readAsDataURL(file)
            })
        )
      )
      const newRecords = newDataUrls.map((url) => ({ url, uploadedAt }))
      const res = await fetch("/api/plants/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plant.id,
          userId: plant.userId,
          updates: { imageRecords: [...existing, ...newRecords] },
        }),
      })
      if (!res.ok) throw new Error("Update failed")
      const data = await res.json()
      onUpdate(data.plant)
    } catch (err) {
      console.error("Error uploading images:", err)
    } finally {
      setUploading(false)
      e.target.value = ""
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  if (layout === "bento-editorial" && bentoView) {
    const v = bentoView
    return (
      <>
        <PlantQrDialog
          open={qrOpen}
          onOpenChange={setQrOpen}
          plantId={String(plant.id)}
          plantName={plant.name}
          accession={plant.accession}
        />
        {typeof document !== "undefined" &&
          fullSizeImageIndex !== null &&
          createPortal(
            <LightboxOverlay
              imageSrc={imageSlots[fullSizeImageIndex]}
              imageAlt={`${plant.name} – image ${fullSizeImageIndex + 1} (full size)`}
              onClose={() => setFullSizeImageIndex(null)}
            />,
            document.body
          )}
        {onUpdate && (
          <LogPlantEventDialog
            plant={plant}
            open={logEventOpen}
            onClose={() => setLogEventOpen(false)}
            onLogged={(updated) => {
              onUpdate(updated)
              setLogEventOpen(false)
            }}
          />
        )}
        <BentoEditorialContent
          view={v}
          plant={plant}
          onPlantUpdate={onUpdate}
          onLogClick={() => setLogEventOpen(true)}
          preferences={preferences}
          qrMode="external"
          onQrClick={() => setQrOpen(true)}
          editSlot={onUpdate ? <EditPlantDialog plant={plant} onUpdate={onUpdate} /> : undefined}
          afterQuote={
            lineageUiEnabled ? (
              <PlantLineageSection plant={plant} canEdit={Boolean(onUpdate)} offshootLabel={offshootLabel} />
            ) : undefined
          }
          appendix={
            <PlantDetailPageBentoAppendix
              plant={plant}
              statusLabel={statusLabel}
              categoryLabel={categoryLabel}
              preferences={preferences}
              notesList={notesList}
              onOpenNoteDialog={openNoteDialog}
              onUpdate={onUpdate}
              imageSlots={imageSlots}
              images={images}
              primaryIndex={primaryIndex}
              canSetDashboardImage={Boolean(canSetDashboardImage)}
              settingPrimaryIndex={settingPrimaryIndex}
              onImageClick={(i) => setFullSizeImageIndex(i)}
              onSetDashboardImage={(i, e) => {
                e.stopPropagation()
                void handleSetAsDashboardImage(i)
              }}
              photoRecordsList={photoRecordsList}
              onOpenPhotoDialog={openPhotoDialog}
              fileInputRef={fileInputRef}
              uploading={uploading}
              onPhotoUpload={handleDetailImageUpload}
            />
          }
        />
        <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogTitle className="font-medium text-foreground">
              {editingNote ? "View / Edit note" : "Add note"}
            </DialogTitle>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Date</Label>
                <Popover open={noteDatePickerOpen} onOpenChange={setNoteDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={`w-full justify-start text-left font-normal ${noteFormErrors.date ? "border-destructive" : ""}`}
                    >
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                      {noteFormDate ? format(new Date(noteFormDate), "MMM d, yyyy") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto border-border bg-card p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={noteFormDate ? new Date(noteFormDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          setNoteFormDate(format(date, "yyyy-MM-dd"))
                          setNoteDatePickerOpen(false)
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {noteFormErrors.date && <p className="text-xs text-destructive">{noteFormErrors.date}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="note-content-bento">Content</Label>
                <textarea
                  id="note-content-bento"
                  rows={4}
                  value={noteFormContent}
                  onChange={(e) => setNoteFormContent(e.target.value)}
                  className={`flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${noteFormErrors.content ? "border-destructive" : ""}`}
                  placeholder="Enter note content..."
                />
                {noteFormErrors.content && (
                  <p className="text-xs text-destructive">{noteFormErrors.content}</p>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setNoteDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" onClick={saveNote} disabled={noteSaving}>
                  {noteSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog open={photoDialogOpen} onOpenChange={setPhotoDialogOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogTitle className="font-medium text-foreground">Photo</DialogTitle>
            {selectedPhoto && (
              <div className="space-y-4 pt-2">
                <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-muted/50">
                  <Image
                    src={selectedPhoto.url}
                    alt=""
                    fill
                    className="object-contain"
                    sizes="(max-width: 512px) 100vw, 512px"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Uploaded{" "}
                  {selectedPhoto.uploadedAt ? format(new Date(selectedPhoto.uploadedAt), "MMM d, yyyy") : "—"}
                </p>
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-foreground">Note</Label>
                  {onUpdate ? (
                    <>
                      <textarea
                        rows={3}
                        value={photoNoteEdit}
                        onChange={(e) => setPhotoNoteEdit(e.target.value)}
                        className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        placeholder="Add a comment or note for this photo…"
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={savePhotoNote}
                          disabled={photoNoteSaving}
                        >
                          {photoNoteSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          {photoNoteSaving ? "Saving…" : "Save note"}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="min-h-[2.5rem] rounded-md border border-border bg-muted/30 px-3 py-2 text-sm text-foreground">
                      {selectedPhoto.note ? selectedPhoto.note : "—"}
                    </p>
                  )}
                </div>
                {onUpdate && (
                  <div className="flex justify-end border-t border-border pt-2">
                    <Button type="button" variant="destructive" onClick={deletePhoto} disabled={photoDeleting}>
                      {photoDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      {photoDeleting ? "Deleting…" : "Delete photo"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </>
    )
  }

  return (
    <>
        {/* Full-size image lightbox – portaled to body so it's not clipped by the parent dialog */}
        <PlantQrDialog
          open={qrOpen}
          onOpenChange={setQrOpen}
          plantId={String(plant.id)}
          plantName={plant.name}
          accession={plant.accession}
        />
        {typeof document !== "undefined" &&
          fullSizeImageIndex !== null &&
          createPortal(
            <LightboxOverlay
              imageSrc={imageSlots[fullSizeImageIndex]}
              imageAlt={`${plant.name} – image ${fullSizeImageIndex + 1} (full size)`}
              onClose={() => setFullSizeImageIndex(null)}
            />,
            document.body
          )}
        {/* Title bar below images */}
        <div className="shrink-0 px-5 pt-4 pb-2 border-b border-border">
          <div className="flex items-end justify-between gap-4">
            <div className="flex-1">
              <h2 className="font-heading text-2xl text-foreground">{plant.name}</h2>
              <p className="text-sm italic text-muted-foreground">{plant.species}</p>
              {plant.accession ? (
                <p className="mt-1 text-xs font-mono text-muted-foreground">Accession {plant.accession}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={`border ${statusStyles[plant.status] || ""}`}>
                {statusLabel}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() => setQrOpen(true)}
                aria-label="Show QR code"
              >
                <QrCode className="h-4 w-4" />
                <span className="hidden sm:inline">QR</span>
              </Button>
              {onUpdate && (
                <EditPlantDialog plant={plant} onUpdate={(updated) => {
                  onUpdate(updated)
                  setEditOpen(false)
                }} />
              )}
            </div>
          </div>
        </div>

        <h2 className="sr-only">{plant.name} Details</h2>

        {/* Scrollable content with generous top padding so box tops are never clipped */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden scroll-smooth min-h-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-10 pb-6 px-5">
          {/* Row 1: Basic Information – spans first 2 columns */}
          <div className="md:col-span-2 rounded-lg border border-border bg-secondary/20 p-3 pt-3">
            <h3 className="text-sm font-medium text-foreground border-b border-border pb-1.5 mb-2">Basic Information</h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
              <DetailRow label="Plant Name" value={plant.name} compact />
              <DetailRow label="Accession" value={plant.accession} compact />
              <DetailRow label="Species" value={plant.species} compact />
              <DetailRow label="Category" value={categoryLabel} compact />
              <DetailRow label="Status" value={statusLabel} compact />
                <DetailRow icon={MapPin} label="Location" value={plant.location} compact />
                <DetailRow icon={Ruler} label="Height" value={formatHeight(plant.height, preferences.unit)} compact />
                <DetailRow icon={Ruler} label="Width / Spread" value={formatHeight(plant.width, preferences.unit)} compact />
                <DetailRow
                  icon={CalendarIcon}
                  label="Date Planted"
                  value={plant.datePlanted ? format(new Date(plant.datePlanted), "MMM d, yyyy") : undefined}
                  compact
                />
              </dl>
            </div>

          {lineageUiEnabled ? (
            <PlantLineageSection
              plant={plant}
              canEdit={Boolean(onUpdate)}
              offshootLabel={offshootLabel}
            />
          ) : null}

          {/* Row 2: Acquisition – spans first 2 columns */}
          <div className="md:col-span-2 space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
            <h3 className="text-sm font-medium text-foreground border-b border-border pb-2 mb-0">Acquisition</h3>
            {sellerLabel && (
              <p className="text-xs text-muted-foreground">Listed by {sellerLabel}</p>
            )}
            <dl className="space-y-1.5">
              <DetailRow icon={Store} label="Source" value={plant.source} compact />
              <DetailRow
                label="Purchase Date"
                value={plant.purchaseDate ? format(new Date(plant.purchaseDate), "MMM d, yyyy") : undefined}
                compact
              />
              <DetailRow
                label="Purchase Price"
                value={formatCurrency(plant.purchasePrice, preferences.currency, moneyFx)}
                compact
              />
              <DetailRow
                label="Market Value"
                value={formatCurrency(plant.marketValue, preferences.currency, moneyFx)}
                compact
              />
              <DetailRow
                label="Ready to sell"
                value={plant.forSale ? "Yes" : "No"}
                compact
              />
            </dl>
          </div>

          {/* Row 3: Growing Conditions – spans first 2 columns */}
          <div className="md:col-span-2 space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
            <h3 className="text-sm font-medium text-foreground border-b border-border pb-2 mb-0">Growing Conditions</h3>
            <dl className="space-y-1.5">
              <DetailRow icon={Sun} label="Sunlight" value={plant.sunlight} compact />
              <DetailRow icon={Droplets} label="Watering Schedule" value={plant.wateringSchedule} compact />
              <DetailRow
                icon={Clock}
                label="Last Watered"
                value={plant.lastWatered ? format(new Date(plant.lastWatered), "MMM d, yyyy") : undefined}
                compact
              />
            </dl>
          </div>

          {/* Row 4: Notes – list + add/edit, spans first 2 columns */}
          <div className="md:col-span-2 space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2 mb-2">
              <h3 className="text-sm font-medium text-foreground">Notes</h3>
              {onUpdate && (
                <Button type="button" size="sm" variant="outline" onClick={() => openNoteDialog()}>
                  Add note
                </Button>
              )}
            </div>
            {notesList.length === 0 ? (
              <p className="text-xs text-muted-foreground">No notes yet.</p>
            ) : (
              <div className="rounded-md border border-border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left font-medium p-2 w-28">Date</th>
                      <th className="text-left font-medium p-2">Content</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notesList.map((note) => (
                      <tr
                        key={note.id}
                        className="border-b border-border last:border-0 hover:bg-muted/30 cursor-pointer"
                        onClick={() => openNoteDialog(note)}
                      >
                        <td className="p-2 text-muted-foreground whitespace-nowrap">
                          {note.date ? format(new Date(note.date), "MMM d, yyyy") : "—"}
                        </td>
                        <td className="p-2 text-foreground truncate max-w-[200px]" title={note.content}>
                          {note.content || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogTitle className="font-medium text-foreground">
                  {editingNote ? "View / Edit note" : "Add note"}
                </DialogTitle>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Popover open={noteDatePickerOpen} onOpenChange={setNoteDatePickerOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={`w-full justify-start text-left font-normal ${noteFormErrors.date ? "border-destructive" : ""}`}
                        >
                          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                          {noteFormDate ? format(new Date(noteFormDate), "MMM d, yyyy") : "Select date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                        <Calendar
                          mode="single"
                          selected={noteFormDate ? new Date(noteFormDate) : undefined}
                          onSelect={(date) => {
                            if (date) {
                              setNoteFormDate(format(date, "yyyy-MM-dd"))
                              setNoteDatePickerOpen(false)
                            }
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {noteFormErrors.date && (
                      <p className="text-xs text-destructive">{noteFormErrors.date}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="note-content">Content</Label>
                    <textarea
                      id="note-content"
                      rows={4}
                      value={noteFormContent}
                      onChange={(e) => setNoteFormContent(e.target.value)}
                      className={`flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${noteFormErrors.content ? "border-destructive" : ""}`}
                      placeholder="Enter note content..."
                    />
                    {noteFormErrors.content && (
                      <p className="text-xs text-destructive">{noteFormErrors.content}</p>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setNoteDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="button" onClick={saveNote} disabled={noteSaving}>
                      {noteSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Column 3: Gallery + Photos + Documents + Offspring – spans rows 1–3 on md */}
          <div className="md:col-start-3 md:row-start-1 md:row-span-3 space-y-4 self-start">
            <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <h3 className="text-sm font-medium text-foreground border-b border-border pb-2 mb-0">Gallery</h3>
              <div className="grid grid-cols-1 gap-2">
                {imageSlots.map((src, i) => {
                const isRealImage = src !== "/placeholder.svg" && i < images.length
                const isPrimary = primaryIndex === i
                return (
                  <div
                    key={i}
                    className="relative aspect-video w-full overflow-hidden rounded-lg bg-muted/50 ring-1 ring-border/50"
                  >
                    <button
                      type="button"
                      onClick={() => setFullSizeImageIndex(i)}
                      className="absolute inset-0 z-0 w-full h-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-inset"
                    >
                      <Image
                        src={src}
                        alt={`${plant.name} – image ${i + 1}`}
                        fill
                        className="object-cover"
                        sizes="120px"
                      />
                    </button>
                    {canSetDashboardImage && isRealImage && (
                      <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-1 bg-foreground/60 p-1.5">
                        {isPrimary ? (
                          <span className="text-[10px] text-primary-foreground truncate">Dashboard</span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSetAsDashboardImage(i) }}
                            disabled={settingPrimaryIndex !== null}
                            className="text-[10px] text-primary-foreground bg-primary hover:bg-primary/90 px-1.5 py-0.5 rounded disabled:opacity-70"
                          >
                            {settingPrimaryIndex === i ? "…" : "Set"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              </div>
            </div>
            <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2 mb-2">
                <h3 className="text-sm font-medium text-foreground">Photos</h3>
                {onUpdate && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      id="detail-photo-upload"
                      onChange={handleDetailImageUpload}
                      disabled={uploading}
                    />
                    <label
                      htmlFor="detail-photo-upload"
                      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-accent hover:text-accent-foreground ${uploading ? "pointer-events-none opacity-70" : ""}`}
                    >
                      {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      {uploading ? "Uploading…" : "Upload images"}
                    </label>
                  </>
                )}
              </div>
              {photoRecordsList.length === 0 ? (
                <p className="text-xs text-muted-foreground">No photos yet.</p>
              ) : (
                <div className="rounded-md border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="text-left font-medium p-2 w-16">Photo</th>
                        <th className="text-left font-medium p-2 w-28">Date uploaded</th>
                        <th className="text-left font-medium p-2">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {photoRecordsList.map((photo, idx) => (
                        <tr
                          key={photo.url.slice(0, 40) + idx}
                          className="border-b border-border last:border-0 hover:bg-muted/30 cursor-pointer"
                          onClick={() => openPhotoDialog(photo)}
                        >
                          <td className="p-2">
                            <div className="relative w-12 h-12 rounded overflow-hidden bg-muted/50 shrink-0">
                              <Image
                                src={photo.url}
                                alt=""
                                fill
                                className="object-cover"
                                sizes="48px"
                              />
                            </div>
                          </td>
                          <td className="p-2 text-muted-foreground whitespace-nowrap">
                            {photo.uploadedAt ? format(new Date(photo.uploadedAt), "MMM d, yyyy") : "—"}
                          </td>
                          <td className="p-2 text-foreground truncate max-w-[180px]" title={photo.note ?? ""}>
                            {photo.note ? photo.note : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Dialog open={photoDialogOpen} onOpenChange={setPhotoDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                  <DialogTitle className="font-medium text-foreground">Photo</DialogTitle>
                  {selectedPhoto && (
                    <div className="space-y-4 pt-2">
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-muted/50">
                        <Image
                          src={selectedPhoto.url}
                          alt=""
                          fill
                          className="object-contain"
                          sizes="(max-width: 512px) 100vw, 512px"
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Uploaded {selectedPhoto.uploadedAt ? format(new Date(selectedPhoto.uploadedAt), "MMM d, yyyy") : "—"}
                      </p>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-foreground">Note</Label>
                        {onUpdate ? (
                          <>
                            <textarea
                              rows={3}
                              value={photoNoteEdit}
                              onChange={(e) => setPhotoNoteEdit(e.target.value)}
                              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                              placeholder="Add a comment or note for this photo…"
                            />
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={savePhotoNote}
                                disabled={photoNoteSaving}
                              >
                                {photoNoteSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                {photoNoteSaving ? "Saving…" : "Save note"}
                              </Button>
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-foreground min-h-[2.5rem] rounded-md border border-border bg-muted/30 px-3 py-2">
                            {selectedPhoto.note ? selectedPhoto.note : "—"}
                          </p>
                        )}
                      </div>
                      {onUpdate && (
                        <div className="flex justify-end pt-2 border-t border-border">
                          <Button
                            type="button"
                            variant="destructive"
                            onClick={deletePhoto}
                            disabled={photoDeleting}
                          >
                            {photoDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            {photoDeleting ? "Deleting…" : "Delete photo"}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </div>
            <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <h3 className="text-sm font-medium text-foreground border-b border-border pb-2 mb-0 flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Documents
              </h3>
              {plant.documents && plant.documents.length > 0 ? (
                <ul className="space-y-1.5">
                  {plant.documents.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-2 rounded bg-background/50 px-2 py-1.5">
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-primary hover:underline truncate min-w-0"
                      >
                        {doc.name}
                      </a>
                      {doc.date && (
                        <span className="text-xs text-muted-foreground shrink-0">{format(new Date(doc.date), "MMM d")}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">No documents yet.</p>
              )}
              {onUpdate && (
                <>
                  <input
                    type="file"
                    accept=".pdf,image/*,.doc,.docx,.txt"
                    className="sr-only"
                    id="detail-doc-upload"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file || !onUpdate) return
                      const reader = new FileReader()
                      reader.onload = async () => {
                        const url = reader.result as string
                        const docs = [...(plant.documents || [])]
                        docs.push({
                          id: crypto.randomUUID(),
                          name: file.name,
                          url,
                          date: new Date().toISOString().split("T")[0],
                        })
                        const res = await fetch("/api/plants/update", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: plant.id,
                            userId: plant.userId,
                            updates: { documents: docs },
                          }),
                        })
                        if (res.ok) {
                          const data = await res.json()
                          onUpdate(data.plant)
                        }
                        e.target.value = ""
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                  <label
                    htmlFor="detail-doc-upload"
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-accent hover:text-accent-foreground"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload document
                  </label>
                </>
              )}
            </div>
            <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <h3 className="text-sm font-medium text-foreground border-b border-border pb-2 mb-0">Off-shoots, Suckers & Pups</h3>
              {plant.offspring && plant.offspring.length > 0 ? (
                <div className="space-y-1.5">
                  {plant.offspring.map((item, idx) => (
                    <div key={idx} className="rounded bg-background/50 px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize text-xs">
                          {item.type}
                        </Badge>
                        <span className="text-xs font-medium">{formatSize(item.size, preferences.unit)}</span>
                      </div>
                      {item.notes && <p className="mt-0.5 text-xs text-muted-foreground">{item.notes}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">None recorded.</p>
              )}
            </div>
          </div>

          {/* Charts row – UNDER Notes, full width: Growth | Flowering | New leaf sprouts */}
          <div className="mt-6 grid w-full grid-cols-1 items-stretch gap-4 md:col-span-3 md:grid-cols-3">
            <div className="flex h-full min-h-0 flex-col rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <h3 className="mb-3 flex shrink-0 items-center gap-2 border-b border-border pb-2 text-sm font-medium text-foreground">
                <TrendingUp className="h-4 w-4" />
                Growth over time
              </h3>
              <div className="flex min-h-0 flex-1 flex-col">
                <PlantGrowthChart plant={plant} preferences={preferences} onUpdate={onUpdate} />
              </div>
            </div>
            <div className="flex h-full min-h-0 flex-col rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <h3 className="mb-3 flex shrink-0 items-center gap-2 border-b border-border pb-2 text-sm font-medium text-foreground">
                <Flower2 className="h-4 w-4" />
                Flowering over time
              </h3>
              <div className="flex min-h-0 flex-1 flex-col">
                <PlantEventChart
                  plant={plant}
                  recordKey="floweringRecords"
                  title="Flowering"
                  lineColor="hsl(var(--chart-1))"
                  onUpdate={onUpdate}
                />
              </div>
            </div>
            <div className="flex h-full min-h-0 flex-col rounded-lg border border-border bg-secondary/20 p-4 pt-4">
              <h3 className="mb-3 flex shrink-0 items-center gap-2 border-b border-border pb-2 text-sm font-medium text-foreground">
                <Leaf className="h-4 w-4" />
                New leaf sprouts over time
              </h3>
              <div className="flex min-h-0 flex-1 flex-col">
                <PlantEventChart
                  plant={plant}
                  recordKey="leafSproutRecords"
                  title="New leaves"
                  lineColor="hsl(var(--chart-2))"
                  onUpdate={onUpdate}
                />
              </div>
            </div>
          </div>
        </div>
        </div>
    </>
  )
}

interface PlantDetailModalProps {
  plant: Plant | null
  open: boolean
  onClose: () => void
  onUpdate?: (plant: Plant) => void
  /** Called when user sets which image is shown on dashboard; dashboard can update card immediately */
  onSetDashboardImage?: (plantId: string, index: number) => void
  /** When viewing from marketplace, show who listed the plant */
  sellerLabel?: string
}

export function PlantDetailModal({ plant, open, onClose, onUpdate, onSetDashboardImage, sellerLabel }: PlantDetailModalProps) {
  const [lightboxOpen, setLightboxOpen] = React.useState(false)
  if (!plant) return null
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        className="max-h-[90vh] max-w-5xl flex flex-col border-border bg-card p-0 text-foreground overflow-hidden"
        onInteractOutside={(e) => {
          if (lightboxOpen) e.preventDefault()
        }}
      >
        <DialogTitle className="sr-only">{plant.name}</DialogTitle>
        <PlantDetailContent
          plant={plant}
          onUpdate={onUpdate}
          onSetDashboardImage={onSetDashboardImage}
          sellerLabel={sellerLabel}
          onLightboxOpenChange={setLightboxOpen}
        />
      </DialogContent>
    </Dialog>
  )
}

export function PlantGrowthChart({
  plant,
  preferences,
  onUpdate,
}: {
  plant: Plant
  preferences: { unit: "metric" | "imperial" }
  onUpdate?: (plant: Plant) => void
}) {
  const [addDate, setAddDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [addHeight, setAddHeight] = useState("")
  const [addNote, setAddNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [datePickerOpen, setDatePickerOpen] = useState(false)

  const records = plant.growthRecords || []
  const currentHeightCm = plant.height ? heightStringToCm(plant.height, preferences.unit) : null

  const chartData = React.useMemo(() => {
    const points: { date: string; height: number; display: string }[] = records
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        date: r.date,
        height: r.heightCm,
        display: formatLengthFromCm(r.heightCm, preferences.unit),
      }))
    if (currentHeightCm !== null && (points.length === 0 || points[points.length - 1].height !== currentHeightCm)) {
      const today = format(new Date(), "yyyy-MM-dd")
      if (!points.some((p) => p.date === today)) {
        points.push({
          date: today,
          height: currentHeightCm,
          display: formatLengthFromCm(currentHeightCm, preferences.unit),
        })
      }
    }
    return points.sort((a, b) => a.date.localeCompare(b.date))
  }, [records, currentHeightCm, preferences.unit])

  const handleAddRecord = async () => {
    setSaveError(null)
    const cm = addHeight.trim() ? heightStringToCm(addHeight.trim(), preferences.unit) : null
    if (cm === null || !onUpdate) {
      if (addHeight.trim()) {
        setSaveError(
          `Enter height with a unit (e.g. ${getHeightPlaceholder(preferences.unit)}) or a number only (${preferences.unit === "imperial" ? "inches" : "cm"}).`
        )
      }
      return
    }
    setSubmitting(true)
    try {
      const newRecords = [...records, { date: addDate, heightCm: cm, note: addNote.trim() || undefined }].sort(
        (a, b) => a.date.localeCompare(b.date)
      )
      const res = await fetch("/api/plants/update", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plant.id,
          userId: plant.userId,
          updates: { growthRecords: newRecords },
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; plant?: Plant }
      if (res.ok && data.plant) {
        onUpdate(data.plant)
        setAddHeight("")
        setAddNote("")
        setAddDate(format(new Date(), "yyyy-MM-dd"))
      } else {
        setSaveError(data.error || `Could not save (${res.status}).`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex h-[220px] shrink-0 flex-col justify-center">
        {chartData.length > 0 ? (
          <ChartContainer config={{ height: { label: "Height" } }} className="h-[220px] w-full">
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tickFormatter={(v) => format(new Date(v), "MMM d, yyyy")}
                className="text-xs"
              />
              <YAxis
                dataKey="height"
                tickFormatter={(v) => formatLengthFromCm(v, preferences.unit)}
                className="text-xs"
              />
              <Tooltip
                formatter={(value: number) => [formatLengthFromCm(value, preferences.unit), "Height"]}
                labelFormatter={(label) => format(new Date(label), "MMM d, yyyy")}
              />
              <Line type="monotone" dataKey="height" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ChartContainer>
        ) : (
          <p className="px-1 text-center text-xs text-muted-foreground">Add growth records below to see the chart.</p>
        )}
      </div>

      {onUpdate && (
        <div className="mt-auto flex shrink-0 flex-wrap items-end gap-2 rounded-lg border border-border bg-background/50 p-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Date</label>
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 w-36 justify-start text-left font-normal border-border bg-background text-foreground"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                  {addDate ? format(new Date(addDate), "MMM d, yyyy") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                <Calendar
                  mode="single"
                  selected={addDate ? new Date(addDate) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      setAddDate(format(date, "yyyy-MM-dd"))
                      setDatePickerOpen(false)
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Height</label>
            <Input
              type="text"
              placeholder={getHeightPlaceholder(preferences.unit)}
              value={addHeight}
              onChange={(e) => {
                setSaveError(null)
                setAddHeight(e.target.value)
              }}
              className="h-8 w-28"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Note (optional)</label>
            <Input
              type="text"
              placeholder="e.g. After repot"
              value={addNote}
              onChange={(e) => setAddNote(e.target.value)}
              className="h-8 w-40"
            />
          </div>
          <Button
            type="button"
            size="sm"
            className="h-8"
            onClick={handleAddRecord}
            disabled={!addHeight.trim() || submitting}
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add record"}
          </Button>
          {saveError ? <p className="w-full basis-full text-xs text-destructive">{saveError}</p> : null}
        </div>
      )}
    </div>
  )
}

type EventRecordKey = "floweringRecords" | "leafSproutRecords"

/** Normalize a record from DB (may use date/recordedAt, count/number) to { date, count }. */
function normalizeEventRecord(r: unknown): { date: string; count: number } | null {
  if (!r || typeof r !== "object") return null
  const o = r as Record<string, unknown>
  const dateRaw = o.date ?? o.recordedAt ?? o.recorded_at
  const dateStr = typeof dateRaw === "string" ? dateRaw.slice(0, 10) : null
  if (!dateStr) return null
  const countRaw = o.count ?? o.number
  const count = typeof countRaw === "number" && countRaw >= 0 ? countRaw : 1
  return { date: dateStr, count }
}

export function PlantEventChart({
  plant,
  recordKey,
  title,
  lineColor = "hsl(var(--primary))",
  onUpdate,
}: {
  plant: Plant
  recordKey: EventRecordKey
  title: string
  lineColor?: string
  onUpdate?: (plant: Plant) => void
}) {
  const [addDate, setAddDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [addCount, setAddCount] = useState("")
  const [addNote, setAddNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [datePickerOpen, setDatePickerOpen] = useState(false)

  const rawRecords = (plant[recordKey] || []) as unknown[]
  const records = React.useMemo(() => {
    return rawRecords
      .map(normalizeEventRecord)
      .filter((r): r is { date: string; count: number } => r !== null)
  }, [rawRecords])

  const chartData = React.useMemo(() => {
    const sorted = records.slice().sort((a, b) => a.date.localeCompare(b.date))
    let cumulative = 0
    return sorted.map((r) => {
      cumulative += r.count
      return {
        date: r.date,
        count: cumulative,
        added: r.count,
      }
    })
  }, [records])

  const handleAddRecord = async () => {
    if (!onUpdate) return
    setSubmitting(true)
    try {
      const countNum = addCount.trim() ? parseInt(addCount, 10) : undefined
      const validCount = countNum !== undefined && !Number.isNaN(countNum) && countNum >= 0 ? countNum : undefined
      const existingCanonical = rawRecords.map((r) => {
        const n = normalizeEventRecord(r)
        if (!n) return null
        const note = (r as Record<string, unknown>).note
        return { date: n.date, count: n.count, note: typeof note === "string" ? note : undefined }
      }).filter((r): r is { date: string; count: number; note?: string } => r !== null)
      const newRecords = [
        ...existingCanonical,
        { date: addDate, count: validCount ?? 1, note: addNote.trim() || undefined },
      ].sort((a, b) => a.date.localeCompare(b.date))
      const res = await fetch("/api/plants/update", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plant.id,
          userId: plant.userId,
          updates: { [recordKey]: newRecords },
        }),
      })
      if (res.ok) {
        const data = await res.json()
        onUpdate(data.plant)
        setAddCount("")
        setAddNote("")
        setAddDate(format(new Date(), "yyyy-MM-dd"))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex h-[220px] shrink-0 flex-col justify-center">
        {chartData.length > 0 ? (
          <ChartContainer config={{ count: { label: `Cumulative ${title}` } }} className="h-[220px] w-full">
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tickFormatter={(v) => format(new Date(v), "MMM d, yyyy")}
                className="text-xs"
              />
              <YAxis dataKey="count" className="text-xs" allowDecimals={false} />
              <Tooltip
                formatter={(value: number, _name: string, props: { payload?: { added?: number } }) => [
                  props?.payload?.added != null ? `Total: ${value} (added: ${props.payload.added})` : value,
                  "Cumulative",
                ]}
                labelFormatter={(label) => format(new Date(label), "MMM d, yyyy")}
              />
              <Line type="monotone" dataKey="count" stroke={lineColor} strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ChartContainer>
        ) : (
          <p className="px-1 text-center text-xs text-muted-foreground">
            Add records below to see the chart. Data is loaded from the database for this plant.
          </p>
        )}
      </div>

      {onUpdate && (
        <div className="mt-auto flex shrink-0 flex-wrap items-end gap-2 rounded-lg border border-border bg-background/50 p-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Date</label>
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 w-36 justify-start text-left font-normal border-border bg-background text-foreground"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                  {addDate ? format(new Date(addDate), "MMM d, yyyy") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                <Calendar
                  mode="single"
                  selected={addDate ? new Date(addDate) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      setAddDate(format(date, "yyyy-MM-dd"))
                      setDatePickerOpen(false)
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Count (optional)</label>
            <Input
              type="number"
              min={1}
              placeholder="1"
              value={addCount}
              onChange={(e) => setAddCount(e.target.value)}
              className="h-8 w-24"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Note (optional)</label>
            <Input
              type="text"
              placeholder="e.g. First bloom"
              value={addNote}
              onChange={(e) => setAddNote(e.target.value)}
              className="h-8 w-40"
            />
          </div>
          <Button
            type="button"
            size="sm"
            className="h-8"
            onClick={handleAddRecord}
            disabled={submitting}
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add record"}
          </Button>
        </div>
      )}
    </div>
  )
}

function DetailRow({
  icon: Icon,
  label,
  value,
  compact,
}: {
  icon?: React.ComponentType<{ className?: string }>
  label: string
  value: string | undefined
  compact?: boolean
}) {
  const display = value != null && String(value).trim() ? String(value) : "—"
  if (compact) {
    return (
      <div className="flex items-center gap-2 rounded border border-border bg-muted/30 px-2 py-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <span className="text-xs text-muted-foreground">{label}:</span>{" "}
          <span className="text-xs font-medium text-foreground">{display}</span>
        </div>
      </div>
    )
  }
  return (
    <div className="flex items-start gap-3 overflow-visible rounded-lg border border-border bg-muted/30 px-4 py-3.5">
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <div className="min-w-0 flex-1 overflow-visible">
        <dt className="text-xs font-medium leading-5 text-muted-foreground">{label}</dt>
        <dd className="mt-1 text-sm font-medium leading-snug text-foreground">{display}</dd>
      </div>
    </div>
  )
}

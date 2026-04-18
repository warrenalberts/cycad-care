"use client"

import type { MouseEvent } from "react"
import Image from "next/image"
import { format } from "date-fns"
import { Calendar as CalendarIcon, FileText, MapPin, Ruler, Upload, Loader2 } from "lucide-react"
import type { Plant } from "@/components/plant-card"
import { Button } from "@/components/ui/button"
import { formatHeight } from "@/lib/format-units"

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

export interface PlantDetailPageBentoAppendixProps {
  plant: Plant
  statusLabel: string
  categoryLabel: string
  preferences: { unit: "metric" | "imperial"; currency: string }
  notesList: { id: string; date: string; content: string }[]
  onOpenNoteDialog: (note?: { id: string; date: string; content: string }) => void
  onUpdate?: (plant: Plant) => void
  imageSlots: string[]
  images: string[]
  primaryIndex: number
  canSetDashboardImage: boolean
  settingPrimaryIndex: number | null
  onImageClick: (index: number) => void
  onSetDashboardImage: (index: number, e: MouseEvent) => void
  photoRecordsList: { url: string; uploadedAt: string; note?: string }[]
  onOpenPhotoDialog: (photo: { url: string; uploadedAt: string; note?: string }) => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  uploading: boolean
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function PlantDetailPageBentoAppendix({
  plant,
  statusLabel,
  categoryLabel,
  preferences,
  notesList,
  onOpenNoteDialog,
  onUpdate,
  imageSlots,
  images,
  primaryIndex,
  canSetDashboardImage,
  settingPrimaryIndex,
  onImageClick,
  onSetDashboardImage,
  photoRecordsList,
  onOpenPhotoDialog,
  fileInputRef,
  uploading,
  onPhotoUpload,
}: PlantDetailPageBentoAppendixProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-secondary/20 p-4">
        <h3 className="mb-2 border-b border-border pb-2 text-sm font-medium text-foreground">Basic Information</h3>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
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

      <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2">
          <h3 className="text-sm font-medium text-foreground">Notes</h3>
          {onUpdate && (
            <Button type="button" size="sm" variant="outline" onClick={() => onOpenNoteDialog()}>
              Add note
            </Button>
          )}
        </div>
        {notesList.length === 0 ? (
          <p className="text-xs text-muted-foreground">No notes yet.</p>
        ) : (
          <div className="overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="w-28 p-2 text-left font-medium">Date</th>
                  <th className="p-2 text-left font-medium">Content</th>
                </tr>
              </thead>
              <tbody>
                {notesList.map((note) => (
                  <tr
                    key={note.id}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/30"
                    onClick={() => onOpenNoteDialog(note)}
                  >
                    <td className="whitespace-nowrap p-2 text-muted-foreground">
                      {note.date ? format(new Date(note.date), "MMM d, yyyy") : "—"}
                    </td>
                    <td className="max-w-[200px] truncate p-2 text-foreground" title={note.content}>
                      {note.content || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
        <h3 className="mb-0 border-b border-border pb-2 text-sm font-medium text-foreground">Gallery</h3>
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
                  onClick={() => onImageClick(i)}
                  className="absolute inset-0 h-full w-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-inset"
                >
                  <Image
                    src={src}
                    alt={`${plant.name} – image ${i + 1}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 480px"
                  />
                </button>
                {canSetDashboardImage && isRealImage && (
                  <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-1 bg-foreground/60 p-1.5">
                    {isPrimary ? (
                      <span className="truncate text-[10px] text-primary-foreground">Dashboard</span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => onSetDashboardImage(i, e)}
                        disabled={settingPrimaryIndex !== null}
                        className="rounded bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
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
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2">
          <h3 className="text-sm font-medium text-foreground">Photos</h3>
          {onUpdate && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                id="detail-photo-upload-bento"
                onChange={onPhotoUpload}
                disabled={uploading}
              />
              <label
                htmlFor="detail-photo-upload-bento"
                className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent hover:text-accent-foreground ${uploading ? "pointer-events-none opacity-70" : ""}`}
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
          <div className="overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="w-16 p-2 text-left font-medium">Photo</th>
                  <th className="w-28 p-2 text-left font-medium">Date uploaded</th>
                  <th className="p-2 text-left font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {photoRecordsList.map((photo, idx) => (
                  <tr
                    key={photo.url.slice(0, 40) + idx}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/30"
                    onClick={() => onOpenPhotoDialog(photo)}
                  >
                    <td className="p-2">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-muted/50">
                        <Image src={photo.url} alt="" fill className="object-cover" sizes="48px" />
                      </div>
                    </td>
                    <td className="whitespace-nowrap p-2 text-muted-foreground">
                      {photo.uploadedAt ? format(new Date(photo.uploadedAt), "MMM d, yyyy") : "—"}
                    </td>
                    <td className="max-w-[180px] truncate p-2 text-foreground" title={photo.note ?? ""}>
                      {photo.note ? photo.note : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-4 pt-4">
        <h3 className="mb-0 flex items-center gap-2 border-b border-border pb-2 text-sm font-medium text-foreground">
          <FileText className="h-4 w-4" />
          Documents
        </h3>
        {plant.documents && plant.documents.length > 0 ? (
          <ul className="space-y-1.5">
            {plant.documents.map((doc) => (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-2 rounded bg-background/50 px-2 py-1.5"
              >
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 truncate text-xs font-medium text-primary hover:underline"
                >
                  {doc.name}
                </a>
                {doc.date && (
                  <span className="shrink-0 text-xs text-muted-foreground">{format(new Date(doc.date), "MMM d")}</span>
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
              id="detail-doc-upload-bento"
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
              htmlFor="detail-doc-upload-bento"
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent hover:text-accent-foreground"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload document
            </label>
          </>
        )}
      </div>
    </div>
  )
}

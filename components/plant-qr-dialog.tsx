"use client"

import { useEffect, useState } from "react"
import QRCode from "react-qr-code"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export function PlantQrDialog({
  open,
  onOpenChange,
  plantId,
  plantName,
  accession,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  plantId: string
  plantName: string
  accession?: string
}) {
  const [url, setUrl] = useState("")

  useEffect(() => {
    if (!open || !plantId) return
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "")
    setUrl(`${origin}/plant/${encodeURIComponent(plantId)}`)
  }, [open, plantId])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md print:shadow-none">
        <DialogHeader>
          <DialogTitle>Plant QR code</DialogTitle>
          <p className="text-sm text-muted-foreground font-normal">
            Scan to open this plant in the app (login required). Label:{" "}
            <span className="font-medium text-foreground">{accession ?? plantId}</span>
            {plantName ? ` — ${plantName}` : null}
          </p>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-4 print:p-2">
          {url ? (
            <div className="rounded-lg border border-border bg-white p-4 print:border-0">
              <QRCode value={url} size={220} level="M" />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Preparing…</p>
          )}
          <p className="max-w-full break-all text-center text-xs text-muted-foreground">{url}</p>
          <div className="flex flex-wrap justify-center gap-2 print:hidden">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => url && window.open(url, "_blank", "noopener,noreferrer")}
            >
              Open link
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

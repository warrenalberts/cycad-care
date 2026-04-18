"use client"

import { useCallback, useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Leaf } from "lucide-react"
import type { Plant } from "@/components/plant-card"
import { PlantDetailContent } from "@/components/plant-detail-modal"
import { Button } from "@/components/ui/button"

export default function PlantDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = typeof params.id === "string" ? params.id : ""
  const [plant, setPlant] = useState<Plant | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (!id) {
      setLoading(false)
      setNotFound(true)
      return
    }
    let cancelled = false
    async function fetchPlant() {
      try {
        const res = await fetch(`/api/plants/${encodeURIComponent(id)}`, { credentials: "same-origin" })
        if (res.status === 404) {
          if (!cancelled) setNotFound(true)
          return
        }
        if (!res.ok) {
          if (!cancelled) setNotFound(true)
          return
        }
        const data = await res.json()
        if (!cancelled && data.plant) setPlant(data.plant)
        else if (!cancelled) setNotFound(true)
      } catch {
        if (!cancelled) setNotFound(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchPlant()
    return () => {
      cancelled = true
    }
  }, [id])

  const handleUpdate = useCallback((updated: Plant) => {
    setPlant(updated)
  }, [])

  const handleSetDashboardImage = useCallback((plantId: string, index: number) => {
    try {
      localStorage.setItem(`plant-dashboard-image-${plantId}`, String(index))
    } catch {
      // ignore
    }
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <Leaf className="h-6 w-6 animate-pulse text-primary" />
        </div>
        <p className="text-sm text-muted-foreground">Loading plant…</p>
      </div>
    )
  }

  if (notFound || !plant) {
    return (
      <div className="p-6">
        <button
          type="button"
          onClick={() => router.back()}
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-8">
          <p className="font-medium text-foreground">Plant not found</p>
          <p className="text-sm text-muted-foreground">It may have been removed or you don't have access to it.</p>
          <Button variant="outline" onClick={() => router.back()} className="mt-2">
            Back
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-0">
      <div className="shrink-0 bg-card px-6 py-3">
        <div className="flex items-center gap-4 w-full">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <div className="w-full p-6">
          <PlantDetailContent
            plant={plant}
            onUpdate={handleUpdate}
            onSetDashboardImage={handleSetDashboardImage}
            sellerLabel={undefined}
            layout="bento-editorial"
          />
        </div>
      </div>
    </div>
  )
}

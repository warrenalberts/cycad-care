"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"

const STORAGE_KEY = "plant-portal-selected-garden"

export interface Garden {
  id: string
  userId: string
  name: string
  width: number
  height: number
  plantPositions: Array<{ plantId: string; x: number; y: number; zoneLabel: string }>
}

interface GardenContextType {
  gardens: Garden[]
  selectedGardenId: string | "all"
  setSelectedGardenId: (id: string | "all") => void
  refetchGardens: () => Promise<void>
  createGarden: (name: string) => Promise<Garden | null>
  isLoading: boolean
}

const GardenContext = createContext<GardenContextType | undefined>(undefined)

function getStoredGardenId(userId: string | undefined): string | "all" {
  if (typeof window === "undefined" || !userId) return "all"
  try {
    const key = `${STORAGE_KEY}-${userId}`
    const s = localStorage.getItem(key)
    if (!s) return "all"
    return s as string
  } catch {
    return "all"
  }
}

function setStoredGardenId(userId: string, id: string | "all") {
  try {
    localStorage.setItem(`${STORAGE_KEY}-${userId}`, id)
  } catch {
    // ignore
  }
}

export function GardenProvider({ children, userId }: { children: ReactNode; userId: string | null }) {
  const [gardens, setGardens] = useState<Garden[]>([])
  const [selectedGardenId, setSelectedState] = useState<string | "all">("all")
  const [isLoading, setIsLoading] = useState(true)

  const refetchGardens = useCallback(async () => {
    if (!userId) {
      setGardens([])
      setIsLoading(false)
      return
    }
    try {
      const res = await fetch(`/api/garden?userId=${encodeURIComponent(userId)}`)
      const data = await res.json()
      const list = data.gardens ?? (data.garden ? [data.garden] : [])
      setGardens(Array.isArray(list) ? list : [])
    } catch {
      setGardens([])
    } finally {
      setIsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setGardens([])
      setIsLoading(false)
      return
    }
    setSelectedState(getStoredGardenId(userId))
    refetchGardens()
  }, [userId, refetchGardens])

  const setSelectedGardenId = useCallback(
    (id: string | "all") => {
      if (userId) setStoredGardenId(userId, id)
      setSelectedState(id)
    },
    [userId]
  )

  const createGarden = useCallback(
    async (name: string): Promise<Garden | null> => {
      if (!userId) return null
      try {
        const res = await fetch("/api/garden", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, name, width: 1000, height: 600 }),
        })
        if (!res.ok) return null
        const data = await res.json()
        const garden = data.garden as Garden
        if (garden) {
          setGardens((prev) => [...prev, garden])
          setSelectedGardenId(garden.id)
          return garden
        }
        return null
      } catch {
        return null
      }
    },
    [userId, setSelectedGardenId]
  )

  return (
    <GardenContext.Provider
      value={{
        gardens,
        selectedGardenId,
        setSelectedGardenId,
        refetchGardens,
        createGarden,
        isLoading,
      }}
    >
      {children}
    </GardenContext.Provider>
  )
}

export function useGarden() {
  const context = useContext(GardenContext)
  if (context === undefined) {
    throw new Error("useGarden must be used within a GardenProvider")
  }
  return context
}

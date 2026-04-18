"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { useAuth } from "@/lib/auth-context"

export interface StatusItem {
  id: string
  label: string
}

export interface CategoryItem {
  id: string
  label: string
}

export interface SunlightItem {
  id: string
  label: string
}

export interface OffshootTypeItem {
  id: string
  label: string
}

export interface SpeciesItem {
  id: string
  label: string
}

interface SiteDataContextType {
  statuses: StatusItem[]
  categories: CategoryItem[]
  sunlight: SunlightItem[]
  offshootTypes: OffshootTypeItem[]
  species: SpeciesItem[]
}

const SiteDataContext = createContext<SiteDataContextType>({ statuses: [], categories: [], sunlight: [], offshootTypes: [], species: [] })

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [statuses, setStatuses] = useState<StatusItem[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [sunlight, setSunlight] = useState<SunlightItem[]>([])
  const [offshootTypes, setOffshootTypes] = useState<OffshootTypeItem[]>([])
  const [species, setSpecies] = useState<SpeciesItem[]>([])

  const load = () => {
    Promise.all([
      fetch("/api/plant-statuses").then((r) => (r.ok ? r.json() : { statuses: [] })),
      fetch("/api/plant-categories").then((r) => (r.ok ? r.json() : { categories: [] })),
      fetch("/api/plant-sunlight").then((r) => (r.ok ? r.json() : { sunlight: [] })),
      fetch("/api/plant-offshoot-types").then((r) => (r.ok ? r.json() : { offshootTypes: [] })),
      fetch("/api/plant-species").then((r) => (r.ok ? r.json() : { species: [] })),
    ])
      .then(([s, c, sun, off, sp]) => {
        setStatuses(s.statuses ?? [])
        setCategories(c.categories ?? [])
        setSunlight(sun.sunlight ?? [])
        setOffshootTypes(off.offshootTypes ?? [])
        setSpecies(sp.species ?? [])
      })
      .catch(() => {})
  }

  useEffect(() => {
    if (!user?.id) {
      setStatuses([])
      setCategories([])
      setSunlight([])
      setOffshootTypes([])
      setSpecies([])
      return
    }
    load()
    const handler = () => load()
    window.addEventListener("site-data-updated", handler)
    return () => window.removeEventListener("site-data-updated", handler)
  }, [user?.id])

  return (
    <SiteDataContext.Provider value={{ statuses, categories, sunlight, offshootTypes, species }}>
      {children}
    </SiteDataContext.Provider>
  )
}

export function useSiteData() {
  return useContext(SiteDataContext)
}

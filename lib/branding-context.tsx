"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"

interface Branding {
  appName: string
  tagline: string
  appIconKey: string
}

const defaults: Branding = {
  appName: "GreenThumb",
  tagline: "Garden Portal",
  appIconKey: "Leaf",
}

const BrandingContext = createContext<Branding>(defaults)

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<Branding>(defaults)

  const load = () => {
    fetch("/api/branding")
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (!data) return
        setBranding({
          appName: data.appName ?? defaults.appName,
          tagline: data.tagline ?? defaults.tagline,
          appIconKey: data.appIconKey ?? defaults.appIconKey,
        })
      })
      .catch(() => {})
  }

  useEffect(() => {
    load()
    const handler = () => load()
    window.addEventListener("branding-updated", handler)
    return () => window.removeEventListener("branding-updated", handler)
  }, [])

  return (
    <BrandingContext.Provider value={branding}>
      {children}
    </BrandingContext.Provider>
  )
}

export function useBranding() {
  return useContext(BrandingContext)
}

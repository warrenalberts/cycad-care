"use client"

import { useState, useEffect, useMemo } from "react"
import { useAuth } from "@/lib/auth-context"

interface TierDef {
  id: string
  name: string
  maxPlants: number
  maxImagesPerPlant: number
  menuItems: string[]
}

/** Same visibility rules as the main sidebar (tier / user.menuItems / admin). */
export function useAllowedMenuViews(): Set<string> {
  const { user, refreshUser } = useAuth()
  const isAdmin = user?.role === "admin"
  const [tiers, setTiers] = useState<TierDef[]>([])
  const [menuRefreshed, setMenuRefreshed] = useState(false)

  useEffect(() => {
    if (isAdmin || !user?.id) return
    fetch("/api/tier-limits", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => setTiers(Array.isArray(data.tiers) ? data.tiers : []))
      .catch(() => setTiers([]))
  }, [isAdmin, user?.id])

  useEffect(() => {
    if (isAdmin || !user?.id || menuRefreshed) return
    if (Array.isArray(user.menuItems)) return
    void refreshUser().then(() => setMenuRefreshed(true))
  }, [isAdmin, user?.id, user?.menuItems, menuRefreshed, refreshUser])

  return useMemo(() => {
    if (isAdmin) return new Set(["admin", "payments", "emails", "tiers", "plant-config", "system-config", "germplasm"])
    if (Array.isArray(user?.menuItems)) return new Set(user.menuItems)
    const planId = user?.plan ?? "free"
    const tier = tiers.find((t) => t.id === planId) ?? tiers[0]
    if (tier && Array.isArray(tier.menuItems)) return new Set(tier.menuItems)
    return new Set(["dashboard"])
  }, [isAdmin, user?.menuItems, user?.plan, tiers])
}

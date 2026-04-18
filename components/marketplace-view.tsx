"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { usePreferences } from "@/lib/preferences-context"
import { PlantCard } from "@/components/plant-card"
import type { Plant } from "@/components/plant-card"
import { Leaf, Loader2, Store, Users } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getCurrencySymbol, formatHeight } from "@/lib/format-units"
import { convertLedgerAmountToDisplay, convertDisplayAmountToLedger, formatAmountForInput } from "@/lib/fx"

type PlantForSale = Plant & { seller?: { id: string; name: string } }

export function MarketplaceView() {
  const router = useRouter()
  const { user } = useAuth()
  const { preferences, moneyFx } = usePreferences()
  const [myPlants, setMyPlants] = useState<Plant[]>([])
  const [friendsListings, setFriendsListings] = useState<PlantForSale[]>([])
  const [loadingMine, setLoadingMine] = useState(true)
  const [loadingFriends, setLoadingFriends] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})

  const plantsValueKey = useMemo(
    () => myPlants.map((p) => `${p.id}:${p.marketValue ?? ""}`).join("|"),
    [myPlants]
  )

  useEffect(() => {
    setPriceDrafts(() => {
      const next: Record<string, string> = {}
      for (const p of myPlants) {
        const d = convertLedgerAmountToDisplay(p.marketValue ?? null, preferences.currency, moneyFx)
        next[p.id] = d != null ? formatAmountForInput(d) : ""
      }
      return next
    })
  }, [plantsValueKey, preferences.currency, moneyFx])

  const savePlantUpdate = useCallback(
    async (plant: Plant, updates: Partial<Pick<Plant, "forSale" | "marketValue" | "saleVisibility">>) => {
      if (!user?.id) return
      setSavingId(plant.id)
      try {
        const res = await fetch("/api/plants/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: plant.id,
            userId: user.id,
            updates,
          }),
        })
        if (res.ok) {
          const { plant: updated } = await res.json()
          setMyPlants((prev) => prev.map((p) => (p.id === plant.id ? { ...p, ...updated } : p)))
        }
      } finally {
        setSavingId(null)
      }
    },
    [user?.id]
  )

  useEffect(() => {
    if (!user?.id) {
      setLoadingMine(false)
      setLoadingFriends(false)
      return
    }
    setLoadingMine(true)
    fetch(`/api/plants?userId=${encodeURIComponent(user.id)}`)
      .then((res) => res.json())
      .then((data) => setMyPlants(data.plants || []))
      .catch(() => setMyPlants([]))
      .finally(() => setLoadingMine(false))
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    setLoadingFriends(true)
    fetch(`/api/plants/for-sale?viewerUserId=${encodeURIComponent(user.id)}`)
      .then((res) => res.json())
      .then((data) => setFriendsListings(data.plants || []))
      .catch(() => setFriendsListings([]))
      .finally(() => setLoadingFriends(false))
  }, [user?.id])

  const loading = loadingMine && loadingFriends

  if (loading && myPlants.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-2">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading marketplace…</p>
      </div>
    )
  }

  const currencySymbol = getCurrencySymbol(preferences.currency)

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6 space-y-10">
      <div>
        <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Marketplace</h1>
        <p className="mt-1 text-muted-foreground">
          List your plants for sale and browse listings from friends.
        </p>
      </div>

      {/* Sell from your garden — main place to set price and visibility */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="h-5 w-5" />
            Sell from your garden
          </CardTitle>
          <CardDescription>
            Choose plants to list, set a price, and decide who can see them (friends only or everyone).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingMine ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading your plants…</span>
            </div>
          ) : myPlants.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center">
              You don’t have any plants yet. Add plants in your Garden, then come back here to list them.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left font-medium p-3">Plant</th>
                      <th className="text-left font-medium p-3 w-24">Size</th>
                      <th className="text-left font-medium p-3 w-28">Price ({currencySymbol})</th>
                      <th className="text-left font-medium p-3 w-32">List for sale</th>
                      <th className="text-left font-medium p-3 w-40">Visible to</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myPlants.map((plant) => (
                      <tr key={plant.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => router.push(`/plant/${plant.id}`)}
                            className="flex items-center gap-3 w-full text-left rounded-md hover:bg-muted/50 -m-1 p-1 transition-colors group"
                          >
                            <div className="relative h-10 w-10 rounded-md overflow-hidden bg-muted shrink-0">
                              {plant.images?.[0] ? (
                                <Image
                                  src={plant.images[0]}
                                  alt=""
                                  fill
                                  className="object-cover"
                                  sizes="40px"
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center">
                                  <Leaf className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                            </div>
                            <span className="font-medium group-hover:text-primary group-hover:underline underline-offset-2">
                              {plant.name}
                            </span>
                          </button>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          {formatHeight(plant.height, preferences.unit)}
                        </td>
                        <td className="p-3">
                          <Input
                            type="text"
                            inputMode="decimal"
                            placeholder="0"
                            className="w-24 h-9"
                            value={priceDrafts[plant.id] ?? ""}
                            onChange={(e) => {
                              setPriceDrafts((prev) => ({ ...prev, [plant.id]: e.target.value }))
                            }}
                            onBlur={() => {
                              const raw = (priceDrafts[plant.id] ?? "").trim()
                              if (raw === "") {
                                const d = convertLedgerAmountToDisplay(
                                  plant.marketValue ?? null,
                                  preferences.currency,
                                  moneyFx
                                )
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [plant.id]: d != null ? formatAmountForInput(d) : "",
                                }))
                                return
                              }
                              const num = parseFloat(raw.replace(",", "."))
                              if (Number.isNaN(num)) {
                                const d = convertLedgerAmountToDisplay(
                                  plant.marketValue ?? null,
                                  preferences.currency,
                                  moneyFx
                                )
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [plant.id]: d != null ? formatAmountForInput(d) : "",
                                }))
                                return
                              }
                              const ledger = convertDisplayAmountToLedger(num, preferences.currency, moneyFx)
                              const prev = plant.marketValue
                              const changed =
                                prev == null || Number.isNaN(prev)
                                  ? !Number.isNaN(ledger)
                                  : Math.abs(ledger - prev) > 1e-9
                              if (changed) {
                                savePlantUpdate(plant, { marketValue: ledger })
                              }
                            }}
                            disabled={!!savingId}
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={!!plant.forSale}
                              onCheckedChange={(checked) => {
                                setMyPlants((prev) =>
                                  prev.map((p) =>
                                    p.id === plant.id
                                      ? {
                                          ...p,
                                          forSale: checked,
                                          saleVisibility: p.saleVisibility ?? "friends",
                                        }
                                      : p
                                  )
                                )
                                savePlantUpdate(plant, {
                                  forSale: checked,
                                  saleVisibility: plant.saleVisibility ?? "friends",
                                })
                              }}
                              disabled={!!savingId}
                            />
                            {savingId === plant.id && (
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <Select
                            value={plant.forSale ? (plant.saleVisibility ?? "friends") : "friends"}
                            onValueChange={(value: "friends" | "everyone") => {
                              setMyPlants((prev) =>
                                prev.map((p) =>
                                  p.id === plant.id ? { ...p, saleVisibility: value } : p
                                )
                              )
                              savePlantUpdate(plant, { saleVisibility: value })
                            }}
                            disabled={!plant.forSale || !!savingId}
                          >
                            <SelectTrigger className="h-9 w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="friends">Friends only</SelectItem>
                              <SelectItem value="everyone">Everyone</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* From your friends */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            From your friends
          </CardTitle>
          <CardDescription>
            Plants listed for sale by people who have you as a friend (or listed to everyone).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingFriends ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading listings…</span>
            </div>
          ) : friendsListings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
              <Leaf className="mb-3 h-12 w-12 text-muted-foreground/50" />
              <p className="text-center text-muted-foreground">
                No plants for sale right now from your friends. Add friends or ask them to list plants here.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {friendsListings.map((plant) => (
                <div key={plant.id} className="relative">
                  <PlantCard plant={plant} onClick={(p) => router.push(`/plant/${p.id}`)} />
                  {plant.seller && (
                    <p className="mt-2 text-xs text-muted-foreground">Listed by {plant.seller.name}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      </div>
    </div>
  )
}

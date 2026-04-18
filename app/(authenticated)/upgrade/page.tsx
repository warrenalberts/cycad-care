"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, Check, ArrowRight } from "lucide-react"

interface TierOption {
  id: string
  name: string
  maxPlants: number
  maxImagesPerPlant: number
  menuItems: string[]
  amount?: number
  currency?: string
  frequency?: "monthly" | "yearly" | ""
}

/** PayFast frequency: 3 = monthly, 5 = yearly. */
function payfastFrequency(freq: "monthly" | "yearly" | "" | undefined): 3 | 5 {
  return freq === "yearly" ? 5 : 3
}

function tierPriceLabel(tier: TierOption): string {
  const amt = tier.amount ?? 0
  const cur = tier.currency ?? "ZAR"
  const freq = tier.frequency ?? ""
  if (amt <= 0 || !freq) return "Free"
  const sym = cur === "ZAR" ? "R" : cur
  return freq === "monthly" ? `${sym}${amt} per month` : freq === "yearly" ? `${sym}${amt} per year` : `${sym}${amt}`
}

export default function UpgradePage() {
  const { user } = useAuth()
  const searchParams = useSearchParams()
  const paymentSuccess = searchParams.get("payment") === "success"
  const paymentCancelled = searchParams.get("payment") === "cancelled"

  const [tiers, setTiers] = useState<TierOption[]>([])
  const [loading, setLoading] = useState(true)
  const [redirectingId, setRedirectingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) return
    setLoading(true)
    fetch("/api/tier-limits", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => setTiers(Array.isArray(data.tiers) ? data.tiers : []))
      .catch(() => setTiers([]))
      .finally(() => setLoading(false))
  }, [user?.id])

  const currentPlanId = (user?.plan ?? "free").toLowerCase()
  const upgradeTiers = tiers.filter((t) => t.id !== "free" && t.id !== currentPlanId)
  const currentTier = tiers.find((t) => t.id === currentPlanId) ?? tiers[0]

  const handleSubscribe = async (tier: TierOption) => {
    if (!user?.id) return
    setError(null)
    setRedirectingId(tier.id)
    try {
      const amount = (tier.amount ?? 0) > 0 ? tier.amount! : 99
      const frequency = payfastFrequency(tier.frequency)
      const base = typeof window !== "undefined" ? `${window.location.origin}` : ""
      const res = await fetch("/api/payfast/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          amount,
          itemName: `Plant Data Portal – ${tier.name}`,
          subscription: true,
          recurringAmount: amount,
          frequency,
          cycles: 0,
          tierId: tier.id,
          returnUrl: `${base}/upgrade?payment=success`,
          cancelUrl: `${base}/upgrade?payment=cancelled`,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to start payment")
      const { formData, processUrl } = data
      if (!processUrl || !formData) throw new Error("Invalid response")
      const form = document.createElement("form")
      form.method = "POST"
      form.action = processUrl
      for (const [name, value] of Object.entries(formData)) {
        const input = document.createElement("input")
        input.type = "hidden"
        input.name = name
        input.value = String(value)
        form.appendChild(input)
      }
      document.body.appendChild(form)
      form.submit()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start payment")
      setRedirectingId(null)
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
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Upgrade your plan</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Get more plants and features. Secure payment via PayFast; we&apos;ll send a confirmation email after payment.
        </p>
      </div>

      {paymentSuccess && (
        <Card className="border-primary/30 bg-primary/10">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-foreground flex items-center gap-2">
              <Check className="h-4 w-4" />
              Payment successful. Your plan has been updated and a confirmation email has been sent.
            </p>
          </CardContent>
        </Card>
      )}

      {paymentCancelled && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30">
          <CardContent className="pt-6">
            <p className="text-sm text-amber-800 dark:text-amber-200">Payment was cancelled. You can try again when ready.</p>
          </CardContent>
        </Card>
      )}

      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      {currentTier && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-lg">Current plan</CardTitle>
            <CardDescription>{currentTier.name}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {currentTier.maxPlants < 0 ? "Unlimited plants" : `Up to ${currentTier.maxPlants} plants`}
              {currentTier.maxImagesPerPlant >= 0 && ` · ${currentTier.maxImagesPerPlant} image(s) per plant`}
            </p>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Available plans</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {upgradeTiers.map((tier) => {
            const isRedirecting = redirectingId === tier.id
            const priceLabel = tierPriceLabel(tier)
            return (
              <Card key={tier.id} className="border-border bg-card flex flex-col">
                <CardHeader>
                  <CardTitle className="text-lg">{tier.name}</CardTitle>
                  <CardDescription>
                    {tier.maxPlants < 0 ? "Unlimited plants" : `Up to ${tier.maxPlants} plants`}
                    {tier.maxImagesPerPlant >= 0 && ` · ${tier.maxImagesPerPlant} image(s) per plant`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-auto pt-4">
                  {priceLabel !== "Free" ? (
                    <p className="text-sm text-muted-foreground mb-3">
                      {priceLabel}
                    </p>
                  ) : null}
                  <Button
                    onClick={() => handleSubscribe(tier)}
                    disabled={!!redirectingId}
                    className="w-full gap-2"
                  >
                    {isRedirecting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Redirecting…
                      </>
                    ) : (
                      <>
                        Pay with PayFast
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
        {upgradeTiers.length === 0 && (
          <p className="text-sm text-muted-foreground">You’re on the top plan or no upgrade tiers are configured.</p>
        )}
      </div>
    </div>
  )
}

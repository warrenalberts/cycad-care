"use client"

import React, { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Loader2, ChevronRight, Check, Plus } from "lucide-react"
import { BrandingAppIcon } from "@/components/branding-app-icon"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { UnitPreference, CurrencyPreference } from "@/lib/preferences-context"
import { currencyOptionLabel, DEFAULT_AVAILABLE_CURRENCIES } from "@/lib/currency"

interface RegistrationWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  /** Site default from Admin → System config (user settings) */
  defaultCurrency?: CurrencyPreference
  /** ISO codes users may pick (same as Preferences). */
  availableCurrencies?: string[]
}

const STEPS = ["account", "plants", "done"] as const

export function RegistrationWizard({
  open,
  onOpenChange,
  onSuccess,
  defaultCurrency: defaultCurrencyProp = "USD",
  availableCurrencies: availableCurrenciesProp,
}: RegistrationWizardProps) {
  const siteCurrencies =
    availableCurrenciesProp && availableCurrenciesProp.length > 0
      ? availableCurrenciesProp
      : [...DEFAULT_AVAILABLE_CURRENCIES]
  const siteCurrenciesKey = siteCurrencies.join(",")
  const { login } = useAuth()
  const [step, setStep] = useState<(typeof STEPS)[number]>("account")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const [account, setAccount] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
    gardenName: "My Garden",
    phone: "",
    address: {
      line1: "",
      line2: "",
      city: "",
      state: "",
      postalCode: "",
      country: "",
    },
    unit: "metric" as UnitPreference,
    currency: siteCurrencies.includes(defaultCurrencyProp) ? defaultCurrencyProp : siteCurrencies[0],
  })

  const [newUserId, setNewUserId] = useState<string | null>(null)
  const [plantName, setPlantName] = useState("")
  const [plantSpecies, setPlantSpecies] = useState("")
  const [addingPlant, setAddingPlant] = useState(false)
  const [gardens, setGardens] = useState<{ id: string; name: string }[]>([])

  useEffect(() => {
    setAccount((a) => {
      const next = siteCurrencies.includes(a.currency)
        ? a.currency
        : siteCurrencies.includes(defaultCurrencyProp)
          ? defaultCurrencyProp
          : siteCurrencies[0]
      return { ...a, currency: next }
    })
  }, [defaultCurrencyProp, siteCurrenciesKey])

  const resetWizard = () => {
    setStep("account")
    setError("")
    setNewUserId(null)
    setAccount({
      email: "",
      password: "",
      confirmPassword: "",
      name: "",
      gardenName: "My Garden",
      phone: "",
      address: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" },
      unit: "metric",
      currency: siteCurrencies.includes(defaultCurrencyProp) ? defaultCurrencyProp : siteCurrencies[0],
    })
    setPlantName("")
    setPlantSpecies("")
    setGardens([])
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) resetWizard()
    onOpenChange(next)
  }

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (account.password !== account.confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    if (account.password.length < 4) {
      setError("Password must be at least 4 characters.")
      return
    }
    const { line1, city, country } = account.address
    if (!line1.trim() || !city.trim() || !country.trim()) {
      setError("Street address, city, and country are required.")
      return
    }
    setLoading(true)
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: account.email.trim(),
          password: account.password,
          name: account.name.trim(),
          gardenName: account.gardenName.trim() || "My Garden",
          phone: account.phone.trim(),
          address: {
            line1: account.address.line1.trim(),
            line2: account.address.line2.trim(),
            city: account.address.city.trim(),
            state: account.address.state.trim(),
            postalCode: account.address.postalCode.trim(),
            country: account.address.country.trim(),
          },
          unit: account.unit,
          currency: account.currency,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Registration failed.")
        return
      }
      const id = (data.user as { id: string }).id
      setNewUserId(id)
      const gardensRes = await fetch(`/api/garden?userId=${encodeURIComponent(id)}`)
      const gardensData = await gardensRes.json()
      setGardens(gardensData.gardens ?? [])
      setStep("plants")
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (step === "plants" && newUserId && gardens.length === 0) {
      fetch(`/api/garden?userId=${encodeURIComponent(newUserId)}`)
        .then((r) => r.json())
        .then((d) => setGardens(d.gardens ?? []))
        .catch(() => setGardens([]))
    }
  }, [step, newUserId, gardens.length])

  const handleAddPlantSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newUserId || !plantName.trim()) return
    const gardenId = gardens[0]?.id ?? "1"
    setAddingPlant(true)
    setError("")
    try {
      const today = new Date().toISOString().split("T")[0]
      const res = await fetch("/api/plants/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plant: {
            userId: newUserId,
            gardenId,
            name: plantName.trim(),
            species: plantSpecies.trim() || "Unknown",
            images: ["/images/tomato.jpg"],
            status: "growing",
            location: "",
            datePlanted: today,
            lastWatered: today,
            wateringSchedule: "",
            sunlight: "",
            height: "",
            category: "",
          },
        }),
      })
      if (!res.ok) {
        const d = await res.json()
        setError(d.error ?? "Failed to add plant.")
        return
      }
      setPlantName("")
      setPlantSpecies("")
    } catch {
      setError("Failed to add plant.")
    } finally {
      setAddingPlant(false)
    }
  }

  const handleSkipPlants = () => {
    setStep("done")
  }

  const handleFinish = async () => {
    setError("")
    const { ok, error: loginErr } = await login(account.email.trim(), account.password)
    if (ok) {
      handleOpenChange(false)
      onSuccess()
    } else {
      setError(loginErr ?? "Could not sign you in.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col border-border bg-card text-foreground sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <BrandingAppIcon className="h-4 w-4 text-primary" />
            </span>
            Create your account
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {step === "account" &&
              "Set up your account, contact details, address, and how we display measurements and prices."}
            {step === "plants" && "Add your first plants now, or skip and do it later."}
            {step === "done" && "You're all set. Welcome!"}
          </DialogDescription>
        </DialogHeader>

        {step === "account" && (
          <form
            key={open ? "account-open" : "account-closed"}
            onSubmit={handleAccountSubmit}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1 pb-2">
              {error && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
              )}
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Account</p>
              <div className="space-y-2">
                <Label htmlFor="reg-email">Email</Label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={account.email}
                  onChange={(e) => setAccount((a) => ({ ...a, email: e.target.value }))}
                  className="border-border bg-background"
                  placeholder="you@example.com"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reg-password">Password</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    required
                    minLength={4}
                    autoComplete="new-password"
                    value={account.password}
                    onChange={(e) => setAccount((a) => ({ ...a, password: e.target.value }))}
                    className="border-border bg-background"
                    placeholder="At least 4 characters"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-confirm">Confirm password</Label>
                  <Input
                    id="reg-confirm"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={account.confirmPassword}
                    onChange={(e) => setAccount((a) => ({ ...a, confirmPassword: e.target.value }))}
                    className="border-border bg-background"
                    placeholder="Same as above"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reg-name">Full name</Label>
                  <Input
                    id="reg-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={account.name}
                    onChange={(e) => setAccount((a) => ({ ...a, name: e.target.value }))}
                    className="border-border bg-background"
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-garden">Garden name</Label>
                  <Input
                    id="reg-garden"
                    type="text"
                    value={account.gardenName}
                    onChange={(e) => setAccount((a) => ({ ...a, gardenName: e.target.value }))}
                    className="border-border bg-background"
                    placeholder="My Garden"
                  />
                </div>
              </div>

              <p className="pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Contact &amp; address
              </p>
              <div className="space-y-2">
                <Label htmlFor="reg-phone">Phone (optional)</Label>
                <Input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  value={account.phone}
                  onChange={(e) => setAccount((a) => ({ ...a, phone: e.target.value }))}
                  className="border-border bg-background"
                  placeholder="+1 555 0100"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-line1">Street address</Label>
                <Input
                  id="reg-line1"
                  type="text"
                  required
                  autoComplete="address-line1"
                  value={account.address.line1}
                  onChange={(e) =>
                    setAccount((a) => ({ ...a, address: { ...a.address, line1: e.target.value } }))
                  }
                  className="border-border bg-background"
                  placeholder="Street and number"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-line2">Apartment, suite, etc. (optional)</Label>
                <Input
                  id="reg-line2"
                  type="text"
                  autoComplete="address-line2"
                  value={account.address.line2}
                  onChange={(e) =>
                    setAccount((a) => ({ ...a, address: { ...a.address, line2: e.target.value } }))
                  }
                  className="border-border bg-background"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reg-city">City</Label>
                  <Input
                    id="reg-city"
                    type="text"
                    required
                    autoComplete="address-level2"
                    value={account.address.city}
                    onChange={(e) =>
                      setAccount((a) => ({ ...a, address: { ...a.address, city: e.target.value } }))
                    }
                    className="border-border bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-state">State / province (optional)</Label>
                  <Input
                    id="reg-state"
                    type="text"
                    autoComplete="address-level1"
                    value={account.address.state}
                    onChange={(e) =>
                      setAccount((a) => ({ ...a, address: { ...a.address, state: e.target.value } }))
                    }
                    className="border-border bg-background"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reg-postal">Postal code (optional)</Label>
                  <Input
                    id="reg-postal"
                    type="text"
                    autoComplete="postal-code"
                    value={account.address.postalCode}
                    onChange={(e) =>
                      setAccount((a) => ({ ...a, address: { ...a.address, postalCode: e.target.value } }))
                    }
                    className="border-border bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-country">Country</Label>
                  <Input
                    id="reg-country"
                    type="text"
                    required
                    autoComplete="country-name"
                    value={account.address.country}
                    onChange={(e) =>
                      setAccount((a) => ({ ...a, address: { ...a.address, country: e.target.value } }))
                    }
                    className="border-border bg-background"
                    placeholder="e.g. South Africa"
                  />
                </div>
              </div>

              <p className="pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Preferences
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reg-unit">Units</Label>
                  <Select
                    value={account.unit}
                    onValueChange={(v) => setAccount((a) => ({ ...a, unit: v as UnitPreference }))}
                  >
                    <SelectTrigger id="reg-unit" className="border-border bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="metric">Metric (cm, °C)</SelectItem>
                      <SelectItem value="imperial">Imperial (ft, °F)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-currency">Currency</Label>
                  <Select
                    value={siteCurrencies.includes(account.currency) ? account.currency : siteCurrencies[0]}
                    onValueChange={(v) => setAccount((a) => ({ ...a, currency: v as CurrencyPreference }))}
                  >
                    <SelectTrigger id="reg-currency" className="border-border bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {siteCurrencies.map((c) => (
                        <SelectItem key={c} value={c}>
                          {currencyOptionLabel(c)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter className="mt-4 shrink-0 border-t border-border pt-4 sm:justify-end">
              <Button type="submit" disabled={loading} className="gap-2">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating account…
                  </>
                ) : (
                  <>
                    Continue <ChevronRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === "plants" && (
          <div className="space-y-4">
            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
            )}
            <p className="text-sm text-muted-foreground">
              You can add plants now or skip and add them later from your dashboard.
            </p>
            <form onSubmit={handleAddPlantSubmit} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="plant-name">Plant name</Label>
                <Input
                  id="plant-name"
                  value={plantName}
                  onChange={(e) => setPlantName(e.target.value)}
                  className="border-border bg-background"
                  placeholder="e.g. Tomato, Basil"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plant-species">Species (optional)</Label>
                <Input
                  id="plant-species"
                  value={plantSpecies}
                  onChange={(e) => setPlantSpecies(e.target.value)}
                  className="border-border bg-background"
                  placeholder="e.g. Solanum lycopersicum"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={addingPlant || !plantName.trim()}
                  className="gap-2"
                >
                  {addingPlant ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add plant
                </Button>
                <Button type="button" variant="outline" onClick={handleSkipPlants}>
                  Skip for now
                </Button>
              </div>
            </form>
            <DialogFooter>
              <Button onClick={handleSkipPlants} className="gap-2">
                Continue to dashboard <ChevronRight className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "done" && (
          <div className="space-y-6 py-4">
            <div className="flex justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Check className="h-8 w-8" />
              </div>
            </div>
            <p className="text-center text-muted-foreground">
              Your account is ready. You can sign in and start tracking your garden.
            </p>
            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive text-center">{error}</p>
            )}
            <DialogFooter>
              <Button onClick={handleFinish} className="w-full gap-2">
                Go to dashboard <ChevronRight className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

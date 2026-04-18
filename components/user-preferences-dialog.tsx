"use client"

import React, { useState, useEffect, useRef, useMemo } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/lib/auth-context"
import { usePreferences, type UnitPreference, type CurrencyPreference } from "@/lib/preferences-context"
import { COLOR_SCHEMES, type ColorSchemeId } from "@/lib/color-schemes"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"
import { currencyOptionLabel } from "@/lib/currency"
import type { Address, BillingInfo } from "@/app/api/user/profile/route"
import { Upload, Loader2, Lock, CreditCard, ImageOff } from "lucide-react"

interface UserPreferencesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface ProfileForm {
  email: string
  name: string
  gardenName: string
  avatar: string
  phone: string
  address: Address
  billing: BillingInfo
}

const emptyAddress = (): Address => ({
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
})

const defaultBilling = (): BillingInfo => ({
  plan: "free",
  sameAsAddress: true,
  billingAddress: emptyAddress(),
  cardLast4: "",
  cardBrand: "",
  billingEmail: "",
})

function getProfileInitials(name: string | undefined): string {
  if (!name?.trim()) return "?"
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    const first = parts[0].slice(0, 1)
    const last = parts[parts.length - 1].slice(0, 1)
    return (first + last).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase() || "?"
}

export function UserPreferencesDialog({ open, onOpenChange }: UserPreferencesDialogProps) {
  const { user, updateUser } = useAuth()
  const { preferences, setPreferences, availableCurrencies } = usePreferences()
  const currencyChoices = useMemo(() => {
    const c = (preferences.currency || "").trim().toUpperCase()
    const base = [...availableCurrencies]
    if (c && /^[A-Z]{3}$/.test(c) && !base.includes(c)) return [c, ...base]
    return base
  }, [availableCurrencies, preferences.currency])
  const [unit, setUnit] = useState<UnitPreference>(preferences.unit)
  const [currency, setCurrency] = useState<CurrencyPreference>(preferences.currency)
  const [colorScheme, setColorScheme] = useState<ColorSchemeId>(preferences.colorScheme)
  const [profile, setProfile] = useState<ProfileForm>({
    email: "",
    name: "",
    gardenName: "",
    avatar: "",
    phone: "",
    address: emptyAddress(),
    billing: defaultBilling(),
  })
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [changingPassword, setChangingPassword] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const [payments, setPayments] = useState<{ id: string; amountGross: number; currency: string; itemName: string | null; paymentStatus: string; paidAt: string | null; createdAt: string }[]>([])
  const [paymentsLoaded, setPaymentsLoaded] = useState(false)
  const [payRedirecting, setPayRedirecting] = useState(false)

  useEffect(() => {
    if (open && user?.id) {
      setUnit(preferences.unit)
      setCurrency(preferences.currency)
      setColorScheme(preferences.colorScheme)
      setError(null)
      setPasswordError(null)
      setPasswordSuccess(false)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      fetch(`/api/user/profile?userId=${user.id}`)
        .then((res) => res.ok ? res.json() : null)
        .then((data) => {
          if (data?.profile) {
            const p = data.profile
            setProfile({
              email: p.email ?? "",
              name: p.name ?? "",
              gardenName: p.gardenName ?? "",
              avatar: p.avatar ?? "",
              phone: p.phone ?? "",
              address: p.address ?? emptyAddress(),
              billing: p.billing ?? defaultBilling(),
            })
          }
          setProfileLoaded(true)
        })
        .catch(() => setProfileLoaded(true))
      fetch("/api/user/payments", { credentials: "same-origin" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          setPayments(Array.isArray(data?.payments) ? data.payments : [])
          setPaymentsLoaded(true)
        })
        .catch(() => setPaymentsLoaded(true))
    }
  }, [open, user?.id, preferences.unit, preferences.currency, preferences.colorScheme])

  const handlePayWithPayFast = async () => {
    if (!user?.id) return
    setPayRedirecting(true)
    try {
      const res = await fetch("/api/payfast/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          amount: 99,
          itemName: "Plant Data Portal subscription",
          subscription: true,
          recurringAmount: 99,
          frequency: 3,
          cycles: 0,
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
      setPayRedirecting(false)
    }
  }

  const handleSave = async () => {
    if (!user?.id) return
    setSaving(true)
    setError(null)
    try {
      const [profileRes, prefsRes] = await Promise.all([
        fetch("/api/user/profile", {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.id,
            email: profile.email.trim() || undefined,
            name: profile.name,
            gardenName: profile.gardenName,
            avatar: profile.avatar,
            phone: profile.phone,
            address: profile.address,
            billing: profile.billing,
          }),
        }),
        fetch("/api/user/preferences", {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, unit, currency, colorScheme }),
        }),
      ])
      const profileData = await profileRes.json()
      const prefsData = await prefsRes.json()
      if (!profileRes.ok) {
        setError(profileData.error || "Failed to save profile")
        return
      }
      if (!prefsRes.ok) {
        const errParts = [prefsData?.error, prefsData?.detail].filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0
        )
        setError(errParts.join(" — ") || "Failed to save preferences")
        return
      }
      setPreferences({ unit, currency, colorScheme })
      updateUser({
        email: profile.email.trim() || user.email,
        name: profile.name,
        gardenName: profile.gardenName,
        avatar: profile.avatar ?? "",
      })
      onOpenChange(false)
    } catch {
      setError("Failed to save")
    } finally {
      setSaving(false)
    }
  }

  const setAddress = (field: keyof Address, value: string) => {
    setProfile((prev) => ({
      ...prev,
      address: { ...prev.address, [field]: value },
    }))
  }

  const setBillingAddress = (field: keyof Address, value: string) => {
    setProfile((prev) => ({
      ...prev,
      billing: {
        ...prev.billing,
        billingAddress: { ...prev.billing.billingAddress, [field]: value },
      },
    }))
  }

  const copyAddressToBilling = () => {
    setProfile((prev) => ({
      ...prev,
      billing: {
        ...prev.billing,
        sameAsAddress: true,
        billingAddress: { ...prev.address },
      },
    }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-lg flex flex-col h-[560px] max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="text-foreground">Account & preferences</DialogTitle>
        </DialogHeader>
        {error && (
          <p className="text-sm text-destructive shrink-0">{error}</p>
        )}
        <Tabs defaultValue="profile" className="flex flex-col flex-1 min-h-0 w-full">
          <TabsList className={`grid w-full border-border bg-muted/50 shrink-0 ${user?.role === "admin" ? "grid-cols-3" : "grid-cols-4"}`}>
            <TabsTrigger value="profile">Profile</TabsTrigger>
            {user?.role !== "admin" && <TabsTrigger value="billing">Billing</TabsTrigger>}
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>
          <div className="relative flex-1 min-h-0 overflow-y-auto mt-4">
          <TabsContent value="profile" className="space-y-4 pt-4 mt-0 focus-visible:outline-none data-[state=inactive]:absolute data-[state=inactive]:pointer-events-none data-[state=inactive]:invisible min-h-[300px]">
            {!profileLoaded ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (
              <>
                <div className="grid gap-2">
                  <Label className="text-foreground">Profile picture</Label>
                  <div className="flex items-center gap-4">
                    <div className="relative h-20 w-20 rounded-full overflow-hidden bg-muted border border-border flex items-center justify-center">
                      {profile.avatar ? (
                        <img
                          src={profile.avatar}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl font-medium text-muted-foreground">
                          {getProfileInitials(profile.name)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        id="avatar-upload"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          const reader = new FileReader()
                          reader.onload = () => {
                            const url = reader.result as string
                            setProfile((p) => ({ ...p, avatar: url }))
                          }
                          reader.readAsDataURL(file)
                          e.target.value = ""
                        }}
                      />
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-fit"
                          onClick={() => avatarInputRef.current?.click()}
                        >
                          <Upload className="mr-1.5 h-3.5 w-3.5" />
                          Change photo
                        </Button>
                        {profile.avatar ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="w-fit text-muted-foreground hover:text-destructive"
                            onClick={() => setProfile((p) => ({ ...p, avatar: "" }))}
                          >
                            <ImageOff className="mr-1.5 h-3.5 w-3.5" />
                            Remove photo
                          </Button>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Shown in the header. With no photo, your initials are used.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label className="text-foreground">Email address</Label>
                  <Input
                    className="border-border bg-background text-foreground"
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="text-foreground">Display name</Label>
                  <Input
                    className="border-border bg-background text-foreground"
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Your name"
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="text-foreground">Garden name</Label>
                  <Input
                    className="border-border bg-background text-foreground"
                    value={profile.gardenName}
                    onChange={(e) => setProfile((p) => ({ ...p, gardenName: e.target.value }))}
                    placeholder="My Garden"
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="text-foreground">Phone</Label>
                  <Input
                    className="border-border bg-background text-foreground"
                    type="tel"
                    value={profile.phone}
                    onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+1 234 567 8900"
                  />
                </div>
                <div className="text-sm font-medium text-foreground">Address</div>
                <div className="grid grid-cols-1 gap-2">
                  <Input
                    className="border-border bg-background text-foreground"
                    placeholder="Line 1"
                    value={profile.address.line1}
                    onChange={(e) => setAddress("line1", e.target.value)}
                  />
                  <Input
                    className="border-border bg-background text-foreground"
                    placeholder="Line 2 (optional)"
                    value={profile.address.line2 ?? ""}
                    onChange={(e) => setAddress("line2", e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="City"
                      value={profile.address.city}
                      onChange={(e) => setAddress("city", e.target.value)}
                    />
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="State / Region"
                      value={profile.address.state}
                      onChange={(e) => setAddress("state", e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="Postal code"
                      value={profile.address.postalCode}
                      onChange={(e) => setAddress("postalCode", e.target.value)}
                    />
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="Country"
                      value={profile.address.country}
                      onChange={(e) => setAddress("country", e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}
          </TabsContent>
          {user?.role !== "admin" && (
          <TabsContent value="billing" className="space-y-4 pt-4 mt-0 focus-visible:outline-none data-[state=inactive]:absolute data-[state=inactive]:pointer-events-none data-[state=inactive]:invisible min-h-[300px]">
            <div className="space-y-2">
              <Label className="text-foreground">Pay for subscription</Label>
              <p className="text-xs text-muted-foreground">Pay via PayFast (ZAR). You will be redirected to complete payment; your payment is then recorded here and visible to admins.</p>
              <Button type="button" variant="secondary" className="gap-2" onClick={handlePayWithPayFast} disabled={payRedirecting}>
                <CreditCard className="h-4 w-4" />
                {payRedirecting ? "Redirecting…" : "Pay with PayFast"}
              </Button>
            </div>
            <div className="space-y-2">
              <Label className="text-foreground">Payment history</Label>
              {!paymentsLoaded ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payments yet.</p>
              ) : (
                <div className="rounded-md border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left py-2 px-3 font-medium">Date</th>
                        <th className="text-left py-2 px-3 font-medium">Item</th>
                        <th className="text-left py-2 px-3 font-medium">Amount</th>
                        <th className="text-left py-2 px-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id} className="border-t border-border">
                          <td className="py-2 px-3 text-muted-foreground">{p.paidAt ? new Date(p.paidAt).toLocaleDateString() : new Date(p.createdAt).toLocaleDateString()}</td>
                          <td className="py-2 px-3">{p.itemName ?? "—"}</td>
                          <td className="py-2 px-3">{p.currency} {p.amountGross.toFixed(2)}</td>
                          <td className="py-2 px-3">{p.paymentStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="grid gap-2">
              <Label className="text-foreground">Subscription plan</Label>
              <Select
                value={profile.billing.plan}
                onValueChange={(v: "free" | "monthly" | "yearly") =>
                  setProfile((p) => ({
                    ...p,
                    billing: { ...p.billing, plan: v },
                  }))
                }
              >
                <SelectTrigger className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-card text-foreground">
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label className="text-foreground">Billing email</Label>
              <Input
                className="border-border bg-background text-foreground"
                type="email"
                value={profile.billing.billingEmail ?? ""}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    billing: { ...p.billing, billingEmail: e.target.value },
                  }))
                }
                placeholder="billing@example.com"
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="sameAsAddress"
                checked={profile.billing.sameAsAddress}
                onCheckedChange={(checked) => {
                  setProfile((p) => ({
                    ...p,
                    billing: {
                      ...p.billing,
                      sameAsAddress: !!checked,
                      billingAddress: !!checked ? { ...p.address } : p.billing.billingAddress,
                    },
                  }))
                }}
              />
              <Label htmlFor="sameAsAddress" className="text-foreground cursor-pointer">
                Billing address same as profile address
              </Label>
            </div>
            {!profile.billing.sameAsAddress && (
              <>
                <Button type="button" variant="outline" size="sm" onClick={copyAddressToBilling}>
                  Copy from profile address
                </Button>
                <div className="text-sm font-medium text-foreground">Billing address</div>
                <div className="grid grid-cols-1 gap-2">
                  <Input
                    className="border-border bg-background text-foreground"
                    placeholder="Line 1"
                    value={profile.billing.billingAddress?.line1 ?? ""}
                    onChange={(e) => setBillingAddress("line1", e.target.value)}
                  />
                  <Input
                    className="border-border bg-background text-foreground"
                    placeholder="Line 2 (optional)"
                    value={profile.billing.billingAddress?.line2 ?? ""}
                    onChange={(e) => setBillingAddress("line2", e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="City"
                      value={profile.billing.billingAddress?.city ?? ""}
                      onChange={(e) => setBillingAddress("city", e.target.value)}
                    />
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="State / Region"
                      value={profile.billing.billingAddress?.state ?? ""}
                      onChange={(e) => setBillingAddress("state", e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="Postal code"
                      value={profile.billing.billingAddress?.postalCode ?? ""}
                      onChange={(e) => setBillingAddress("postalCode", e.target.value)}
                    />
                    <Input
                      className="border-border bg-background text-foreground"
                      placeholder="Country"
                      value={profile.billing.billingAddress?.country ?? ""}
                      onChange={(e) => setBillingAddress("country", e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}
            <div className="grid gap-2">
              <Label className="text-foreground">Payment method (display)</Label>
              <div className="flex gap-2">
                <Input
                  className="border-border bg-background text-foreground w-24"
                  placeholder="Last 4"
                  maxLength={4}
                  value={profile.billing.cardLast4 ?? ""}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      billing: { ...p.billing, cardLast4: e.target.value.replace(/\D/g, "").slice(0, 4) },
                    }))
                  }
                />
                <Select
                  value={profile.billing.cardBrand || "card"}
                  onValueChange={(v) =>
                    setProfile((p) => ({
                      ...p,
                      billing: { ...p.billing, cardBrand: v },
                    }))
                  }
                >
                  <SelectTrigger className="border-border bg-background text-foreground flex-1">
                    <SelectValue placeholder="Card brand" />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-card text-foreground">
                    <SelectItem value="visa">Visa</SelectItem>
                    <SelectItem value="mastercard">Mastercard</SelectItem>
                    <SelectItem value="amex">Amex</SelectItem>
                    <SelectItem value="card">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                For subscription billing. Full card details will be handled securely by the payment provider.
              </p>
            </div>
          </TabsContent>
          )}
          <TabsContent value="preferences" className="space-y-4 pt-4 mt-0 focus-visible:outline-none data-[state=inactive]:absolute data-[state=inactive]:pointer-events-none data-[state=inactive]:invisible min-h-[300px]">
            <div className="space-y-3">
              <Label className="text-foreground">Color scheme</Label>
              <p className="text-xs text-muted-foreground">
                Saved to your profile and applied across the app after you click Save.
              </p>
              <RadioGroup
                value={colorScheme}
                onValueChange={(v) => setColorScheme(v as ColorSchemeId)}
                className="grid gap-2"
              >
                {COLOR_SCHEMES.map((scheme) => (
                  <div
                    key={scheme.id}
                    className={cn(
                      "flex gap-3 rounded-lg border p-3 transition-colors",
                      colorScheme === scheme.id
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : "border-border hover:bg-muted/40"
                    )}
                  >
                    <RadioGroupItem value={scheme.id} id={`color-scheme-${scheme.id}`} className="mt-1 shrink-0" />
                    <Label htmlFor={`color-scheme-${scheme.id}`} className="min-w-0 flex-1 cursor-pointer space-y-1">
                      <span className="block text-sm font-medium text-foreground">{scheme.label}</span>
                      <span className="block text-xs text-muted-foreground leading-snug">{scheme.description}</span>
                      <span className="flex h-2.5 w-full max-w-[220px] overflow-hidden rounded-sm shadow-inner" aria-hidden>
                        {scheme.swatches.map((hex, i) => (
                          <span key={i} className="min-w-0 flex-1" style={{ backgroundColor: hex }} />
                        ))}
                      </span>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="unit" className="text-foreground">Units</Label>
              <Select value={unit} onValueChange={(v) => setUnit(v as UnitPreference)}>
                <SelectTrigger id="unit" className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-card text-foreground">
                  <SelectItem value="metric">Metric (cm, kg)</SelectItem>
                  <SelectItem value="imperial">Imperial (in, lb)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="currency" className="text-foreground">Currency</Label>
              <Select
                value={currencyChoices.includes(currency) ? currency : currencyChoices[0]}
                onValueChange={(v) => setCurrency(v as CurrencyPreference)}
              >
                <SelectTrigger id="currency" className="border-border bg-background text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-card text-foreground">
                  {currencyChoices.map((c) => (
                    <SelectItem key={c} value={c}>
                      {currencyOptionLabel(c)}
                      {!availableCurrencies.includes(c) ? " (current)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </TabsContent>
          <TabsContent value="security" className="space-y-4 pt-4 mt-0 focus-visible:outline-none data-[state=inactive]:absolute data-[state=inactive]:pointer-events-none data-[state=inactive]:invisible min-h-[300px]">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground border-b border-border pb-2">
              <Lock className="h-4 w-4" />
              Change password
            </div>
            <p className="text-xs text-muted-foreground">
              Enter your current password and choose a new one. Use at least 8 characters.
            </p>
            {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
            {passwordSuccess && <p className="text-sm text-primary">Password updated successfully.</p>}
            <div className="grid gap-2">
              <Label htmlFor="current-password" className="text-foreground">Current password</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => { setCurrentPassword(e.target.value); setPasswordError(null); setPasswordSuccess(false); }}
                placeholder="Enter current password"
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-password" className="text-foreground">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => { setNewPassword(e.target.value); setPasswordError(null); }}
                placeholder="At least 8 characters"
                className="border-border bg-background text-foreground"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-password" className="text-foreground">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setPasswordError(null); }}
                placeholder="Confirm new password"
                className="border-border bg-background text-foreground"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={changingPassword || !currentPassword || !newPassword || newPassword !== confirmPassword || newPassword.length < 8}
              onClick={async () => {
                if (!user?.id) return
                if (newPassword !== confirmPassword) {
                  setPasswordError("New passwords do not match")
                  return
                }
                if (newPassword.length < 8) {
                  setPasswordError("New password must be at least 8 characters")
                  return
                }
                setChangingPassword(true)
                setPasswordError(null)
                setPasswordSuccess(false)
                try {
                  const res = await fetch("/api/user/change-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      userId: user.id,
                      currentPassword,
                      newPassword,
                    }),
                  })
                  const data = await res.json()
                  if (res.ok) {
                    setPasswordSuccess(true)
                    setCurrentPassword("")
                    setNewPassword("")
                    setConfirmPassword("")
                  } else {
                    setPasswordError(data.error || "Failed to change password")
                  }
                } catch {
                  setPasswordError("Failed to change password")
                } finally {
                  setChangingPassword(false)
                }
              }}
            >
              {changingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : "Change password"}
            </Button>
          </TabsContent>
          </div>
        </Tabs>
        <DialogFooter className="gap-2 sm:gap-0 shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

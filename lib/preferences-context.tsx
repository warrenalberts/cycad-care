"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"
import { useAuth } from "@/lib/auth-context"
import { DEFAULT_AVAILABLE_CURRENCIES } from "@/lib/currency"
import { applyColorSchemeToDocument, normalizeColorScheme, type ColorSchemeId } from "@/lib/color-schemes"
import type { SiteFxConfig } from "@/lib/fx"

export type UnitPreference = "metric" | "imperial"
/** ISO 4217; options come from `availableCurrencies` on the site. */
export type CurrencyPreference = string

export interface UserPreferences {
  unit: UnitPreference
  currency: CurrencyPreference
  colorScheme: ColorSchemeId
}

const DEFAULTS: UserPreferences = {
  unit: "metric",
  currency: "USD",
  colorScheme: "default",
}

interface PreferencesContextType {
  preferences: UserPreferences
  /** Site-configured list for dropdowns (Preferences, etc.). */
  availableCurrencies: string[]
  /** Ledger → display rates from admin system config; null when signed out or not loaded. */
  moneyFx: SiteFxConfig | null
  setUnit: (unit: UnitPreference) => void
  setCurrency: (currency: CurrencyPreference) => void
  setColorScheme: (colorScheme: ColorSchemeId) => void
  setPreferences: (prefs: Partial<UserPreferences>) => void
  isLoading: boolean
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [preferences, setPreferencesState] = useState<UserPreferences>(DEFAULTS)
  const [availableCurrencies, setAvailableCurrencies] = useState<string[]>([...DEFAULT_AVAILABLE_CURRENCIES])
  const [moneyFx, setMoneyFx] = useState<SiteFxConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    applyColorSchemeToDocument(preferences.colorScheme)
  }, [preferences.colorScheme])

  useEffect(() => {
    if (!user?.id) {
      setPreferencesState(DEFAULTS)
      setAvailableCurrencies([...DEFAULT_AVAILABLE_CURRENCIES])
      setMoneyFx(null)
      setIsLoading(false)
      applyColorSchemeToDocument("default")
      return
    }
    let cancelled = false
    setIsLoading(true)
    fetch(`/api/user/preferences?userId=${encodeURIComponent(user.id)}`)
      .then((res) => (res.ok ? res.json() : { preferences: DEFAULTS }))
      .then((data) => {
        if (!cancelled && data.preferences) {
          const cur = typeof data.preferences.currency === "string" && data.preferences.currency.trim()
            ? data.preferences.currency.trim().toUpperCase()
            : "USD"
          setPreferencesState({
            unit: data.preferences.unit === "imperial" ? "imperial" : "metric",
            currency: cur,
            colorScheme: normalizeColorScheme(data.preferences.colorScheme),
          })
          if (Array.isArray(data.availableCurrencies) && data.availableCurrencies.length > 0) {
            setAvailableCurrencies(data.availableCurrencies.map((c: string) => String(c).trim().toUpperCase()))
          } else {
            setAvailableCurrencies([...DEFAULT_AVAILABLE_CURRENCIES])
          }
          const fx = data.fx
          if (
            fx &&
            typeof fx.ledgerCurrency === "string" &&
            fx.ledgerCurrency.trim() &&
            fx.ratesPerLedgerUnit &&
            typeof fx.ratesPerLedgerUnit === "object"
          ) {
            const rates: Record<string, number> = {}
            for (const [k, v] of Object.entries(fx.ratesPerLedgerUnit as Record<string, unknown>)) {
              if (typeof v === "number" && Number.isFinite(v)) rates[String(k).trim().toUpperCase()] = v
            }
            setMoneyFx({
              ledgerCurrency: String(fx.ledgerCurrency).trim().toUpperCase(),
              ratesPerLedgerUnit: rates,
            })
          } else {
            setMoneyFx(null)
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreferencesState(DEFAULTS)
          setAvailableCurrencies([...DEFAULT_AVAILABLE_CURRENCIES])
          setMoneyFx(null)
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const setPreferences = useCallback(
    (next: Partial<UserPreferences>) => {
      const updated = { ...preferences, ...next }
      setPreferencesState(updated)
      if (user?.id) {
        fetch("/api/user/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.id,
            unit: updated.unit,
            currency: updated.currency,
            colorScheme: updated.colorScheme,
          }),
        }).catch(() => {})
      }
    },
    [preferences, user?.id]
  )

  const setUnit = useCallback(
    (unit: UnitPreference) => {
      setPreferences({ unit })
    },
    [setPreferences]
  )

  const setCurrency = useCallback(
    (currency: CurrencyPreference) => {
      setPreferences({ currency })
    },
    [setPreferences]
  )

  const setColorScheme = useCallback(
    (colorScheme: ColorSchemeId) => {
      setPreferences({ colorScheme })
    },
    [setPreferences]
  )

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        availableCurrencies,
        moneyFx,
        setUnit,
        setCurrency,
        setColorScheme,
        setPreferences,
        isLoading,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const context = useContext(PreferencesContext)
  if (context === undefined) {
    throw new Error("usePreferences must be used within a PreferencesProvider")
  }
  return context
}

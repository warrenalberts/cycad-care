"use client"

import React, { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { useAuth } from "@/lib/auth-context"
import { useBranding } from "@/lib/branding-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const RegistrationWizard = dynamic(
  () => import("@/components/registration-wizard").then((m) => ({ default: m.RegistrationWizard })),
  { ssr: false }
)
import { Eye, EyeOff, AlertCircle, UserPlus } from "lucide-react"
import { BrandingAppIcon } from "@/components/branding-app-icon"
import type { CurrencyPreference } from "@/lib/preferences-context"
import { DEFAULT_AVAILABLE_CURRENCIES } from "@/lib/currency"

interface LoginOption {
  email: string
  name: string
  role: string
}

const DEFAULT_PASSWORD = "demo"

export function LoginForm() {
  const { login, isLoggingIn } = useAuth()
  const branding = useBranding()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loginOptions, setLoginOptions] = useState<LoginOption[]>([])
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [registrationOpen, setRegistrationOpen] = useState(false)
  const [registrationDefaultCurrency, setRegistrationDefaultCurrency] = useState<CurrencyPreference>("USD")
  const [registrationCurrencies, setRegistrationCurrencies] = useState<string[]>([...DEFAULT_AVAILABLE_CURRENCIES])

  useEffect(() => {
    fetch("/api/auth/login-options")
      .then((res) => res.json())
      .then((data) => {
        setLoginOptions(data.users ?? [])
        const c = data.defaultCurrency
        if (typeof c === "string" && c.trim()) setRegistrationDefaultCurrency(c.trim().toUpperCase())
        if (Array.isArray(data.availableCurrencies) && data.availableCurrencies.length > 0) {
          setRegistrationCurrencies(data.availableCurrencies.map((x: string) => String(x).trim().toUpperCase()))
        } else {
          setRegistrationCurrencies([...DEFAULT_AVAILABLE_CURRENCIES])
        }
      })
      .catch(() => setLoginOptions([]))
      .finally(() => setOptionsLoading(false))
  }, [])

  const fillCredentials = (userEmail: string, userPassword: string = DEFAULT_PASSWORD) => {
    setEmail(userEmail)
    setPassword(userPassword)
    setError("")
  }

  const doLogin = async () => {
    setError("")
    if (!email.trim() || !password) {
      setError("Please enter email and password.")
      return
    }
    const result = await login(email.trim(), password)
    if (!result.ok) {
      setError(result.error ?? "Invalid email or password.")
    }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      void doLogin()
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="flex w-full max-w-5xl overflow-hidden rounded-2xl bg-card shadow-xl">
        {/* Left side - branding */}
        <div className="hidden w-1/2 flex-col justify-between bg-primary p-10 lg:flex">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-foreground/20">
              <BrandingAppIcon className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="font-heading text-2xl text-primary-foreground">{branding.appName}</span>
          </div>

          <div className="space-y-6">
            <h1 className="font-heading text-4xl leading-tight text-primary-foreground text-balance">
              Cultivate your garden, one plant at a time.
            </h1>
            <p className="text-lg leading-relaxed text-primary-foreground/80">
              Track your plants, monitor their health, and never miss a watering schedule. Your digital garden companion.
            </p>
          </div>

          {(optionsLoading || loginOptions.length > 0) && (
            <div className="space-y-3 rounded-xl bg-primary-foreground/10 p-5">
              <p className="text-sm font-medium text-primary-foreground/90">
                {optionsLoading ? "Loading…" : "Sign in with an account"}
              </p>
              {!optionsLoading && (
                <div className="flex flex-col gap-2 text-sm text-primary-foreground/70">
                  {loginOptions.map((u) => (
                    <div key={u.email} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        {u.name}
                        {u.role === "admin" && (
                          <span className="ml-1.5 text-primary-foreground/80">(Admin)</span>
                        )}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="shrink-0 bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30"
                        onClick={() => fillCredentials(u.email)}
                      >
                        Use
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right side - form */}
        <div className="flex w-full flex-col justify-center p-8 lg:w-1/2 lg:p-12">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <BrandingAppIcon className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="font-heading text-2xl text-foreground">{branding.appName}</span>
          </div>

          <Card className="border-0 shadow-none">
            <CardHeader className="px-0 pt-0">
              <CardTitle className="font-heading text-3xl text-foreground">Welcome back</CardTitle>
              <CardDescription className="text-base text-muted-foreground">
                Sign in to access your garden dashboard
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <div className="space-y-5" onKeyDown={onKeyDown}>
                {error && (
                  <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 rounded-lg border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium text-foreground">
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 rounded-lg border-border bg-background pr-12 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={isLoggingIn}
                  onClick={() => void doLogin()}
                  className="h-12 w-full rounded-lg text-base font-medium sm:min-w-[140px]"
                >
                  {isLoggingIn ? "Signing in..." : "Sign in"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 w-full rounded-lg gap-2"
                  onClick={() => setRegistrationOpen(true)}
                >
                  <UserPlus className="h-5 w-5" />
                  Create an account
                </Button>
              </div>

              {/* Mobile: accounts from DB */}
              {!optionsLoading && loginOptions.length > 0 && (
                <div className="mt-6 rounded-lg border border-border bg-muted/50 p-4 lg:hidden">
                  <p className="text-sm font-medium text-foreground">Sign in with an account</p>
                  <div className="mt-2 flex flex-col gap-2">
                    {loginOptions.map((u) => (
                      <div key={u.email} className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm text-muted-foreground">
                          {u.name}
                          {u.role === "admin" && (
                            <span className="ml-1 text-foreground">(Admin)</span>
                          )}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fillCredentials(u.email)}
                        >
                          Use
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <RegistrationWizard
            open={registrationOpen}
            onOpenChange={setRegistrationOpen}
            onSuccess={() => {}}
            defaultCurrency={registrationDefaultCurrency}
            availableCurrencies={registrationCurrencies}
          />
        </div>
      </div>
    </div>
  )
}

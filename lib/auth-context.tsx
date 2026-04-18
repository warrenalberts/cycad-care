"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"

const STORAGE_KEY = "plant-portal-user"
/** Avoid infinite spinner if `/api/auth/session` never responds (DB/network). */
const SESSION_FETCH_TIMEOUT_MS = 15_000

export interface User {
  id: string
  email: string
  name: string
  avatar: string
  gardenName: string
  role?: "admin" | "user"
  /** Tier id (e.g. free, monthly, yearly, or custom). Controls limits and menu access. */
  plan?: string
  /** Sidebar view ids allowed for this user's tier. Set by session/login API from server tier config. */
  menuItems?: string[]
}

function getStoredUser(): User | null {
  if (typeof window === "undefined") return null
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    if (!s) return null
    return JSON.parse(s) as User
  } catch {
    return null
  }
}

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>
  logout: () => void
  updateUser: (updates: Partial<Pick<User, "name" | "gardenName" | "avatar">>) => void
  /** Refetch session to get latest user (e.g. plan, menuItems). Updates state and localStorage. */
  refreshUser: () => Promise<void>
  isLoading: boolean
  isLoggingIn: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  useEffect(() => {
    const stored = getStoredUser()
    if (!stored?.id) {
      setUser(null)
      setIsLoading(false)
      return
    }

    const ac = new AbortController()
    const tid = setTimeout(() => ac.abort(), SESSION_FETCH_TIMEOUT_MS)
    setUser(stored)

    fetch("/api/auth/session", { credentials: "same-origin", signal: ac.signal })
      .then((res) => {
        if (res.ok) return res.json()
        if (res.status === 401) {
          setUser(null)
          try {
            localStorage.removeItem(STORAGE_KEY)
          } catch {
            // ignore
          }
        }
        return null
      })
      .then((data) => {
        if (data?.user) {
          setUser(data.user)
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user))
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") {
          setUser(null)
          try {
            localStorage.removeItem(STORAGE_KEY)
          } catch {
            // ignore
          }
        }
      })
      .finally(() => {
        clearTimeout(tid)
        setIsLoading(false)
      })

    return () => {
      clearTimeout(tid)
      ac.abort()
    }
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    setIsLoggingIn(true)
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      if (res.ok) {
        const data = await res.json()
        const userData = data.user as User
        setUser(userData)
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(userData))
        } catch {
          // ignore storage errors
        }
        return { ok: true }
      }
      let errorMessage = "Invalid email or password."
      try {
        const data = (await res.json()) as { error?: string; code?: string }
        if (typeof data.error === "string" && data.error.trim()) errorMessage = data.error
      } catch {
        // use default
      }
      return { ok: false, error: errorMessage }
    } catch {
      return { ok: false, error: "Something went wrong. Please try again." }
    } finally {
      setIsLoggingIn(false)
    }
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    try {
      localStorage.removeItem(STORAGE_KEY)
      fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" })
        .catch(() => {})
        .finally(() => {
          window.location.href = "/"
        })
    } catch {
      window.location.href = "/"
    }
  }, [])

  const updateUser = useCallback((updates: Partial<Pick<User, "name" | "email" | "gardenName" | "avatar">>) => {
    setUser((prev) => {
      if (!prev) return null
      const next = { ...prev, ...updates }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const refreshUser = useCallback(async () => {
    const ac = new AbortController()
    const tid = setTimeout(() => ac.abort(), SESSION_FETCH_TIMEOUT_MS)
    try {
      const res = await fetch("/api/auth/session", { credentials: "same-origin", signal: ac.signal })
      if (!res.ok) {
        if (res.status === 401) {
          setUser(null)
          try {
            localStorage.removeItem(STORAGE_KEY)
          } catch {
            // ignore
          }
        }
        return
      }
      const data = await res.json().catch(() => null)
      if (data?.user) {
        setUser(data.user)
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user))
        } catch {
          // ignore
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setUser(null)
        try {
          localStorage.removeItem(STORAGE_KEY)
        } catch {
          // ignore
        }
      }
    } finally {
      clearTimeout(tid)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, refreshUser, isLoading, isLoggingIn }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

"use client"

import dynamic from "next/dynamic"
import { useAuth } from "@/lib/auth-context"
import { LoginForm } from "@/components/login-form"

const AuthenticatedApp = dynamic(
  () => import("@/components/authenticated-app").then((m) => ({ default: m.AuthenticatedApp })),
  {
    loading: () => (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    ),
  }
)

export default function Page() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!user) {
    return <LoginForm />
  }

  return <AuthenticatedApp user={user} />
}

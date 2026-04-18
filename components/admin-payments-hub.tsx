"use client"

import { useState, useEffect, useCallback } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { PayfastPaymentHealth } from "@/lib/payment-health"
import { AdminPaymentStatusDashboard } from "@/components/admin-payment-status-dashboard"
import { AdminPaymentConfiguration } from "@/components/admin-payment-configuration"
import { AdminPaymentLogsView } from "@/components/admin-payment-logs-view"
import { Activity, Settings2, FileText, CreditCard } from "lucide-react"

type Section = "status" | "configuration" | "logs"

const TAB_ITEMS: { value: Section; label: string; icon: typeof Activity }[] = [
  { value: "status", label: "Status", icon: Activity },
  { value: "configuration", label: "Configuration", icon: Settings2 },
  { value: "logs", label: "Logs", icon: FileText },
]

export function AdminPaymentsHub() {
  const [activeTab, setActiveTab] = useState<Section>("status")
  const [health, setHealth] = useState<PayfastPaymentHealth | null>(null)
  const [healthLoading, setHealthLoading] = useState(true)

  const loadHealth = useCallback(async () => {
    setHealthLoading(true)
    try {
      const res = await fetch("/api/admin/payment-health", { credentials: "same-origin", cache: "no-store" })
      const data = await res.json()
      if (res.ok && data && typeof data.healthy === "boolean") {
        setHealth(data as PayfastPaymentHealth)
      } else {
        setHealth(null)
      }
    } catch {
      setHealth(null)
    } finally {
      setHealthLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHealth()
  }, [loadHealth])

  useEffect(() => {
    if (activeTab === "status") void loadHealth()
  }, [activeTab, loadHealth])

  return (
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as Section)} className="min-h-full flex flex-col w-full">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 h-14">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">Payments</h1>
              <p className="text-xs text-muted-foreground">PayFast · health, configuration & audit logs</p>
            </div>
          </div>
        </div>
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <TabsList className="h-12 w-full justify-start rounded-none border-0 border-b-0 bg-transparent p-0 gap-0 overflow-x-auto">
            {TAB_ITEMS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="relative rounded-none border-0 border-b-2 border-transparent bg-transparent px-4 py-3 text-sm font-medium text-muted-foreground shadow-none outline-none transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none shrink-0"
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>

      <div className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <TabsContent value="status" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">
            Health, volume, revenue, pipeline, and recent failures — all scoped to the last 7 days unless noted.
          </p>
          <AdminPaymentStatusDashboard
            health={health}
            loading={healthLoading}
            onRefresh={loadHealth}
            showRefresh
          />
        </TabsContent>

        <TabsContent value="configuration" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">
            Merchant credentials, sandbox mode, ITN URL, and connection test.
          </p>
          <AdminPaymentConfiguration />
        </TabsContent>

        <TabsContent value="logs" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">
            Every PayFast initiate and webhook (ITN) event stored in the audit log.
          </p>
          <AdminPaymentLogsView />
        </TabsContent>
      </div>
    </Tabs>
  )
}

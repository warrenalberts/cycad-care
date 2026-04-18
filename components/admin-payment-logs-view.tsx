"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { format } from "date-fns"
import { Loader2, RefreshCw } from "lucide-react"
import { PAYFAST_FAILURE_ACTIONS } from "@/lib/payfast-audit-constants"

interface LogEntry {
  id: string
  user_id: string | null
  timestamp: string
  action: string
  entity_id: string | null
  details: Record<string, unknown>
}

function isFailureAction(action: string): boolean {
  return PAYFAST_FAILURE_ACTIONS.includes(action)
}

function detailsPreview(d: Record<string, unknown>): string {
  try {
    const s = JSON.stringify(d)
    return s.length > 180 ? `${s.slice(0, 180)}…` : s
  } catch {
    return "—"
  }
}

export function AdminPaymentLogsView() {
  const [entries, setEntries] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/payment-logs?limit=150", { credentials: "same-origin", cache: "no-store" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load")
      setEntries(Array.isArray(data.entries) ? data.entries : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
      setEntries([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Every payment attempt logs here: successful redirects to PayFast (<code className="text-xs bg-muted px-1 rounded">initiate_success</code>),
            configuration errors, and ITN (webhook) events including signature problems. No merchant secrets are stored.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 border-border bg-background gap-2"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </Button>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">{error}</p>
      )}

      {loading && entries.length === 0 ? (
        <p className="text-muted-foreground py-8">Loading payment logs…</p>
      ) : entries.length === 0 ? (
        <p className="text-muted-foreground py-8">No PayFast audit entries yet. Attempt a payment or ITN to see logs.</p>
      ) : (
        <div className="rounded-md border border-border overflow-x-auto bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Time</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead className="min-w-[200px]">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e) => (
                <TableRow key={e.id} className={isFailureAction(e.action) ? "bg-destructive/5" : undefined}>
                  <TableCell className="text-muted-foreground text-xs whitespace-nowrap align-top">
                    {e.timestamp ? format(new Date(e.timestamp), "PPp") : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs align-top">
                    <span className={isFailureAction(e.action) ? "text-destructive font-medium" : "text-foreground"}>
                      {e.action}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs align-top font-mono">{e.user_id ?? "—"}</TableCell>
                  <TableCell className="text-xs align-top font-mono max-w-[140px] truncate" title={e.entity_id ?? ""}>
                    {e.entity_id ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground align-top font-mono break-all">
                    {detailsPreview(e.details ?? {})}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

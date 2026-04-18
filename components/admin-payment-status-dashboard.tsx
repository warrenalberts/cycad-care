"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { format } from "date-fns"
import {
  CircleCheck,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Zap,
  Radio,
  Wallet,
  Clock,
  Ban,
  TrendingUp,
  Activity,
} from "lucide-react"
import type { PayfastPaymentHealth } from "@/lib/payment-health"
import { cn } from "@/lib/utils"

interface Props {
  health: PayfastPaymentHealth | null
  loading?: boolean
  onRefresh?: () => void
  showRefresh?: boolean
}

function formatZAR(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "R 0,00"
  return `R ${n.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function actionLabel(action: string): string {
  const labels: Record<string, string> = {
    initiate_error: "Initiate error",
    itn_signature_invalid: "ITN signature invalid",
    itn_missing_user: "ITN missing user",
    itn_error: "ITN handler error",
  }
  return labels[action] ?? action.replace(/_/g, " ")
}

function detailsPreview(d: Record<string, unknown>): string {
  try {
    const s = JSON.stringify(d)
    return s.length > 120 ? `${s.slice(0, 120)}…` : s
  } catch {
    return "—"
  }
}

function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  variant = "default",
}: {
  title: string
  value: string | number
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  variant?: "default" | "success" | "warning" | "danger" | "muted"
}) {
  const border =
    variant === "success"
      ? "border-primary/30 bg-primary/5"
      : variant === "warning"
        ? "border-amber-500/35 bg-amber-500/5"
        : variant === "danger"
          ? "border-destructive/40 bg-destructive/5"
          : variant === "muted"
            ? "border-border bg-muted/20"
            : "border-border bg-card"

  return (
    <Card className={cn("shadow-none", border)}>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
            <p className="text-2xl font-semibold tabular-nums text-foreground mt-1">{value}</p>
            {hint ? <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{hint}</p> : null}
          </div>
          <div
            className={cn(
              "rounded-lg p-2 shrink-0",
              variant === "success" && "bg-primary/15 text-primary",
              variant === "warning" && "bg-amber-500/15 text-amber-600 dark:text-amber-400",
              variant === "danger" && "bg-destructive/15 text-destructive",
              variant === "muted" && "bg-muted text-muted-foreground",
              variant === "default" && "bg-muted text-muted-foreground"
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function AdminPaymentStatusDashboard({ health, loading, onRefresh, showRefresh }: Props) {
  if (loading && !health) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm">Loading payment health dashboard…</p>
      </div>
    )
  }

  if (!health) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No status data. Check that you are signed in as admin and the database is reachable.
        </CardContent>
      </Card>
    )
  }

  const itnRatioPct =
    health.initiateSuccess7d > 0
      ? Math.min(100, Math.round((health.itnProcessed7d / health.initiateSuccess7d) * 100))
      : health.itnProcessed7d > 0
        ? 100
        : 0

  const statusLabel = health.healthy ? "Operational" : "Needs attention"

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex flex-wrap items-center gap-2">
            <Activity className="h-5 w-5 text-primary shrink-0" />
            Payment health dashboard
            <Badge variant={health.healthy ? "default" : "destructive"} className="font-normal">
              {statusLabel}
            </Badge>
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Rolling <strong className="text-foreground">7 days</strong> of PayFast audit events and{" "}
            <code className="text-xs bg-muted px-1 rounded">user_payments</code>. Open{" "}
            <strong className="text-foreground">Logs</strong> for full lines.
          </p>
        </div>
        {showRefresh && onRefresh ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2 border-border bg-background shrink-0"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
        ) : null}
      </div>

      {/* Overall health */}
      <Card
        className={cn(
          "overflow-hidden",
          health.healthy ? "border-primary/35 bg-primary/[0.06]" : "border-destructive/45 bg-destructive/[0.06]"
        )}
      >
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            {health.healthy ? (
              <CircleCheck className="h-5 w-5 text-primary shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            )}
            Integration status
          </CardTitle>
          <CardDescription>
            {health.healthy
              ? "No failure audits in the last 7 days and no payments stuck in PENDING for over 48 hours."
              : "Review failure breakdown and recent events below; fix configuration or ITN reachability as needed."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!health.healthy && (
            <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1 mb-4">
              {health.failureAuditCount7d > 0 && (
                <li>
                  <span className="text-destructive font-medium">{health.failureAuditCount7d}</span> failure event
                  {health.failureAuditCount7d === 1 ? "" : "s"} logged (initiate or ITN).
                </li>
              )}
              {health.stuckPendingCount > 0 && (
                <li>
                  <span className="text-destructive font-medium">{health.stuckPendingCount}</span> payment
                  {health.stuckPendingCount === 1 ? "" : "s"} in PENDING over 48h — ITN may not be reaching the app.
                </li>
              )}
            </ul>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-border bg-background/60 px-3 py-2">
              <p className="text-muted-foreground">Failures (7d)</p>
              <p className={cn("text-lg font-semibold tabular-nums", health.failureAuditCount7d > 0 && "text-destructive")}>
                {health.failureAuditCount7d}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/60 px-3 py-2">
              <p className="text-muted-foreground">Initiate errors</p>
              <p className={cn("text-lg font-semibold tabular-nums", health.initiateError7d > 0 && "text-destructive")}>
                {health.initiateError7d}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/60 px-3 py-2">
              <p className="text-muted-foreground">ITN failures</p>
              <p className={cn("text-lg font-semibold tabular-nums", health.itnFailure7d > 0 && "text-destructive")}>
                {health.itnFailure7d}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/60 px-3 py-2">
              <p className="text-muted-foreground">Stuck PENDING (&gt;48h)</p>
              <p className={cn("text-lg font-semibold tabular-nums", health.stuckPendingCount > 0 && "text-amber-600 dark:text-amber-400")}>
                {health.stuckPendingCount}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI grid */}
      <div>
        <h3 className="text-sm font-medium text-foreground mb-3">Volume &amp; revenue (7 days)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard
            title="PayFast redirects OK"
            value={health.initiateSuccess7d}
            hint="Successful initiate_success audit events"
            icon={Zap}
            variant="success"
          />
          <StatCard
            title="ITN processed"
            value={health.itnProcessed7d}
            hint="Webhook handled (itn_processed)"
            icon={Radio}
            variant="default"
          />
          <StatCard
            title="Completed payments"
            value={health.completePayments7d}
            hint="Rows marked COMPLETE in period"
            icon={TrendingUp}
            variant="muted"
          />
          <StatCard title="Gross revenue" value={formatZAR(health.revenue7d)} hint="Sum of COMPLETE amount_gross" icon={Wallet} variant="muted" />
          <StatCard
            title="Pending now"
            value={health.pendingTotal}
            hint="All PENDING rows (any age)"
            icon={Clock}
            variant={health.pendingTotal > 0 ? "warning" : "muted"}
          />
          <StatCard
            title="Cancelled (7d)"
            value={health.cancelledPayments7d}
            hint="User or PayFast cancelled"
            icon={Ban}
            variant="muted"
          />
        </div>
      </div>

      {/* Pipeline */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Initiate → ITN pipeline</CardTitle>
          <CardDescription>
            Compare successful redirects to PayFast with ITN completions. Lower ratio can mean abandoned checkouts or ITN
            issues.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              ITN events vs successful initiates:{" "}
              <strong className="text-foreground tabular-nums">
                {health.itnProcessed7d} / {health.initiateSuccess7d}
              </strong>
            </span>
            <span className="text-foreground font-medium tabular-nums">{itnRatioPct}%</span>
          </div>
          <Progress value={itnRatioPct} className="h-2" />
        </CardContent>
      </Card>

      {/* Recent failures table */}
      {health.recentFailures.length > 0 ? (
        <Card className="border-destructive/25">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Recent failure events
            </CardTitle>
            <CardDescription>Newest first · same actions as health checks</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Action</TableHead>
                  <TableHead className="w-[180px]">Time</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {health.recentFailures.map((f, i) => (
                  <TableRow key={`${f.action}-${f.created_at}-${i}`}>
                    <TableCell className="font-mono text-xs align-top">{actionLabel(f.action)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground align-top whitespace-nowrap">
                      {f.created_at ? format(new Date(f.created_at), "PPp") : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground align-top break-all max-w-md">
                      {detailsPreview(f.details)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-primary/20 bg-primary/[0.03]">
          <CardContent className="py-6 flex items-center gap-3 text-sm text-muted-foreground">
            <CircleCheck className="h-5 w-5 text-primary shrink-0" />
            No failure audit rows to show (last recorded failures appear here).
          </CardContent>
        </Card>
      )}
    </div>
  )
}

"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { CircleCheck, CircleX, Loader2, Copy, Stethoscope } from "lucide-react"

interface PaymentGatewayConfig {
  provider?: string
  payfast?: {
    merchantId?: string
    merchantKey?: string
    passphrase?: string
    sandbox?: boolean
  }
}

export function AdminPaymentConfiguration() {
  const { user } = useAuth()
  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayConfig>({
    provider: "payfast",
    payfast: { merchantId: "", merchantKey: "", passphrase: "", sandbox: true },
  })
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [paymentTestLoading, setPaymentTestLoading] = useState(false)
  const [paymentPublicOrigin, setPaymentPublicOrigin] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)
  const [paymentTestResult, setPaymentTestResult] = useState<{
    ok: boolean
    notifyUrl: string
    processUrl: string | null
    checks: { id: string; label: string; ok: boolean; detail?: string }[]
    sandbox: boolean | null
  } | null>(null)

  const payfast = paymentConfig?.payfast ?? { merchantId: "", merchantKey: "", passphrase: "", sandbox: true }

  useEffect(() => {
    setPaymentPublicOrigin(typeof window !== "undefined" ? window.location.origin : "")
  }, [])

  useEffect(() => {
    if (!user?.id) return
    ;(async () => {
      try {
        const configRes = await fetch(`/api/admin/site-config?userId=${user.id}`)
        const configData = await configRes.json()
        if (configRes.ok && configData.config?.paymentGateway) {
          setPaymentConfig(configData.config.paymentGateway)
        }
      } catch (_) {}
    })()
  }, [user?.id])

  const handleSavePaymentConfig = async () => {
    if (!user?.id) return
    setPaymentSaving(true)
    setLocalError(null)
    try {
      const res = await fetch("/api/admin/site-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          config: { paymentGateway: paymentConfig },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save config")
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Failed to save config")
    } finally {
      setPaymentSaving(false)
    }
  }

  const handleTestPaymentGateway = async () => {
    setPaymentTestLoading(true)
    setPaymentTestResult(null)
    setLocalError(null)
    try {
      const pf = paymentConfig?.payfast ?? { merchantId: "", merchantKey: "", passphrase: "", sandbox: true }
      const res = await fetch("/api/admin/payment-gateway/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          payfast: {
            merchantId: pf.merchantId ?? "",
            merchantKey: pf.merchantKey ?? "",
            passphrase: pf.passphrase ?? "",
            sandbox: !!pf.sandbox,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Test failed")
      setPaymentTestResult({
        ok: !!data.ok,
        notifyUrl: String(data.notifyUrl ?? ""),
        processUrl: data.processUrl != null ? String(data.processUrl) : null,
        checks: Array.isArray(data.checks) ? data.checks : [],
        sandbox: typeof data.sandbox === "boolean" ? data.sandbox : null,
      })
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Payment gateway test failed")
    } finally {
      setPaymentTestLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {localError && (
        <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
          {localError}
        </p>
      )}

      <div className="rounded-lg border border-border bg-card p-6 space-y-4">
        <h2 className="font-semibold text-foreground">PayFast</h2>
        <p className="text-sm text-muted-foreground">
          Configure PayFast for subscription payments. Values are stored in site config. Use{" "}
          <strong className="text-foreground">Test configuration</strong> to validate credentials (no charge). See
          troubleshooting for ITN (webhook) issues.
        </p>
        <div className="grid gap-4 max-w-md">
          <div className="grid gap-2">
            <Label>Merchant ID</Label>
            <Input
              value={payfast.merchantId ?? ""}
              onChange={(e) =>
                setPaymentConfig((c) => ({
                  ...c,
                  payfast: { ...payfast, merchantId: e.target.value },
                }))
              }
              placeholder="PayFast Merchant ID"
              className="border-border bg-background text-foreground"
            />
          </div>
          <div className="grid gap-2">
            <Label>Merchant Key</Label>
            <Input
              type="password"
              value={payfast.merchantKey ?? ""}
              onChange={(e) =>
                setPaymentConfig((c) => ({
                  ...c,
                  payfast: { ...payfast, merchantKey: e.target.value },
                }))
              }
              placeholder="PayFast Merchant Key"
              className="border-border bg-background text-foreground"
            />
          </div>
          <div className="grid gap-2">
            <Label>Passphrase</Label>
            <Input
              type="password"
              value={payfast.passphrase ?? ""}
              onChange={(e) =>
                setPaymentConfig((c) => ({
                  ...c,
                  payfast: { ...payfast, passphrase: e.target.value },
                }))
              }
              placeholder="Must match PayFast dashboard (required for valid ITN signatures)"
              className="border-border bg-background text-foreground"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="sandbox-pay"
              checked={!!payfast.sandbox}
              onChange={(e) =>
                setPaymentConfig((c) => ({
                  ...c,
                  payfast: { ...payfast, sandbox: e.target.checked },
                }))
              }
              className="rounded border-border"
            />
            <Label htmlFor="sandbox-pay">Use sandbox / test mode</Label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleSavePaymentConfig} disabled={paymentSaving}>
              {paymentSaving ? "Saving…" : "Save payment settings"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="gap-2 border-border bg-background text-foreground"
              onClick={handleTestPaymentGateway}
              disabled={paymentTestLoading}
            >
              {paymentTestLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Stethoscope className="h-4 w-4" />
              )}
              Test configuration
            </Button>
          </div>
        </div>

        <div className="rounded-md border border-border bg-muted/30 p-4 space-y-2 max-w-2xl">
          <h3 className="text-sm font-medium text-foreground">Instant Transaction Notification (ITN) URL</h3>
          <p className="text-xs text-muted-foreground">
            PayFast POSTs payment results here. It must match the URL your app serves (HTTPS in production).
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="text-xs bg-muted px-2 py-1.5 rounded border border-border break-all flex-1 min-w-[200px]">
              {paymentPublicOrigin ? `${paymentPublicOrigin}/api/payfast/notify` : "…/api/payfast/notify"}
            </code>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 border-border bg-background"
              disabled={!paymentPublicOrigin}
              onClick={() => {
                if (paymentPublicOrigin) {
                  void navigator.clipboard.writeText(`${paymentPublicOrigin}/api/payfast/notify`)
                }
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {paymentTestResult && (
          <div className="rounded-md border border-border bg-card p-4 space-y-3 max-w-2xl">
            <div className="flex items-center gap-2">
              {paymentTestResult.ok ? (
                <CircleCheck className="h-5 w-5 text-primary shrink-0" />
              ) : (
                <CircleX className="h-5 w-5 text-destructive shrink-0" />
              )}
              <span className="font-medium text-foreground">
                {paymentTestResult.ok ? "All checks passed" : "Some checks need attention"}
              </span>
            </div>
            {paymentTestResult.processUrl && (
              <p className="text-xs text-muted-foreground">
                Process URL: <code className="bg-muted px-1 rounded">{paymentTestResult.processUrl}</code>
              </p>
            )}
            <ul className="space-y-2 text-sm">
              {paymentTestResult.checks.map((c) => (
                <li key={c.id} className="flex gap-2 items-start">
                  {c.ok ? (
                    <CircleCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  ) : (
                    <CircleX className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                  )}
                  <span>
                    <span className="font-medium text-foreground">{c.label}</span>
                    {c.detail ? (
                      <span className="text-muted-foreground block text-xs mt-0.5">{c.detail}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Accordion type="single" collapsible className="max-w-2xl border border-border rounded-lg px-4">
          <AccordionItem value="troubleshooting" className="border-0">
            <AccordionTrigger className="text-foreground hover:no-underline py-3">
              Troubleshooting & PayFast checklist
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground space-y-3 text-sm pb-4">
              <p>
                <strong className="text-foreground">ITN not updating payments:</strong> Passphrase here must match
                PayFast → Settings → Integration. The <strong className="text-foreground">Logs</strong> tab records{" "}
                <code className="text-xs bg-muted px-1 rounded">itn_signature_invalid</code> for failed verifies.
              </p>
              <p>
                <strong className="text-foreground">Sandbox vs live:</strong> Sandbox credentials with &quot;Use
                sandbox&quot; checked. Live keys use{" "}
                <code className="text-xs bg-muted px-1 rounded">www.payfast.co.za</code>.
              </p>
              <p>
                <strong className="text-foreground">Public URL:</strong> ITN uses this site&apos;s host (or{" "}
                <code className="text-xs bg-muted px-1 rounded">NEXT_PUBLIC_APP_URL</code>).
              </p>
              <p>
                <strong className="text-foreground">End-to-end test:</strong> Save, run Test configuration, then a
                sandbox payment from Upgrade or account billing.
              </p>
              <p className="text-xs space-y-1">
                <a
                  href="https://developers.payfast.co.za/docs#quickstart"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline-offset-2 hover:underline"
                >
                  PayFast docs — Quick start
                </a>
                {" · "}
                <a
                  href="https://developers.payfast.co.za/docs#step_4_confirm_payment"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline-offset-2 hover:underline"
                >
                  ITN / confirm payment
                </a>
                {" · "}
                <code className="text-xs bg-muted px-1 rounded">docs/PAYFAST.md</code>
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  )
}

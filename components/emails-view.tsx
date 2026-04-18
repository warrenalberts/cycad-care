"use client"

import React, { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Mail, Settings2 } from "lucide-react"

export function EmailsView() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<"setup-smtp" | "emails">("setup-smtp")
  const [error, setError] = useState<string | null>(null)
  const [smtpConfig, setSmtpConfig] = useState<{
    enabled: boolean
    useTls: boolean
    username: string
    fromEmail: string
    host: string
    port: number
  }>({ enabled: false, useTls: true, username: "", fromEmail: "", host: "", port: 587 })
  const [smtpPassword, setSmtpPassword] = useState("")
  const [smtpSaving, setSmtpSaving] = useState(false)
  const [smtpTestLoading, setSmtpTestLoading] = useState(false)
  const [emailTemplates, setEmailTemplates] = useState<{ id: string; subject: string; body: string }[]>([])
  const [emailTemplatesLoading, setEmailTemplatesLoading] = useState(false)
  const [emailTemplatesSavingId, setEmailTemplatesSavingId] = useState<string | null>(null)

  const loadSmtpConfig = async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/site-config?userId=${user.id}`)
      const data = await res.json()
      if (res.ok && data.config?.smtp) {
        const s = data.config.smtp
        setSmtpConfig({
          enabled: s.enabled ?? false,
          useTls: s.useTls ?? true,
          username: s.username ?? "",
          fromEmail: s.fromEmail ?? "",
          host: s.host ?? "",
          port: typeof s.port === "number" ? s.port : parseInt(String(s.port ?? 587), 10) || 587,
        })
      }
    } catch (_) {}
  }

  const loadEmailTemplates = async () => {
    if (!user?.id) return
    setEmailTemplatesLoading(true)
    try {
      const res = await fetch("/api/admin/email-templates", { credentials: "same-origin" })
      const data = await res.json()
      if (res.ok && Array.isArray(data.templates)) setEmailTemplates(data.templates)
    } catch {
      setError("Failed to load email templates")
    } finally {
      setEmailTemplatesLoading(false)
    }
  }

  useEffect(() => {
    if (user?.id) {
      loadSmtpConfig()
    }
  }, [user?.id])

  useEffect(() => {
    if (activeTab === "emails" && user?.id) loadEmailTemplates()
  }, [activeTab, user?.id])

  const handleSaveSmtpConfig = async () => {
    if (!user?.id) return
    setSmtpSaving(true)
    setError(null)
    try {
      const payload: Record<string, unknown> = { ...smtpConfig }
      if (smtpPassword.trim()) payload.password = smtpPassword.trim()
      const res = await fetch("/api/admin/site-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: { smtp: payload } }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save")
      if (data.config?.smtp) {
        setSmtpConfig({
          enabled: data.config.smtp.enabled ?? smtpConfig.enabled,
          useTls: data.config.smtp.useTls ?? smtpConfig.useTls,
          username: data.config.smtp.username ?? smtpConfig.username,
          fromEmail: data.config.smtp.fromEmail ?? smtpConfig.fromEmail,
          host: data.config.smtp.host ?? smtpConfig.host,
          port: data.config.smtp.port ?? smtpConfig.port,
        })
        setSmtpPassword("")
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save SMTP config")
    } finally {
      setSmtpSaving(false)
    }
  }

  const handleTestSmtp = async () => {
    if (!user?.id) return
    setSmtpTestLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/smtp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Test failed")
      setError(null)
      alert(`Test email sent to ${data.to ?? user.email}.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "SMTP test failed")
    } finally {
      setSmtpTestLoading(false)
    }
  }

  const handleSaveEmailTemplate = async (id: string, subject: string, body: string) => {
    if (!user?.id) return
    setEmailTemplatesSavingId(id)
    setError(null)
    try {
      const res = await fetch("/api/admin/email-templates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id, subject, body }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save")
      setEmailTemplates((prev) => prev.map((t) => (t.id === id ? { ...t, subject: data.template?.subject ?? subject, body: data.template?.body ?? body } : t)))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save email template")
    } finally {
      setEmailTemplatesSavingId(null)
    }
  }

  const tabItems = [
    { value: "setup-smtp" as const, label: "Setup SMTP", icon: Settings2 },
    { value: "emails" as const, label: "Emails", icon: Mail },
  ]

  return (
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "setup-smtp" | "emails")} className="min-h-full flex flex-col w-full">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 h-14">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">Emails</h1>
              <p className="text-xs text-muted-foreground">SMTP configuration and email templates</p>
            </div>
          </div>
          <TabsList className="h-12 w-full justify-start rounded-none border-0 border-b-0 bg-transparent p-0 gap-0 overflow-x-auto">
            {tabItems.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 py-3"
                onClick={() => setActiveTab(value)}
              >
                <Icon className="h-4 w-4 mr-2" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>

      <div className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6">
        {error && (
          <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}

        <TabsContent value="setup-smtp" className="space-y-6 pt-4 mt-0">
          <div className="rounded-lg border border-border bg-card p-6 space-y-4">
            <h2 className="font-semibold text-foreground">Edit SMTP Configuration</h2>
            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="smtp-enabled"
                  checked={smtpConfig.enabled}
                  onCheckedChange={(v) => setSmtpConfig((c) => ({ ...c, enabled: v === true }))}
                />
                <Label htmlFor="smtp-enabled" className="cursor-pointer">Enable SMTP</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="smtp-tls"
                  checked={smtpConfig.useTls}
                  onCheckedChange={(v) => setSmtpConfig((c) => ({ ...c, useTls: v === true }))}
                />
                <Label htmlFor="smtp-tls" className="cursor-pointer">Enable TLS</Label>
              </div>
            </div>
            <div className="grid gap-4 max-w-md">
              <div className="grid gap-2">
                <Label>SMTP Username</Label>
                <Input
                  value={smtpConfig.username}
                  onChange={(e) => setSmtpConfig((c) => ({ ...c, username: e.target.value }))}
                  placeholder="SMTP username"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label>SMTP From Email</Label>
                <Input
                  type="email"
                  value={smtpConfig.fromEmail}
                  onChange={(e) => setSmtpConfig((c) => ({ ...c, fromEmail: e.target.value }))}
                  placeholder="e.g. noreply@example.com"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label>SMTP Email Password</Label>
                <Input
                  type="password"
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="border-border bg-background text-foreground"
                  autoComplete="new-password"
                />
              </div>
              <div className="grid gap-2">
                <Label>SMTP Host Address</Label>
                <Input
                  value={smtpConfig.host}
                  onChange={(e) => setSmtpConfig((c) => ({ ...c, host: e.target.value }))}
                  placeholder="e.g. smtp.gmail.com"
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label>SMTP Port Number</Label>
                <Input
                  type="number"
                  value={smtpConfig.port || ""}
                  onChange={(e) => setSmtpConfig((c) => ({ ...c, port: parseInt(e.target.value, 10) || 587 }))}
                  placeholder="587"
                  className="border-border bg-background text-foreground"
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Note: Settings must be saved before you can send a test email.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={handleTestSmtp} disabled={smtpTestLoading}>
                {smtpTestLoading ? "Sending…" : "Test SMTP"}
              </Button>
              <Button onClick={handleSaveSmtpConfig} disabled={smtpSaving}>
                {smtpSaving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="emails" className="space-y-6 pt-4 mt-0">
          <p className="text-sm text-muted-foreground">
            Configure email content sent when a user registers (welcome) or when a payment succeeds (confirmation). Use placeholders: Welcome — <code className="text-xs bg-muted px-1 rounded">{`{{name}}`}</code>, <code className="text-xs bg-muted px-1 rounded">{`{{email}}`}</code>. Payment — <code className="text-xs bg-muted px-1 rounded">{`{{name}}`}</code>, <code className="text-xs bg-muted px-1 rounded">{`{{email}}`}</code>, <code className="text-xs bg-muted px-1 rounded">{`{{amount}}`}</code>, <code className="text-xs bg-muted px-1 rounded">{`{{currency}}`}</code>, <code className="text-xs bg-muted px-1 rounded">{`{{item_name}}`}</code>, <code className="text-xs bg-muted px-1 rounded">{`{{date}}`}</code>. When SMTP is enabled in Setup SMTP, those emails use that configuration.
          </p>
          {emailTemplatesLoading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : (
            <div className="space-y-8">
              {emailTemplates.map((t) => (
                <div key={t.id} className="rounded-lg border border-border bg-card p-6 space-y-4">
                  <h2 className="font-semibold text-foreground">
                    {t.id === "welcome" ? "Welcome email" : "Payment confirmation email"}
                  </h2>
                  <div className="grid gap-2">
                    <Label>Subject</Label>
                    <Input
                      value={t.subject}
                      onChange={(e) => setEmailTemplates((prev) => prev.map((x) => (x.id === t.id ? { ...x, subject: e.target.value } : x)))}
                      className="border-border bg-background text-foreground"
                      placeholder="Email subject"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Body (plain text)</Label>
                    <Textarea
                      value={t.body}
                      onChange={(e) => setEmailTemplates((prev) => prev.map((x) => (x.id === t.id ? { ...x, body: e.target.value } : x)))}
                      className="min-h-[180px] border-border bg-background text-foreground font-mono text-sm"
                      placeholder="Email body. Use {{name}}, {{email}}, etc."
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => handleSaveEmailTemplate(t.id, t.subject, t.body)}
                    disabled={emailTemplatesSavingId === t.id}
                  >
                    {emailTemplatesSavingId === t.id ? "Saving…" : "Save"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </div>
    </Tabs>
  )
}

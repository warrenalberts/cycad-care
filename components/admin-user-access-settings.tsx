"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react"
import { currencyOptionLabel, DEFAULT_AVAILABLE_CURRENCIES } from "@/lib/currency"
import type { UserSettings } from "@/lib/db-system-config"

type StatusRow = {
  id: string
  label: string
  allowsLogin: boolean
  sortOrder: number
  createdAt: string
}

function applyUserSettingsToForm(
  us: UserSettings,
  setters: {
    setDefaultRegistrationStatusId: (v: string) => void
    setCurrencyCodeRows: (v: string[]) => void
    setDefaultCurrency: (v: string) => void
    setLedgerCurrency: (v: string) => void
    setFxRateInputs: (v: Record<string, string>) => void
  }
) {
  const raw = us.defaultRegistrationStatusId
  setters.setDefaultRegistrationStatusId(raw == null || raw === "" ? "__inherit__" : String(raw))
  const list =
    Array.isArray(us.availableCurrencies) && us.availableCurrencies.length > 0
      ? us.availableCurrencies.map((x: string) => String(x).trim().toUpperCase())
      : [...DEFAULT_AVAILABLE_CURRENCIES]
  setters.setCurrencyCodeRows([...list])
  const dc = typeof us.defaultCurrency === "string" ? us.defaultCurrency.trim().toUpperCase() : "USD"
  setters.setDefaultCurrency(list.includes(dc) ? dc : list[0])
  const ledRaw = typeof us.ledgerCurrency === "string" ? us.ledgerCurrency.trim().toUpperCase() : ""
  const led = ledRaw && list.includes(ledRaw) ? ledRaw : list.includes(dc) ? dc : list[0] ?? "USD"
  setters.setLedgerCurrency(led)
  const fxRaw =
    us.fxRatesPerLedgerUnit && typeof us.fxRatesPerLedgerUnit === "object"
      ? (us.fxRatesPerLedgerUnit as Record<string, unknown>)
      : {}
  const inputs: Record<string, string> = {}
  for (const c of list) {
    const v = fxRaw[c]
    const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN
    inputs[c] = c === led ? "1" : Number.isFinite(n) && n > 0 ? String(n) : "1"
  }
  setters.setFxRateInputs(inputs)
}

export function AdminUserAccessSettings({
  seedUserSettings = null,
  deferUntilSystemConfig = false,
}: {
  /** From parent GET /api/admin/system-config so this panel skips a duplicate fetch */
  seedUserSettings?: UserSettings | null
  /** True while parent is loading system config (same tab) */
  deferUntilSystemConfig?: boolean
} = {}) {
  const [statuses, setStatuses] = useState<StatusRow[]>([])
  const [loading, setLoading] = useState(true)
  const [defaultRegistrationStatusId, setDefaultRegistrationStatusId] = useState<string>("__inherit__")
  const [defaultCurrency, setDefaultCurrency] = useState<string>("USD")
  /** ISO code of the currency amounts are stored in (ledger) for plants / reporting. */
  const [ledgerCurrency, setLedgerCurrency] = useState<string>("USD")
  /** Units of each enabled currency per 1 unit of `ledgerCurrency` (string inputs for admin form). */
  const [fxRateInputs, setFxRateInputs] = useState<Record<string, string>>({})
  /** Raw row values while editing (uppercase letters only, max 3 chars per row). */
  const [currencyCodeRows, setCurrencyCodeRows] = useState<string[]>([...DEFAULT_AVAILABLE_CURRENCIES])
  const [userSettingsSaving, setUserSettingsSaving] = useState(false)
  const [userSettingsMessage, setUserSettingsMessage] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [editRow, setEditRow] = useState<StatusRow | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [formId, setFormId] = useState("")
  const [formLabel, setFormLabel] = useState("")
  const [formAllowsLogin, setFormAllowsLogin] = useState(false)
  const [formSort, setFormSort] = useState("0")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const stRes = await fetch("/api/admin/user-account-statuses", { credentials: "same-origin", cache: "no-store" })
      const stData = await stRes.json()
      if (stRes.ok && Array.isArray(stData.statuses)) {
        setStatuses(stData.statuses)
      } else {
        setStatuses([])
      }

      if (seedUserSettings) {
        applyUserSettingsToForm(seedUserSettings, {
          setDefaultRegistrationStatusId,
          setCurrencyCodeRows,
          setDefaultCurrency,
          setLedgerCurrency,
          setFxRateInputs,
        })
      } else {
        const cfgRes = await fetch("/api/admin/system-config", { credentials: "same-origin", cache: "no-store" })
        const cfgData = await cfgRes.json()
        if (cfgRes.ok && cfgData.config?.userSettings) {
          applyUserSettingsToForm(cfgData.config.userSettings as UserSettings, {
            setDefaultRegistrationStatusId,
            setCurrencyCodeRows,
            setDefaultCurrency,
            setLedgerCurrency,
            setFxRateInputs,
          })
        } else {
          setDefaultRegistrationStatusId("__inherit__")
          setDefaultCurrency("USD")
          setCurrencyCodeRows([...DEFAULT_AVAILABLE_CURRENCIES])
          setLedgerCurrency("USD")
          setFxRateInputs(Object.fromEntries(DEFAULT_AVAILABLE_CURRENCIES.map((c) => [c, "1"])))
        }
      }
    } catch {
      setStatuses([])
    } finally {
      setLoading(false)
    }
  }, [seedUserSettings])

  useEffect(() => {
    if (deferUntilSystemConfig) return
    void loadAll()
  }, [deferUntilSystemConfig, loadAll])

  const validCurrencyCodes = useMemo(() => {
    const out: string[] = []
    const seen = new Set<string>()
    for (const r of currencyCodeRows) {
      const c = r.trim().toUpperCase()
      if (!/^[A-Z]{3}$/.test(c)) continue
      if (seen.has(c)) continue
      seen.add(c)
      out.push(c)
    }
    return out
  }, [currencyCodeRows])

  useEffect(() => {
    if (validCurrencyCodes.length > 0 && !validCurrencyCodes.includes(defaultCurrency)) {
      setDefaultCurrency(validCurrencyCodes[0])
    }
  }, [validCurrencyCodes, defaultCurrency])

  useEffect(() => {
    if (validCurrencyCodes.length === 0) return
    setLedgerCurrency((led) => (validCurrencyCodes.includes(led) ? led : validCurrencyCodes[0]))
  }, [validCurrencyCodes])

  useEffect(() => {
    setFxRateInputs((prev) => {
      const next: Record<string, string> = { ...prev }
      for (const c of validCurrencyCodes) {
        if (next[c] === undefined) next[c] = "1"
      }
      for (const k of Object.keys(next)) {
        if (!validCurrencyCodes.includes(k)) delete next[k]
      }
      if (validCurrencyCodes.includes(ledgerCurrency)) {
        next[ledgerCurrency] = "1"
      }
      return next
    })
  }, [validCurrencyCodes, ledgerCurrency])

  const saveUserSettings = async () => {
    setUserSettingsSaving(true)
    setUserSettingsMessage(null)
    try {
      if (validCurrencyCodes.length === 0) {
        setUserSettingsMessage("Add at least one valid 3-letter ISO currency code (e.g. USD, ZAR).")
        return
      }
      if (!validCurrencyCodes.includes(defaultCurrency)) {
        setUserSettingsMessage("Default currency must be one of the codes in your list.")
        return
      }
      if (!validCurrencyCodes.includes(ledgerCurrency)) {
        setUserSettingsMessage("Ledger currency must be one of the codes in your list.")
        return
      }
      const fxRatesPerLedgerUnit: Record<string, number> = {}
      for (const c of validCurrencyCodes) {
        if (c === ledgerCurrency) {
          fxRatesPerLedgerUnit[c] = 1
          continue
        }
        const raw = (fxRateInputs[c] ?? "1").trim()
        const n = parseFloat(raw.replace(",", "."))
        if (!Number.isFinite(n) || n <= 0) {
          setUserSettingsMessage(`FX rate for ${c} must be a positive number (units of ${c} per 1 ${ledgerCurrency}).`)
          return
        }
        fxRatesPerLedgerUnit[c] = n
      }
      const registrationDefaultId =
        defaultRegistrationStatusId === "__inherit__" ? null : defaultRegistrationStatusId
      const res = await fetch("/api/admin/system-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          userSettings: {
            defaultRegistrationStatusId: registrationDefaultId,
            defaultCurrency,
            availableCurrencies: validCurrencyCodes,
            ledgerCurrency,
            fxRatesPerLedgerUnit,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save")
      setUserSettingsMessage("Saved user settings.")
      setTimeout(() => setUserSettingsMessage(null), 4000)
    } catch (e) {
      setUserSettingsMessage(e instanceof Error ? e.message : "Save failed")
    } finally {
      setUserSettingsSaving(false)
    }
  }

  const defaultCurrencySelectValue = validCurrencyCodes.includes(defaultCurrency)
    ? defaultCurrency
    : (validCurrencyCodes[0] ?? "USD")

  const openCreate = () => {
    setFormError(null)
    setFormId("")
    setFormLabel("")
    setFormAllowsLogin(false)
    setFormSort("0")
    setCreateOpen(true)
  }

  const openEdit = (s: StatusRow) => {
    setFormError(null)
    setEditRow(s)
    setFormLabel(s.label)
    setFormAllowsLogin(s.allowsLogin)
    setFormSort(String(s.sortOrder))
  }

  const saveCreate = async () => {
    setSaving(true)
    setFormError(null)
    try {
      const res = await fetch("/api/admin/user-account-statuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          id: formId.trim().toLowerCase(),
          label: formLabel.trim(),
          allowsLogin: formAllowsLogin,
          sortOrder: parseInt(formSort, 10) || 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Create failed")
      setCreateOpen(false)
      await loadAll()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Create failed")
    } finally {
      setSaving(false)
    }
  }

  const saveEdit = async () => {
    if (!editRow) return
    setSaving(true)
    setFormError(null)
    try {
      const res = await fetch(`/api/admin/user-account-statuses/${encodeURIComponent(editRow.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          label: formLabel.trim(),
          allowsLogin: formAllowsLogin,
          sortOrder: parseInt(formSort, 10) || 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Update failed")
      setEditRow(null)
      await loadAll()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Update failed")
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteId) return
    setSaving(true)
    setFormError(null)
    try {
      const res = await fetch(`/api/admin/user-account-statuses/${encodeURIComponent(deleteId)}`, {
        method: "DELETE",
        credentials: "same-origin",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Delete failed")
      setDeleteId(null)
      await loadAll()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Delete failed")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-card p-6 space-y-4">
        <h2 className="font-semibold text-foreground">User settings</h2>
        <p className="text-sm text-muted-foreground">
          Control what happens when someone registers on the public sign-up form. New accounts get the selected{" "}
          <strong className="text-foreground">account status</strong>. Only statuses with{" "}
          <strong className="text-foreground">Can sign in</strong> allow login; admins always sign in regardless of status.
          Default <strong className="text-foreground">currency</strong> applies to new sign-ups and to users created by an admin without picking a currency. Only listed currencies appear in user dropdowns.
        </p>
        <div className="grid gap-3 max-w-lg">
          <div>
            <Label className="text-foreground">Currencies users can choose</Label>
            <p className="text-xs text-muted-foreground mt-1">
              ISO 4217 codes (three letters). Shown in <strong className="text-foreground">Preferences</strong> and{" "}
              <strong className="text-foreground">Create account</strong>.
            </p>
          </div>
          <div className="space-y-2 rounded-md border border-border p-3 bg-muted/20">
            {currencyCodeRows.map((code, i) => (
              <div key={i} className="flex gap-2 items-center">
                <Input
                  value={code}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3)
                    setCurrencyCodeRows((rows) => {
                      const next = [...rows]
                      next[i] = v
                      return next
                    })
                  }}
                  placeholder="e.g. ZAR"
                  className="w-28 font-mono uppercase border-border bg-background text-foreground"
                  maxLength={3}
                  disabled={loading}
                  aria-label={`Currency code ${i + 1}`}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  disabled={loading || currencyCodeRows.length <= 1}
                  onClick={() => setCurrencyCodeRows((rows) => rows.filter((_, j) => j !== i))}
                  title="Remove"
                  aria-label="Remove currency row"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="gap-1"
              disabled={loading}
              onClick={() => setCurrencyCodeRows((rows) => [...rows, ""])}
            >
              <Plus className="h-4 w-4" />
              Add currency
            </Button>
          </div>
        </div>
        <div className="grid gap-2 max-w-md">
          <Label className="text-foreground">Default currency for new users</Label>
          <Select
            value={defaultCurrencySelectValue}
            onValueChange={(v) => setDefaultCurrency(v)}
            disabled={loading || validCurrencyCodes.length === 0}
          >
            <SelectTrigger className="border-border bg-background text-foreground">
              <SelectValue placeholder="Currency" />
            </SelectTrigger>
            <SelectContent>
              {validCurrencyCodes.map((c) => (
                <SelectItem key={c} value={c}>
                  {currencyOptionLabel(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Initial selection on the registration form and fallback for <code className="text-xs bg-muted px-1 rounded">user_preferences.currency</code> when not specified.
          </p>
        </div>
        <div className="grid gap-2 max-w-md">
          <Label className="text-foreground">Ledger currency (stored amounts)</Label>
          <Select
            value={validCurrencyCodes.includes(ledgerCurrency) ? ledgerCurrency : validCurrencyCodes[0]}
            onValueChange={(v) => setLedgerCurrency(v)}
            disabled={loading || validCurrencyCodes.length === 0}
          >
            <SelectTrigger className="border-border bg-background text-foreground">
              <SelectValue placeholder="Ledger" />
            </SelectTrigger>
            <SelectContent>
              {validCurrencyCodes.map((c) => (
                <SelectItem key={c} value={c}>
                  {currencyOptionLabel(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Purchase price, market value, and reporting totals are stored in this currency. Users still pick a{" "}
            <strong className="text-foreground">display</strong> currency in Preferences; amounts convert using the rates below.
          </p>
        </div>
        <div className="grid gap-2 max-w-2xl">
          <Label className="text-foreground">FX rates (per 1 {ledgerCurrency})</Label>
          <p className="text-xs text-muted-foreground">
            For each currency, enter how many units equal <strong className="text-foreground">1 {ledgerCurrency}</strong>. Example: ledger USD, ZAR ={" "}
            <span className="font-mono">18.5</span> means 1 USD = 18.5 ZAR. The ledger row is always 1.
          </p>
          <div className="rounded-md border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Currency</TableHead>
                  <TableHead className="w-[200px]">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {validCurrencyCodes.map((c) => (
                  <TableRow key={c}>
                    <TableCell className="font-mono">{c}</TableCell>
                    <TableCell>
                      {c === ledgerCurrency ? (
                        <span className="text-muted-foreground tabular-nums">1</span>
                      ) : (
                        <Input
                          type="text"
                          inputMode="decimal"
                          className="font-mono tabular-nums border-border bg-background max-w-[160px]"
                          value={fxRateInputs[c] ?? "1"}
                          onChange={(e) => {
                            const v = e.target.value
                            setFxRateInputs((prev) => ({ ...prev, [c]: v }))
                          }}
                          disabled={loading}
                          aria-label={`FX rate for ${c}`}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
        <div className="grid gap-2 max-w-md">
          <Label className="text-foreground">Default status for new registrations</Label>
          <Select
            value={defaultRegistrationStatusId}
            onValueChange={setDefaultRegistrationStatusId}
            disabled={loading}
          >
            <SelectTrigger className="border-border bg-background text-foreground">
              <SelectValue placeholder="Choose default" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__inherit__">Automatic (pending, or first available)</SelectItem>
              {statuses.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label} ({s.id})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Stored with currency in <code className="text-xs bg-muted px-1 rounded">system_config.user_settings</code>.
          </p>
        </div>
        {userSettingsMessage && (
          <p className={`text-sm ${userSettingsMessage.startsWith("Saved") ? "text-primary" : "text-destructive"}`}>
            {userSettingsMessage}
          </p>
        )}
        <Button type="button" variant="secondary" className="gap-2" onClick={() => void saveUserSettings()} disabled={userSettingsSaving || loading}>
          {userSettingsSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save user settings
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">User account statuses</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Separate from plant statuses. Each user has one account status. Changes are audited as{" "}
              <code className="text-xs bg-muted px-1 rounded">admin_user_account_status</code>.
            </p>
          </div>
          <Button type="button" variant="secondary" className="gap-2 shrink-0" onClick={openCreate} disabled={loading}>
            <Plus className="h-4 w-4" />
            Add status
          </Button>
        </div>

        {formError && !createOpen && !editRow && (
          <p className="text-sm text-destructive">{formError}</p>
        )}

        {loading ? (
          <p className="text-muted-foreground">Loading statuses…</p>
        ) : (
          <div className="rounded-md border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>Can sign in</TableHead>
                  <TableHead>Sort</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statuses.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-sm">{s.id}</TableCell>
                    <TableCell>{s.label}</TableCell>
                    <TableCell>{s.allowsLogin ? "Yes" : "No"}</TableCell>
                    <TableCell className="tabular-nums">{s.sortOrder}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(s)} title="Edit">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setFormError(null)
                            setDeleteId(s.id)
                          }}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add account status</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <div className="grid gap-2">
              <Label>ID</Label>
              <Input
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
                placeholder="e.g. waitlist"
                className="border-border bg-background font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">Lowercase letters, digits, hyphens, underscores.</p>
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={formLabel} onChange={(e) => setFormLabel(e.target.value)} className="border-border bg-background" />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="create-allows">Can sign in</Label>
              <Switch id="create-allows" checked={formAllowsLogin} onCheckedChange={setFormAllowsLogin} />
            </div>
            <div className="grid gap-2">
              <Label>Sort order</Label>
              <Input
                type="number"
                value={formSort}
                onChange={(e) => setFormSort(e.target.value)}
                className="border-border bg-background"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void saveCreate()} disabled={saving || !formId.trim() || !formLabel.trim()}>
              {saving ? "Saving…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRow} onOpenChange={(o) => !o && setEditRow(null)}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit status</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <p className="text-sm text-muted-foreground font-mono">ID: {editRow?.id}</p>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={formLabel} onChange={(e) => setFormLabel(e.target.value)} className="border-border bg-background" />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="edit-allows">Can sign in</Label>
              <Switch id="edit-allows" checked={formAllowsLogin} onCheckedChange={setFormAllowsLogin} />
            </div>
            <div className="grid gap-2">
              <Label>Sort order</Label>
              <Input
                type="number"
                value={formSort}
                onChange={(e) => setFormSort(e.target.value)}
                className="border-border bg-background"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRow(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void saveEdit()} disabled={saving || !formLabel.trim()}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete account status?</AlertDialogTitle>
            <AlertDialogDescription>
              You cannot delete a status that is still assigned to users or set as the default registration status.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {formError && <p className="text-sm text-destructive px-6">{formError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()} disabled={saving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {saving ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

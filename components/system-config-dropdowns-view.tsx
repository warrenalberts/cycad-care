"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
  DROPDOWN_DOMAIN_LABELS,
  DROPDOWN_DOMAIN_LIST,
  DROPDOWN_PREVIEW_KEY,
  DROPDOWN_PREVIEW_PATH,
  SYSTEM_CONFIG_DROPDOWN_DOMAIN_LIST,
  type SystemConfigDropdownDomainId,
} from "@/lib/dropdown-domain-meta"
import { Settings2, Plus, Pencil, Trash2, RefreshCw, CalendarRange } from "lucide-react"

type LookupRow = {
  rowId: string
  id: string
  label: string
  effectiveFrom: string
  effectiveTo: string | null
}

export function SystemConfigDropdownsView() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lookups, setLookups] = useState<Record<string, LookupRow[]>>({})
  const [activeDomain, setActiveDomain] = useState<SystemConfigDropdownDomainId>("plant_statuses")
  const [previewAsOf, setPreviewAsOf] = useState(() => new Date().toISOString().slice(0, 10))
  const [previewJson, setPreviewJson] = useState<string>("")

  const [createOpen, setCreateOpen] = useState(false)
  const [editRow, setEditRow] = useState<LookupRow | null>(null)
  const [deleteRow, setDeleteRow] = useState<LookupRow | null>(null)
  const [form, setForm] = useState({
    id: "",
    label: "",
    effectiveFrom: "",
    effectiveTo: "",
  })

  const load = useCallback(async () => {
    if (!user?.id) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/dropdown-config", { credentials: "same-origin" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load")
      setLookups(data.lookups ?? {})
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    void load()
  }, [load])

  const runPreview = useCallback(async () => {
    const asOf = previewAsOf.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
      setPreviewJson("Invalid date (use YYYY-MM-DD)")
      return
    }
    const parts: string[] = []
    for (const domain of DROPDOWN_DOMAIN_LIST) {
      const path = DROPDOWN_PREVIEW_PATH[domain]
      const key = DROPDOWN_PREVIEW_KEY[domain]
      const res = await fetch(`/api/${path}?asOf=${encodeURIComponent(asOf)}`, { credentials: "same-origin" })
      const data = await res.json().catch(() => ({}))
      const list = Array.isArray(data[key]) ? data[key] : []
      parts.push(`${DROPDOWN_DOMAIN_LABELS[domain]}: ${list.map((x: { id: string; label: string }) => `${x.id} (${x.label})`).join(", ") || "—"}`)
    }
    setPreviewJson(parts.join("\n"))
  }, [previewAsOf])

  useEffect(() => {
    void runPreview()
  }, [runPreview, lookups])

  const openCreate = () => {
    setForm({
      id: "",
      label: "",
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: "",
    })
    setCreateOpen(true)
  }

  const openEdit = (row: LookupRow) => {
    setEditRow(row)
    setForm({
      id: row.id,
      label: row.label,
      effectiveFrom: row.effectiveFrom,
      effectiveTo: row.effectiveTo ?? "",
    })
  }

  const handleCreate = async () => {
    if (!user?.id) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/dropdown-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          domain: activeDomain,
          id: form.id.trim(),
          label: form.label.trim(),
          effectiveFrom: form.effectiveFrom.trim(),
          effectiveTo: form.effectiveTo.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Create failed")
      setCreateOpen(false)
      await load()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed")
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async () => {
    if (!user?.id || !editRow) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/dropdown-config/${editRow.rowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          domain: activeDomain,
          label: form.label.trim(),
          effectiveFrom: form.effectiveFrom.trim(),
          effectiveTo: form.effectiveTo.trim() === "" ? null : form.effectiveTo.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Update failed")
      setEditRow(null)
      await load()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!user?.id || !deleteRow) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(
        `/api/admin/dropdown-config/${deleteRow.rowId}?domain=${encodeURIComponent(activeDomain)}`,
        { method: "DELETE", credentials: "same-origin" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Delete failed")
      setDeleteRow(null)
      await load()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="container max-w-6xl py-8 px-4">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground flex items-center gap-2">
            <Settings2 className="h-7 w-7" />
            System config — dropdowns
          </h1>
          <p className="text-muted-foreground text-sm mt-1 max-w-2xl">
            Manage reference values for user-facing dropdowns. Each row has an option id (stored on plants), a label, and
            effective dates. Users see an option when today is on or after <strong>effective from</strong> and before{" "}
            <strong>effective to</strong> (leave end empty for no expiry). Changes are written to the audit log.{" "}
            <strong className="text-foreground">Species</strong> (including labels, price per cm, and history) is edited
            under <strong className="text-foreground">Plant config</strong>, not here.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="mb-6 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarRange className="h-3 w-3" />
              Preview user dropdowns as of
            </Label>
            <Input
              type="date"
              className="w-44"
              value={previewAsOf}
              onChange={(e) => setPreviewAsOf(e.target.value)}
            />
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => void runPreview()}>
            Refresh preview
          </Button>
        </div>
        <pre className="mt-3 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-xs font-mono text-foreground">
          {previewJson || "Loading preview…"}
        </pre>
      </div>

      <Tabs value={activeDomain} onValueChange={(v) => setActiveDomain(v as SystemConfigDropdownDomainId)}>
        <TabsList className="flex flex-wrap h-auto gap-1">
          {SYSTEM_CONFIG_DROPDOWN_DOMAIN_LIST.map((d) => (
            <TabsTrigger key={d} value={d} className="text-xs sm:text-sm">
              {DROPDOWN_DOMAIN_LABELS[d]}
            </TabsTrigger>
          ))}
        </TabsList>

        {SYSTEM_CONFIG_DROPDOWN_DOMAIN_LIST.map((domain) => (
          <TabsContent key={domain} value={domain} className="mt-4">
            <div className="flex justify-end mb-3">
              <Button size="sm" onClick={openCreate} disabled={!user?.id || loading}>
                <Plus className="h-4 w-4 mr-1" />
                Add row
              </Button>
            </div>
            <div className="rounded-md border border-border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Option id</TableHead>
                    <TableHead>Label</TableHead>
                    <TableHead>Effective from</TableHead>
                    <TableHead>Effective to</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(lookups[domain] ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-muted-foreground text-center py-8">
                        {loading ? "Loading…" : "No rows yet."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    (lookups[domain] ?? []).map((r) => (
                      <TableRow key={r.rowId}>
                        <TableCell className="font-mono text-xs">{r.id}</TableCell>
                        <TableCell>{r.label}</TableCell>
                        <TableCell>{r.effectiveFrom}</TableCell>
                        <TableCell>{r.effectiveTo ?? "—"}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(r)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDeleteRow(r)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add {DROPDOWN_DOMAIN_LABELS[activeDomain]}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Option id</Label>
              <Input value={form.id} onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))} placeholder="e.g. thriving" />
            </div>
            <div>
              <Label>Label</Label>
              <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
            </div>
            <div>
              <Label>Effective from</Label>
              <Input type="date" value={form.effectiveFrom} onChange={(e) => setForm((f) => ({ ...f, effectiveFrom: e.target.value }))} />
            </div>
            <div>
              <Label>Effective to (optional)</Label>
              <Input type="date" value={form.effectiveTo} onChange={(e) => setForm((f) => ({ ...f, effectiveTo: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleCreate()} disabled={saving || !form.id.trim() || !form.label.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRow} onOpenChange={(o) => !o && setEditRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit row ({editRow?.id})</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Label</Label>
              <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
            </div>
            <div>
              <Label>Effective from</Label>
              <Input type="date" value={form.effectiveFrom} onChange={(e) => setForm((f) => ({ ...f, effectiveFrom: e.target.value }))} />
            </div>
            <div>
              <Label>Effective to (clear for no end)</Label>
              <Input type="date" value={form.effectiveTo} onChange={(e) => setForm((f) => ({ ...f, effectiveTo: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRow(null)}>
              Cancel
            </Button>
            <Button onClick={() => void handleUpdate()} disabled={saving}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteRow} onOpenChange={(o) => !o && setDeleteRow(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this version row?</AlertDialogTitle>
            <AlertDialogDescription>
              Removes this dated row only (option id: {deleteRow?.id}). Other versions of the same option id are unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDelete()} disabled={saving}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

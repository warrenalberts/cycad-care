"use client"

import React, { useState, useEffect, useRef, useCallback } from "react"
import { format } from "date-fns"
import { useAuth } from "@/lib/auth-context"
import { usePreferences } from "@/lib/preferences-context"
import { formatCurrency } from "@/lib/format-units"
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
import { Sprout, Plus, Pencil, Trash2, Tag, FolderTree, Sun, Leaf, History, Upload } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"

type SpeciesPriceSummaryRow = {
  speciesId: string
  label: string
  pricePerCm: string | null
  effectiveFrom: string | null
}

type SpeciesPriceHistoryRow = {
  id: string
  speciesId: string
  effectiveFrom: string
  pricePerCm: string
  note: string | null
  createdAt: string
  createdBy: string | null
}

type SpeciesAdminRow = {
  id: string
  label: string
  rowId: string
  effectiveFrom: string
  effectiveTo: string | null
}

function newSpeciesFormDefaults() {
  return {
    id: "",
    label: "",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: "",
  }
}

/** Normalize API rows (camelCase or snake_case) so every saved rate appears in the history table. */
function normalizeSpeciesPricingHistory(raw: unknown[]): SpeciesPriceHistoryRow[] {
  return raw
    .filter((r): r is Record<string, unknown> => r != null && typeof r === "object")
    .map((x) => {
      const id = String(x.id ?? "")
      const eff =
        typeof x.effectiveFrom === "string"
          ? x.effectiveFrom.slice(0, 10)
          : typeof x.effective_from === "string"
            ? x.effective_from.slice(0, 10)
            : ""
      const priceRaw = x.pricePerCm ?? x.price_per_cm
      const created =
        typeof x.createdAt === "string"
          ? x.createdAt
          : typeof x.created_at === "string"
            ? x.created_at
            : ""
      const noteRaw = x.note
      const by = x.createdBy ?? x.created_by
      return {
        id,
        speciesId: String(x.speciesId ?? x.species_id ?? ""),
        effectiveFrom: eff,
        pricePerCm: priceRaw != null ? String(priceRaw) : "",
        note: typeof noteRaw === "string" ? noteRaw : null,
        createdAt: created,
        createdBy: typeof by === "string" ? by : null,
      }
    })
    .filter((r) => r.id.length > 0)
}

function parseSpeciesPricingCsv(text: string): { speciesId: string; effectiveFrom: string; pricePerCm: number; note?: string }[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
  if (lines.length === 0) return []
  let start = 0
  const first = lines[0]!.toLowerCase()
  if (first.includes("species") && first.includes("price")) start = 1
  const rows: { speciesId: string; effectiveFrom: string; pricePerCm: number; note?: string }[] = []
  for (let i = start; i < lines.length; i++) {
    const parts = lines[i]!.split(",").map((p) => p.trim().replace(/^"|"$/g, ""))
    if (parts.length < 3) continue
    const [speciesId, effectiveFrom, priceStr, ...rest] = parts
    if (!speciesId || !effectiveFrom) continue
    const pricePerCm = parseFloat(priceStr ?? "")
    if (!Number.isFinite(pricePerCm)) continue
    const note = rest.join(",").trim() || undefined
    const day = effectiveFrom.slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue
    rows.push({ speciesId, effectiveFrom: day, pricePerCm, note })
  }
  return rows
}

export function PlantConfigView() {
  const { user } = useAuth()
  const { preferences, moneyFx } = usePreferences()
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState("statuses")
  const [statuses, setStatuses] = useState<{ id: string; label: string }[]>([])
  const [categories, setCategories] = useState<{ id: string; label: string }[]>([])
  const [sunlight, setSunlight] = useState<{ id: string; label: string }[]>([])
  const [offshootTypes, setOffshootTypes] = useState<{ id: string; label: string }[]>([])
  const [siteDataSaving, setSiteDataSaving] = useState(false)
  const [statusCreateOpen, setStatusCreateOpen] = useState(false)
  const [statusEditId, setStatusEditId] = useState<string | null>(null)
  const [statusDeleteId, setStatusDeleteId] = useState<string | null>(null)
  const [statusForm, setStatusForm] = useState({ id: "", label: "" })
  const [categoryCreateOpen, setCategoryCreateOpen] = useState(false)
  const [categoryEditId, setCategoryEditId] = useState<string | null>(null)
  const [categoryDeleteId, setCategoryDeleteId] = useState<string | null>(null)
  const [categoryForm, setCategoryForm] = useState({ id: "", label: "" })
  const [sunlightCreateOpen, setSunlightCreateOpen] = useState(false)
  const [sunlightEditId, setSunlightEditId] = useState<string | null>(null)
  const [sunlightDeleteId, setSunlightDeleteId] = useState<string | null>(null)
  const [sunlightForm, setSunlightForm] = useState({ id: "", label: "" })
  const [offshootCreateOpen, setOffshootCreateOpen] = useState(false)
  const [offshootEditId, setOffshootEditId] = useState<string | null>(null)
  const [offshootDeleteId, setOffshootDeleteId] = useState<string | null>(null)
  const [offshootForm, setOffshootForm] = useState({ id: "", label: "" })
  const [species, setSpecies] = useState<SpeciesAdminRow[]>([])
  const [speciesCreateOpen, setSpeciesCreateOpen] = useState(false)
  const [speciesEditId, setSpeciesEditId] = useState<string | null>(null)
  const [speciesDeleteId, setSpeciesDeleteId] = useState<string | null>(null)
  const [speciesForm, setSpeciesForm] = useState(() => newSpeciesFormDefaults())
  const [speciesPriceSummary, setSpeciesPriceSummary] = useState<SpeciesPriceSummaryRow[]>([])
  const [speciesPricingSpeciesId, setSpeciesPricingSpeciesId] = useState<string | null>(null)
  const [speciesPricingHistory, setSpeciesPricingHistory] = useState<SpeciesPriceHistoryRow[]>([])
  const [speciesPricingLoading, setSpeciesPricingLoading] = useState(false)
  const [speciesPriceForm, setSpeciesPriceForm] = useState({ effectiveFrom: "", price: "", note: "" })
  const [speciesPricingImportMsg, setSpeciesPricingImportMsg] = useState<string | null>(null)
  const speciesPricingCsvRef = useRef<HTMLInputElement>(null)

  const loadStatuses = async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/plant-statuses?userId=${user.id}`)
      const data = await res.json()
      if (res.ok && data.statuses) setStatuses(data.statuses)
    } catch (_) {}
  }
  const loadCategories = async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/plant-categories?userId=${user.id}`)
      const data = await res.json()
      if (res.ok && data.categories) setCategories(data.categories)
    } catch (_) {}
  }
  const loadSunlight = async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/plant-sunlight?userId=${user.id}`)
      const data = await res.json()
      if (res.ok && data.sunlight) setSunlight(data.sunlight)
    } catch (_) {}
  }
  const loadOffshootTypes = async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/plant-offshoot-types?userId=${user.id}`)
      const data = await res.json()
      if (res.ok && data.offshootTypes) setOffshootTypes(data.offshootTypes)
    } catch (_) {}
  }
  const loadSpecies = async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/plant-species?userId=${user.id}`)
      const data = await res.json()
      if (res.ok) {
        const raw = Array.isArray(data.species) ? data.species : []
        setSpecies(
          raw.map((x: Record<string, unknown>) => ({
            id: String(x.id ?? ""),
            label: String(x.label ?? ""),
            rowId: typeof x.rowId === "string" ? x.rowId : "",
            effectiveFrom:
              typeof x.effectiveFrom === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.effectiveFrom)
                ? x.effectiveFrom
                : new Date().toISOString().slice(0, 10),
            effectiveTo:
              x.effectiveTo == null || x.effectiveTo === ""
                ? null
                : typeof x.effectiveTo === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.effectiveTo)
                  ? x.effectiveTo
                  : null,
          }))
        )
      } else {
        setSpecies([])
        setError(data.error || "Failed to load species")
      }
    } catch (_) {
      setSpecies([])
      setError("Failed to load species")
    }
  }

  const loadSpeciesPricing = useCallback(async () => {
    if (!user?.id) return
    try {
      const res = await fetch(`/api/admin/plant-species/pricing`, { credentials: "same-origin" })
      const data = await res.json()
      if (res.ok && Array.isArray(data.summary)) {
        setSpeciesPriceSummary(data.summary as SpeciesPriceSummaryRow[])
      } else {
        setSpeciesPriceSummary([])
      }
    } catch (_) {
      setSpeciesPriceSummary([])
    }
  }, [user?.id])

  const openSpeciesPricingDialog = async (speciesId: string) => {
    if (!user?.id) return
    setSpeciesPricingSpeciesId(speciesId)
    setSpeciesPricingLoading(true)
    setSpeciesPriceForm({
      effectiveFrom: new Date().toISOString().slice(0, 10),
      price: "",
      note: "",
    })
    setSpeciesPricingImportMsg(null)
    try {
      const res = await fetch(
        `/api/admin/plant-species/pricing?speciesId=${encodeURIComponent(speciesId)}`,
        { credentials: "same-origin" }
      )
      const data = await res.json()
      if (res.ok && Array.isArray(data.history)) {
        setSpeciesPricingHistory(normalizeSpeciesPricingHistory(data.history))
      } else {
        setSpeciesPricingHistory([])
      }
    } catch (_) {
      setSpeciesPricingHistory([])
    } finally {
      setSpeciesPricingLoading(false)
    }
  }

  const refreshSpeciesPricingHistory = async (speciesId: string) => {
    setSpeciesPricingLoading(true)
    try {
      const res = await fetch(
        `/api/admin/plant-species/pricing?speciesId=${encodeURIComponent(speciesId)}`,
        { credentials: "same-origin" }
      )
      const data = await res.json()
      if (res.ok && Array.isArray(data.history)) {
        setSpeciesPricingHistory(normalizeSpeciesPricingHistory(data.history))
      }
    } finally {
      setSpeciesPricingLoading(false)
    }
  }

  const handleAddSpeciesPrice = async () => {
    if (!user?.id || !speciesPricingSpeciesId) return
    const price = parseFloat(speciesPriceForm.price.trim())
    if (!Number.isFinite(price) || price < 0) {
      setError("Enter a valid non-negative price per cm.")
      return
    }
    const day = speciesPriceForm.effectiveFrom.trim().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      setError("Effective date must be YYYY-MM-DD.")
      return
    }
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/plant-species/pricing", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          speciesId: speciesPricingSpeciesId,
          effectiveFrom: day,
          pricePerCm: price,
          note: speciesPriceForm.note.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save rate")
      setSpeciesPriceForm((f) => ({ ...f, price: "", note: "" }))
      await refreshSpeciesPricingHistory(speciesPricingSpeciesId)
      await loadSpeciesPricing()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save rate")
    } finally {
      setSiteDataSaving(false)
    }
  }

  const handleSpeciesPricingCsv = async (file: File | null) => {
    if (!file || !user?.id) return
    setSpeciesPricingImportMsg(null)
    setError(null)
    const text = await file.text()
    const rows = parseSpeciesPricingCsv(text)
    if (rows.length === 0) {
      setSpeciesPricingImportMsg("No valid rows. Use columns: species_id,effective_from,price_per_cm,note (optional). Dates YYYY-MM-DD.")
      return
    }
    setSiteDataSaving(true)
    try {
      const res = await fetch("/api/admin/plant-species/pricing", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Import failed")
      const imported = data.imported as { ok: boolean; error?: string; speciesId: string }[]
      const failed = imported.filter((r) => !r.ok)
      setSpeciesPricingImportMsg(
        failed.length
          ? `Imported ${imported.length - failed.length}/${imported.length}. Errors: ${failed.map((f) => `${f.speciesId}: ${f.error}`).join("; ")}`
          : `Imported ${imported.length} row(s).`
      )
      await loadSpeciesPricing()
      if (speciesPricingSpeciesId) await refreshSpeciesPricingHistory(speciesPricingSpeciesId)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed")
    } finally {
      setSiteDataSaving(false)
      if (speciesPricingCsvRef.current) speciesPricingCsvRef.current.value = ""
    }
  }

  useEffect(() => {
    if (!user?.id) return
    loadStatuses()
    loadCategories()
    loadSunlight()
    loadOffshootTypes()
    loadSpecies()
    loadSpeciesPricing()
  }, [user?.id, loadSpeciesPricing])

  const handleCreateStatus = async () => {
    if (!user?.id || !statusForm.id.trim() || !statusForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const id = statusForm.id.trim().toLowerCase().replace(/\s+/g, "-")
      const res = await fetch("/api/admin/plant-statuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, id, label: statusForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create status")
      setStatusCreateOpen(false)
      setStatusForm({ id: "", label: "" })
      loadStatuses()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create status")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleUpdateStatus = async () => {
    if (!user?.id || !statusEditId || !statusForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-statuses/${statusEditId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, label: statusForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to update status")
      setStatusEditId(null)
      loadStatuses()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleDeleteStatus = async () => {
    if (!user?.id || !statusDeleteId) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-statuses/${statusDeleteId}?userId=${user.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to delete status")
      setStatusDeleteId(null)
      loadStatuses()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete status")
    } finally {
      setSiteDataSaving(false)
    }
  }

  const handleCreateCategory = async () => {
    if (!user?.id || !categoryForm.id.trim() || !categoryForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/plant-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, id: categoryForm.id.trim(), label: categoryForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create category")
      setCategoryCreateOpen(false)
      setCategoryForm({ id: "", label: "" })
      loadCategories()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create category")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleUpdateCategory = async () => {
    if (!user?.id || !categoryEditId || !categoryForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-categories/${categoryEditId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, label: categoryForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to update category")
      setCategoryEditId(null)
      loadCategories()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update category")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleDeleteCategory = async () => {
    if (!user?.id || !categoryDeleteId) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-categories/${categoryDeleteId}?userId=${user.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to delete category")
      setCategoryDeleteId(null)
      loadCategories()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete category")
    } finally {
      setSiteDataSaving(false)
    }
  }

  const handleCreateSunlight = async () => {
    if (!user?.id || !sunlightForm.id.trim() || !sunlightForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/plant-sunlight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, id: sunlightForm.id.trim(), label: sunlightForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create sunlight option")
      setSunlightCreateOpen(false)
      setSunlightForm({ id: "", label: "" })
      loadSunlight()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create sunlight option")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleUpdateSunlight = async () => {
    if (!user?.id || sunlightEditId == null || !sunlightForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-sunlight/${encodeURIComponent(sunlightEditId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, label: sunlightForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to update sunlight option")
      setSunlightEditId(null)
      loadSunlight()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update sunlight option")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleDeleteSunlight = async () => {
    if (!user?.id || sunlightDeleteId == null) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-sunlight/${encodeURIComponent(sunlightDeleteId)}?userId=${user.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to delete sunlight option")
      setSunlightDeleteId(null)
      loadSunlight()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete sunlight option")
    } finally {
      setSiteDataSaving(false)
    }
  }

  const handleCreateOffshoot = async () => {
    if (!user?.id || !offshootForm.id.trim() || !offshootForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const id = offshootForm.id.trim().toLowerCase().replace(/\s+/g, "-")
      const res = await fetch("/api/admin/plant-offshoot-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, id, label: offshootForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create offshoot type")
      setOffshootCreateOpen(false)
      setOffshootForm({ id: "", label: "" })
      loadOffshootTypes()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create offshoot type")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleUpdateOffshoot = async () => {
    if (!user?.id || !offshootEditId || !offshootForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-offshoot-types/${encodeURIComponent(offshootEditId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, label: offshootForm.label.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to update offshoot type")
      setOffshootEditId(null)
      loadOffshootTypes()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update offshoot type")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleDeleteOffshoot = async () => {
    if (!user?.id || !offshootDeleteId) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-offshoot-types/${encodeURIComponent(offshootDeleteId)}?userId=${user.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to delete offshoot type")
      setOffshootDeleteId(null)
      loadOffshootTypes()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete offshoot type")
    } finally {
      setSiteDataSaving(false)
    }
  }

  const handleCreateSpecies = async () => {
    if (!user?.id || !speciesForm.id.trim() || !speciesForm.label.trim()) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const id = speciesForm.id.trim().toLowerCase().replace(/\s+/g, "-")
      const effFrom = speciesForm.effectiveFrom.trim().slice(0, 10)
      const effToTrim = speciesForm.effectiveTo.trim().slice(0, 10)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(effFrom)) {
        throw new Error("Choose a valid effective-from date.")
      }
      if (effToTrim && !/^\d{4}-\d{2}-\d{2}$/.test(effToTrim)) {
        throw new Error("Effective to must be a valid date or left empty.")
      }
      const res = await fetch("/api/admin/plant-species", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          id,
          label: speciesForm.label.trim(),
          effectiveFrom: effFrom,
          effectiveTo: effToTrim || null,
        }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create species")
      setSpeciesCreateOpen(false)
      setSpeciesForm(newSpeciesFormDefaults())
      await loadSpecies()
      await loadSpeciesPricing()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create species")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleUpdateSpecies = async () => {
    if (!user?.id || !speciesEditId || !speciesForm.label.trim()) return
    const effFrom = speciesForm.effectiveFrom.trim().slice(0, 10)
    const effToTrim = speciesForm.effectiveTo.trim().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effFrom)) {
      setError("Choose a valid effective-from date.")
      return
    }
    if (effToTrim && !/^\d{4}-\d{2}-\d{2}$/.test(effToTrim)) {
      setError("Effective to must be a valid date or left empty.")
      return
    }
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-species/${encodeURIComponent(speciesEditId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          label: speciesForm.label.trim(),
          effectiveFrom: effFrom,
          effectiveTo: effToTrim || null,
        }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to update species")
      setSpeciesEditId(null)
      await loadSpecies()
      await loadSpeciesPricing()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update species")
    } finally {
      setSiteDataSaving(false)
    }
  }
  const handleDeleteSpecies = async () => {
    if (!user?.id || !speciesDeleteId) return
    setSiteDataSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/plant-species/${encodeURIComponent(speciesDeleteId)}?userId=${user.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to delete species")
      setSpeciesDeleteId(null)
      await loadSpecies()
      await loadSpeciesPricing()
      window.dispatchEvent(new CustomEvent("site-data-updated"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete species")
    } finally {
      setSiteDataSaving(false)
    }
  }

  const tabItems = [
    { value: "statuses", label: "Statuses", icon: Tag },
    { value: "categories", label: "Categories", icon: FolderTree },
    { value: "sunlight", label: "Sunlight", icon: Sun },
    { value: "offshoots", label: "Offshoots", icon: Sprout },
    { value: "species", label: "Species", icon: Leaf },
  ]

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="min-h-full flex flex-col w-full">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 h-14">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">Plant config</h1>
              <p className="text-xs text-muted-foreground">Statuses, categories, sunlight, offshoot types & species used in plant forms</p>
            </div>
          </div>
        </div>
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <TabsList className="h-12 w-full justify-start rounded-none border-0 border-b-0 bg-transparent p-0 gap-0 overflow-x-auto">
            {tabItems.map(({ value, label, icon: Icon }) => (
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
        {error && (
          <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">{error}</p>
        )}

        <TabsContent value="statuses" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">Plant statuses (e.g. Healthy, Growing). ID is stored on plants; use lowercase and dashes.</p>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={() => { setStatusForm({ id: "", label: "" }); setStatusCreateOpen(true); setError(null); }}
            >
              <Plus className="h-4 w-4" /> Add status
            </Button>
          </div>
          <div className="rounded-md border border-border overflow-hidden bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statuses.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-sm">{s.id}</TableCell>
                    <TableCell>{s.label}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setStatusForm({ id: s.id, label: s.label }); setStatusEditId(s.id); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="outline" size="sm" onClick={() => setStatusDeleteId(s.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">Plant categories (e.g. Vegetable, Herb) used in filters and plant forms.</p>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={() => { setCategoryForm({ id: "", label: "" }); setCategoryCreateOpen(true); setError(null); }}
            >
              <Plus className="h-4 w-4" /> Add category
            </Button>
          </div>
          <div className="rounded-md border border-border overflow-hidden bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-sm">{c.id}</TableCell>
                    <TableCell>{c.label}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setCategoryForm({ id: c.id, label: c.label }); setCategoryEditId(c.id); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="outline" size="sm" onClick={() => setCategoryDeleteId(c.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="sunlight" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">Sunlight options (e.g. Full Sun, Partial Shade) for the plant form.</p>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={() => { setSunlightForm({ id: "", label: "" }); setSunlightCreateOpen(true); setError(null); }}
            >
              <Plus className="h-4 w-4" /> Add sunlight
            </Button>
          </div>
          <div className="rounded-md border border-border overflow-hidden bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sunlight.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-sm">{s.id}</TableCell>
                    <TableCell>{s.label}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setSunlightForm({ id: s.id, label: s.label }); setSunlightEditId(s.id); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="outline" size="sm" onClick={() => setSunlightDeleteId(s.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="offshoots" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">Offshoot / offspring types (e.g. Off-shoot, Sucker, Pup) for the plant offspring dropdown.</p>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={() => { setOffshootForm({ id: "", label: "" }); setOffshootCreateOpen(true); setError(null); }}
            >
              <Plus className="h-4 w-4" /> Add offshoot type
            </Button>
          </div>
          <div className="rounded-md border border-border overflow-hidden bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {offshootTypes.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-sm">{o.id}</TableCell>
                    <TableCell>{o.label}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setOffshootForm({ id: o.id, label: o.label }); setOffshootEditId(o.id); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="outline" size="sm" onClick={() => setOffshootDeleteId(o.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="species" className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground">
            Species options for Add / Edit Plant. Each row includes <span className="font-medium text-foreground">valid-from / valid-to</span>{" "}
            (end date is exclusive in dropdowns). Set a reference <span className="font-medium text-foreground">price per cm</span> of height
            for each species (in your display currency); add new dated rows when rates change — history is kept. Import CSV:{" "}
            <span className="font-mono text-xs">species_id,effective_from,price_per_cm,note</span>.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <input
              ref={speciesPricingCsvRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => void handleSpeciesPricingCsv(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              disabled={siteDataSaving}
              onClick={() => speciesPricingCsvRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Import CSV
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={() => {
                setSpeciesForm(newSpeciesFormDefaults())
                setSpeciesCreateOpen(true)
                setError(null)
              }}
            >
              <Plus className="h-4 w-4" /> Add species
            </Button>
          </div>
          <div className="rounded-md border border-border overflow-hidden bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="whitespace-nowrap text-xs">Valid from</TableHead>
                  <TableHead className="whitespace-nowrap text-xs">Valid to</TableHead>
                  <TableHead className="whitespace-nowrap">Rate / cm</TableHead>
                  <TableHead className="whitespace-nowrap">Since</TableHead>
                  <TableHead className="min-w-[140px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {species.map((s) => {
                  const row = speciesPriceSummary.find((p) => p.speciesId === s.id)
                  const rate =
                    row?.pricePerCm != null ? formatCurrency(Number(row.pricePerCm), preferences.currency, moneyFx) : "—"
                  const since =
                    row?.effectiveFrom && /^\d{4}-\d{2}-\d{2}$/.test(row.effectiveFrom)
                      ? format(new Date(row.effectiveFrom), "MMM d, yyyy")
                      : "—"
                  const validFrom =
                    s.effectiveFrom && /^\d{4}-\d{2}-\d{2}$/.test(s.effectiveFrom)
                      ? format(new Date(s.effectiveFrom), "MMM d, yyyy")
                      : "—"
                  const validTo =
                    s.effectiveTo && /^\d{4}-\d{2}-\d{2}$/.test(s.effectiveTo)
                      ? format(new Date(s.effectiveTo), "MMM d, yyyy")
                      : "—"
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-sm">{s.id}</TableCell>
                      <TableCell>{s.label}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{validFrom}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{validTo}</TableCell>
                      <TableCell className="text-sm">{rate}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{since}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            title="Price history"
                            onClick={() => void openSpeciesPricingDialog(s.id)}
                          >
                            <History className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSpeciesForm({
                                id: s.id,
                                label: s.label,
                                effectiveFrom: s.effectiveFrom,
                                effectiveTo: s.effectiveTo ?? "",
                              })
                              setSpeciesEditId(s.id)
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSpeciesDeleteId(s.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </div>

      {/* Status dialogs */}
      <Dialog open={statusCreateOpen} onOpenChange={setStatusCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add status</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>ID (e.g. needs-attention)</Label>
              <Input value={statusForm.id} onChange={(e) => setStatusForm((f) => ({ ...f, id: e.target.value }))} placeholder="lowercase-with-dashes" className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={statusForm.label} onChange={(e) => setStatusForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. Needs Attention" className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusCreateOpen(false)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleCreateStatus} disabled={siteDataSaving || !statusForm.id.trim() || !statusForm.label.trim()}>{siteDataSaving ? "Creating…" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!statusEditId} onOpenChange={(open) => !open && setStatusEditId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Edit status</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={statusForm.label} onChange={(e) => setStatusForm((f) => ({ ...f, label: e.target.value }))} className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusEditId(null)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleUpdateStatus} disabled={siteDataSaving || !statusForm.label.trim()}>{siteDataSaving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!statusDeleteId} onOpenChange={(open) => !open && setStatusDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete status?</AlertDialogTitle>
            <AlertDialogDescription>Plants using this status may show the raw ID. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={siteDataSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteStatus} disabled={siteDataSaving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{siteDataSaving ? "Deleting…" : "Delete"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Category dialogs */}
      <Dialog open={categoryCreateOpen} onOpenChange={setCategoryCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add category</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>ID (e.g. Vegetable)</Label>
              <Input value={categoryForm.id} onChange={(e) => setCategoryForm((f) => ({ ...f, id: e.target.value }))} placeholder="Category id" className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={categoryForm.label} onChange={(e) => setCategoryForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. Vegetable" className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCategoryCreateOpen(false)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleCreateCategory} disabled={siteDataSaving || !categoryForm.id.trim() || !categoryForm.label.trim()}>{siteDataSaving ? "Creating…" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!categoryEditId} onOpenChange={(open) => !open && setCategoryEditId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Edit category</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={categoryForm.label} onChange={(e) => setCategoryForm((f) => ({ ...f, label: e.target.value }))} className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCategoryEditId(null)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleUpdateCategory} disabled={siteDataSaving || !categoryForm.label.trim()}>{siteDataSaving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!categoryDeleteId} onOpenChange={(open) => !open && setCategoryDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category?</AlertDialogTitle>
            <AlertDialogDescription>Plants using this category may show the raw ID. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={siteDataSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCategory} disabled={siteDataSaving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{siteDataSaving ? "Deleting…" : "Delete"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sunlight dialogs */}
      <Dialog open={sunlightCreateOpen} onOpenChange={setSunlightCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add sunlight option</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>ID (e.g. Full Sun)</Label>
              <Input value={sunlightForm.id} onChange={(e) => setSunlightForm((f) => ({ ...f, id: e.target.value }))} placeholder="Full Sun" className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={sunlightForm.label} onChange={(e) => setSunlightForm((f) => ({ ...f, label: e.target.value }))} placeholder="Full Sun" className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSunlightCreateOpen(false)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleCreateSunlight} disabled={siteDataSaving || !sunlightForm.id.trim() || !sunlightForm.label.trim()}>{siteDataSaving ? "Creating…" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!sunlightEditId} onOpenChange={(open) => !open && setSunlightEditId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Edit sunlight option</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={sunlightForm.label} onChange={(e) => setSunlightForm((f) => ({ ...f, label: e.target.value }))} className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSunlightEditId(null)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleUpdateSunlight} disabled={siteDataSaving || !sunlightForm.label.trim()}>{siteDataSaving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!sunlightDeleteId} onOpenChange={(open) => !open && setSunlightDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete sunlight option?</AlertDialogTitle>
            <AlertDialogDescription>Plants using this value may show the raw ID.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={siteDataSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSunlight} disabled={siteDataSaving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{siteDataSaving ? "Deleting…" : "Delete"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Offshoot dialogs */}
      <Dialog open={offshootCreateOpen} onOpenChange={setOffshootCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add offshoot type</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>ID (e.g. offshoot)</Label>
              <Input value={offshootForm.id} onChange={(e) => setOffshootForm((f) => ({ ...f, id: e.target.value }))} placeholder="lowercase-with-dashes" className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={offshootForm.label} onChange={(e) => setOffshootForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. Off-shoot" className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOffshootCreateOpen(false)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleCreateOffshoot} disabled={siteDataSaving || !offshootForm.id.trim() || !offshootForm.label.trim()}>{siteDataSaving ? "Creating…" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!offshootEditId} onOpenChange={(open) => !open && setOffshootEditId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Edit offshoot type</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={offshootForm.label} onChange={(e) => setOffshootForm((f) => ({ ...f, label: e.target.value }))} className="border-border bg-background text-foreground" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOffshootEditId(null)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleUpdateOffshoot} disabled={siteDataSaving || !offshootForm.label.trim()}>{siteDataSaving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!offshootDeleteId} onOpenChange={(open) => !open && setOffshootDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete offshoot type?</AlertDialogTitle>
            <AlertDialogDescription>Offspring using this type may show the raw ID.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={siteDataSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteOffshoot} disabled={siteDataSaving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{siteDataSaving ? "Deleting…" : "Delete"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Species dialogs */}
      <Dialog open={speciesCreateOpen} onOpenChange={setSpeciesCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add species</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Option id is stored on plants. <strong className="text-foreground">Valid to</strong> is optional; when set, it is{" "}
            <strong className="text-foreground">exclusive</strong> (the label disappears from dropdowns on that date).
          </p>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>ID (e.g. solanum-lycopersicum)</Label>
              <Input value={speciesForm.id} onChange={(e) => setSpeciesForm((f) => ({ ...f, id: e.target.value }))} placeholder="lowercase-with-dashes" className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={speciesForm.label} onChange={(e) => setSpeciesForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. Solanum lycopersicum" className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Valid from</Label>
                <Input
                  type="date"
                  value={speciesForm.effectiveFrom}
                  onChange={(e) => setSpeciesForm((f) => ({ ...f, effectiveFrom: e.target.value }))}
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label>Valid to (optional)</Label>
                <Input
                  type="date"
                  value={speciesForm.effectiveTo}
                  onChange={(e) => setSpeciesForm((f) => ({ ...f, effectiveTo: e.target.value }))}
                  className="border-border bg-background text-foreground"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSpeciesCreateOpen(false)} disabled={siteDataSaving}>Cancel</Button>
            <Button
              onClick={handleCreateSpecies}
              disabled={siteDataSaving || !speciesForm.id.trim() || !speciesForm.label.trim()}
            >
              {siteDataSaving ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!speciesEditId} onOpenChange={(open) => !open && setSpeciesEditId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit species</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Updates the <strong className="text-foreground">currently active</strong> version row for this option id. Valid to is exclusive; leave empty for no end date.
          </p>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Option id</Label>
              <Input value={speciesForm.id} readOnly className="border-border bg-muted/40 font-mono text-sm text-foreground" />
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input value={speciesForm.label} onChange={(e) => setSpeciesForm((f) => ({ ...f, label: e.target.value }))} className="border-border bg-background text-foreground" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Valid from</Label>
                <Input
                  type="date"
                  value={speciesForm.effectiveFrom}
                  onChange={(e) => setSpeciesForm((f) => ({ ...f, effectiveFrom: e.target.value }))}
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-2">
                <Label>Valid to (optional)</Label>
                <Input
                  type="date"
                  value={speciesForm.effectiveTo}
                  onChange={(e) => setSpeciesForm((f) => ({ ...f, effectiveTo: e.target.value }))}
                  className="border-border bg-background text-foreground"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSpeciesEditId(null)} disabled={siteDataSaving}>Cancel</Button>
            <Button onClick={handleUpdateSpecies} disabled={siteDataSaving || !speciesForm.label.trim()}>{siteDataSaving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!speciesDeleteId} onOpenChange={(open) => !open && setSpeciesDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete species?</AlertDialogTitle>
            <AlertDialogDescription>Plants using this species may show the raw ID. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={siteDataSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSpecies} disabled={siteDataSaving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{siteDataSaving ? "Deleting…" : "Delete"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!speciesPricingSpeciesId}
        onOpenChange={(open) => {
          if (!open) {
            setSpeciesPricingSpeciesId(null)
            setSpeciesPricingHistory([])
            setSpeciesPricingImportMsg(null)
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Price per cm — {species.find((x) => x.id === speciesPricingSpeciesId)?.label ?? speciesPricingSpeciesId}
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Amounts are in {preferences.currency} per centimetre of plant height. Each save adds a history row. If several
            rows share the same effective date, the <strong className="text-foreground">newest recorded</strong> one is used
            as the current rate for that date.
          </p>
          {speciesPricingImportMsg ? (
            <p className="rounded-md border border-border bg-muted/40 px-2 py-1.5 text-xs text-foreground">
              {speciesPricingImportMsg}
            </p>
          ) : null}
          <div className="grid gap-3 rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs font-medium text-foreground">Add rate</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label className="text-xs">Effective from</Label>
                <Input
                  type="date"
                  value={speciesPriceForm.effectiveFrom}
                  onChange={(e) => setSpeciesPriceForm((f) => ({ ...f, effectiveFrom: e.target.value }))}
                  className="border-border bg-background text-foreground"
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Price / cm</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 2.50"
                  value={speciesPriceForm.price}
                  onChange={(e) => setSpeciesPriceForm((f) => ({ ...f, price: e.target.value }))}
                  className="border-border bg-background text-foreground"
                />
              </div>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Note (optional)</Label>
              <Textarea
                rows={2}
                value={speciesPriceForm.note}
                onChange={(e) => setSpeciesPriceForm((f) => ({ ...f, note: e.target.value }))}
                className="border-border bg-background text-foreground"
                placeholder="e.g. Spring 2026 supplier increase"
              />
            </div>
            <Button type="button" size="sm" className="w-fit" disabled={siteDataSaving} onClick={() => void handleAddSpeciesPrice()}>
              {siteDataSaving ? "Saving…" : "Save rate"}
            </Button>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-foreground">History</p>
              {!speciesPricingLoading && speciesPricingHistory.length > 0 ? (
                <p className="text-xs text-muted-foreground">{speciesPricingHistory.length} rate(s)</p>
              ) : null}
            </div>
            {speciesPricingLoading && speciesPricingHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground">Loading…</p>
            ) : speciesPricingHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground">No rates yet for this species.</p>
            ) : (
              <div className="max-h-[min(60vh,22rem)] overflow-auto rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Effective</TableHead>
                      <TableHead className="text-xs">Recorded</TableHead>
                      <TableHead className="text-xs">Rate / cm</TableHead>
                      <TableHead className="text-xs">Note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {speciesPricingHistory.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {h.effectiveFrom && /^\d{4}-\d{2}-\d{2}$/.test(h.effectiveFrom)
                            ? format(new Date(h.effectiveFrom), "MMM d, yyyy")
                            : h.effectiveFrom}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          {h.createdAt
                            ? (() => {
                                try {
                                  return format(new Date(h.createdAt), "MMM d, yyyy HH:mm")
                                } catch {
                                  return "—"
                                }
                              })()
                            : "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {formatCurrency(Number(h.pricePerCm), preferences.currency, moneyFx)}
                        </TableCell>
                        <TableCell className="max-w-[120px] truncate text-xs text-muted-foreground" title={h.note ?? ""}>
                          {h.note ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSpeciesPricingSpeciesId(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  )
}

"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Loader2, Plus, Pencil, Trash2, Droplets } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns"

interface SoilMixtureIngredient {
  name: string
  proportion?: string
}

interface SoilMixture {
  id: string
  userId: string
  name: string
  description: string
  ingredients: SoilMixtureIngredient[]
  createdAt: string
}

export default function SoilMixturesPage() {
  const { user } = useAuth()
  const [mixtures, setMixtures] = useState<SoilMixture[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formIngredients, setFormIngredients] = useState<SoilMixtureIngredient[]>([{ name: "", proportion: "" }])
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) return
    fetch("/api/soil-mixtures", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data) => setMixtures(data.mixtures ?? []))
      .catch(() => setMixtures([]))
      .finally(() => setLoading(false))
  }, [user?.id])

  const openCreate = () => {
    setEditingId(null)
    setFormName("")
    setFormDescription("")
    setFormIngredients([{ name: "", proportion: "" }])
    setDialogOpen(true)
  }

  const openEdit = (m: SoilMixture) => {
    setEditingId(m.id)
    setFormName(m.name)
    setFormDescription(m.description ?? "")
    setFormIngredients(
      m.ingredients?.length
        ? m.ingredients.map((i) => ({ name: i.name ?? "", proportion: i.proportion ?? "" }))
        : [{ name: "", proportion: "" }]
    )
    setDialogOpen(true)
  }

  const addIngredientRow = () => {
    setFormIngredients((prev) => [...prev, { name: "", proportion: "" }])
  }

  const updateIngredient = (index: number, field: "name" | "proportion", value: string) => {
    setFormIngredients((prev) => {
      const next = [...prev]
      next[index] = { ...next[index]!, [field]: value }
      return next
    })
  }

  const removeIngredient = (index: number) => {
    setFormIngredients((prev) => prev.filter((_, i) => i !== index))
  }

  const saveMixture = async () => {
    const name = formName.trim()
    if (!name) return
    const ingredients = formIngredients
      .filter((i) => i.name?.trim())
      .map((i) => ({ name: i.name!.trim(), proportion: i.proportion?.trim() || undefined }))
    setSaving(true)
    try {
      if (editingId) {
        const res = await fetch(`/api/soil-mixtures/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            name,
            description: formDescription.trim(),
            ingredients,
          }),
        })
        if (!res.ok) throw new Error("Update failed")
        const data = await res.json()
        setMixtures((prev) => prev.map((m) => (m.id === editingId ? data.mixture : m)))
      } else {
        const res = await fetch("/api/soil-mixtures", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            name,
            description: formDescription.trim(),
            ingredients,
          }),
        })
        if (!res.ok) throw new Error("Create failed")
        const data = await res.json()
        setMixtures((prev) => [data.mixture, ...prev])
      }
      setDialogOpen(false)
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  const deleteMixture = async (id: string) => {
    if (!confirm("Delete this soil mix?")) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/soil-mixtures/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
      })
      if (!res.ok) throw new Error("Delete failed")
      setMixtures((prev) => prev.filter((m) => m.id !== id))
    } catch (e) {
      console.error(e)
    } finally {
      setDeletingId(null)
    }
  }

  const formatIngredients = (ingredients: SoilMixtureIngredient[]) => {
    if (!ingredients?.length) return "—"
    return ingredients
      .filter((i) => i.name?.trim())
      .map((i) => (i.proportion?.trim() ? `${i.name} (${i.proportion})` : i.name))
      .join(", ")
  }

  if (loading) {
    return (
      <div className="flex-1 overflow-auto flex items-center justify-center p-6">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <>
    <div className="flex-1 overflow-auto">
      <div className="p-6 space-y-10 w-full">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Soil mixtures</h1>
            <p className="mt-1 text-muted-foreground">
              Define and manage your soil mixes (e.g. potting mix, seed starting).
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            Add mix
          </Button>
        </div>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Mix list (
              <span className="tabular-nums font-normal text-muted-foreground">
                {mixtures.length} mix{mixtures.length !== 1 ? "es" : ""}
              </span>
              )
            </CardTitle>
          </CardHeader>
          <CardContent>
            {mixtures.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center">
                No soil mixes yet. Add one to define your own mixtures.
              </p>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden">
                <Table className="text-sm">
                  <TableHeader>
                    <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
                      <TableHead className="p-3 font-medium text-foreground">Name</TableHead>
                      <TableHead className="p-3 font-medium text-foreground">Description</TableHead>
                      <TableHead className="p-3 font-medium text-foreground">Ingredients</TableHead>
                      <TableHead className="p-3 font-medium text-foreground whitespace-nowrap">Created</TableHead>
                      <TableHead className="w-24 p-3 font-medium text-foreground">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mixtures.map((m) => (
                      <TableRow key={m.id} className="hover:bg-muted/30">
                        <TableCell className="p-3 font-medium">{m.name}</TableCell>
                        <TableCell className="p-3 text-muted-foreground" title={m.description || undefined}>
                          {m.description || "—"}
                        </TableCell>
                        <TableCell className="p-3 text-muted-foreground" title={formatIngredients(m.ingredients)}>
                          {formatIngredients(m.ingredients)}
                        </TableCell>
                        <TableCell className="p-3 text-muted-foreground whitespace-nowrap">
                          {m.createdAt ? format(new Date(m.createdAt), "MMM d, yyyy") : "—"}
                        </TableCell>
                        <TableCell className="p-3">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(m)}
                          aria-label="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteMixture(m.id)}
                          disabled={deletingId === m.id}
                          aria-label="Delete"
                        >
                          {deletingId === m.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>

    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit soil mix" : "Add soil mix"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="mix-name">Name</Label>
              <Input
                id="mix-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Potting mix"
                className="border-border bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mix-desc">Description (optional)</Label>
              <textarea
                id="mix-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                placeholder="When to use this mix…"
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Ingredients</Label>
                <Button type="button" variant="outline" size="sm" onClick={addIngredientRow}>
                  Add row
                </Button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {formIngredients.map((ing, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <Input
                      value={ing.name}
                      onChange={(e) => updateIngredient(idx, "name", e.target.value)}
                      placeholder="Component"
                      className="flex-1 h-8 text-sm border-border bg-background"
                    />
                    <Input
                      value={ing.proportion ?? ""}
                      onChange={(e) => updateIngredient(idx, "proportion", e.target.value)}
                      placeholder="% or ratio"
                      className="w-24 h-8 text-sm border-border bg-background"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => removeIngredient(idx)}
                      disabled={formIngredients.length <= 1}
                      aria-label="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveMixture} disabled={saving || !formName.trim()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingId ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

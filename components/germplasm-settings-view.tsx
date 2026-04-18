"use client"

import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { GitBranch } from "lucide-react"

export function GermplasmSettingsView() {
  const { user } = useAuth()
  const [plantPrefix, setPlantPrefix] = useState("GT")
  const [lineageUi, setLineageUi] = useState(true)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user?.id) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/system-config?userId=${user.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load")
      const g = data.config?.germplasmSettings
      if (g) {
        setPlantPrefix(g.plantAccessionPrefix ?? "GT")
        setLineageUi(g.lineageUiEnabled !== false)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load germplasm settings")
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (user?.id) void load()
  }, [user?.id, load])

  const handleSave = async () => {
    if (!user?.id) return
    setSaving(true)
    setSaved(false)
    setError(null)
    try {
      const res = await fetch("/api/admin/system-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          germplasmSettings: {
            plantAccessionPrefix: plantPrefix.trim() || "GT",
            lineageUiEnabled: lineageUi,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save")
      if (data.config?.germplasmSettings) {
        setPlantPrefix(data.config.germplasmSettings.plantAccessionPrefix ?? "GT")
        setLineageUi(data.config.germplasmSettings.lineageUiEnabled !== false)
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save germplasm settings")
    } finally {
      setSaving(false)
    }
  }

  if (user && user.role !== "admin") {
    return (
      <div className="min-h-full w-full bg-background px-4 py-6 sm:px-6 lg:px-8">
        <p className="text-sm text-muted-foreground">Germplasm settings are only available to administrators.</p>
      </div>
    )
  }

  return (
    <div className="min-h-full w-full bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <GitBranch className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">Germplasm & lineage</h1>
          <p className="text-xs text-muted-foreground">
            Plant accession prefix and lineage panel on plant detail (admin)
          </p>
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
          {error}
        </p>
      )}

      {/* Match Admin branding / system-config panels: rounded-lg bg-card, no shadow */}
      <div className="rounded-lg border border-border bg-card p-6 space-y-6 max-w-2xl text-card-foreground">
        <div>
          <h2 className="font-semibold text-foreground">Settings</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Stored in <code className="text-xs bg-muted px-1 rounded text-foreground">system_config.germplasm_settings</code>
            . Changes are audited.
          </p>
        </div>
        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="germplasm-prefix" className="text-foreground">
                Plant accession prefix
              </Label>
              <Input
                id="germplasm-prefix"
                value={plantPrefix}
                onChange={(e) => setPlantPrefix(e.target.value.toUpperCase())}
                placeholder="GT"
                maxLength={12}
                className="border-border bg-background text-foreground font-mono uppercase max-w-xs"
              />
              <p className="text-xs text-muted-foreground">
                Auto-generated plant stock numbers use this prefix (e.g. <span className="font-mono">GT-0001</span>).
                Letters and digits only, 1–12 characters. Existing accessions are not renamed.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox
                id="germplasm-lineage-ui"
                checked={lineageUi}
                onCheckedChange={(c) => setLineageUi(c === true)}
              />
              <Label htmlFor="germplasm-lineage-ui" className="text-foreground font-normal cursor-pointer leading-snug">
                Show &quot;Lineage & custody&quot; on plant detail (QR and accession in Basic info stay visible)
              </Label>
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                className="bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save germplasm settings"}
              </Button>
              {/* Theme uses :root dark palette without .dark class — use primary, not green-600 */}
              {saved && <span className="text-sm font-medium text-primary">Saved.</span>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

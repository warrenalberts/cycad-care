"use client"

import { useState } from "react"
import { useGarden } from "@/lib/garden-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ChevronDown, LayoutGrid, Plus, Loader2 } from "lucide-react"

export function GardenSwitcher() {
  const { gardens, selectedGardenId, setSelectedGardenId, createGarden, isLoading } = useGarden()
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState("")
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCreate = async () => {
    const name = newName.trim()
    if (!name) {
      setError("Enter a garden name")
      return
    }
    setError(null)
    setCreating(true)
    try {
      const created = await createGarden(name)
      if (created) {
        setNewName("")
        setCreateOpen(false)
      } else {
        setError("Failed to create garden")
      }
    } finally {
      setCreating(false)
    }
  }

  const currentLabel =
    selectedGardenId === "all"
      ? "All gardens"
      : gardens.find((g) => g.id === selectedGardenId)?.name ?? "Select garden"

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm">Gardens...</span>
      </div>
    )
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-2 border-border bg-card text-foreground hover:bg-muted min-w-[140px] justify-between"
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            <span className="truncate">{currentLabel}</span>
            <ChevronDown className="h-4 w-4 shrink-0" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56 border-border bg-card text-foreground">
          <DropdownMenuItem
            className="cursor-pointer focus:bg-muted focus:text-foreground"
            onClick={() => setSelectedGardenId("all")}
          >
            All gardens
          </DropdownMenuItem>
          {gardens.length > 0 && <DropdownMenuSeparator />}
          {gardens.map((g) => (
            <DropdownMenuItem
              key={g.id}
              className="cursor-pointer focus:bg-muted focus:text-foreground"
              onClick={() => setSelectedGardenId(g.id)}
            >
              {g.name}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer focus:bg-muted focus:text-foreground"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create garden
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create garden</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="garden-name" className="text-foreground">
                Garden name
              </Label>
              <Input
                id="garden-name"
                className="border-border bg-background text-foreground"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Back yard"
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={creating || !newName.trim()}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

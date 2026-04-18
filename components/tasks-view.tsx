"use client"

import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/lib/auth-context"
import { useGarden } from "@/lib/garden-context"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  ClipboardList,
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Calendar as CalendarIcon,
  RefreshCw,
} from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { format } from "date-fns"

export type TaskType = "independent" | "garden" | "plant"

export interface Task {
  id: string
  userId: string
  type: TaskType
  gardenId?: string
  plantId?: string
  title: string
  dueDate?: string
  recurrence?: "none" | "daily" | "weekly" | "monthly"
  completed: boolean
  completedAt?: string
  createdAt: string
}

const RECURRENCE_OPTIONS: { value: Task["recurrence"]; label: string }[] = [
  { value: "none", label: "Once" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
]

export function TasksView() {
  const { user } = useAuth()
  const { gardens } = useGarden()
  const [tasks, setTasks] = useState<Task[]>([])
  const [plants, setPlants] = useState<{ id: string; name: string; gardenId?: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "independent" | "garden" | "plant">("all")
  const [filterGardenId, setFilterGardenId] = useState<string>("")
  const [createOpen, setCreateOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(async () => {
    if (!user) return
    try {
      const res = await fetch(`/api/tasks?userId=${user.id}`)
      const data = await res.json()
      setTasks(data.tasks ?? [])
    } catch (e) {
      console.error(e)
      setTasks([])
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    fetchTasks()
  }, [user, fetchTasks])

  useEffect(() => {
    if (!user) return
    fetch(`/api/plants?userId=${user.id}`)
      .then((r) => r.json())
      .then((d) => setPlants((d.plants ?? []).map((p: { id: string; name: string; gardenId?: string }) => ({ id: p.id, name: p.name, gardenId: p.gardenId }))))
      .catch(() => setPlants([]))
  }, [user])

  const filteredTasks = tasks.filter((t) => {
    if (filter === "all") return true
    if (filter === "independent") return t.type === "independent"
    if (filter === "garden") {
      if (filterGardenId) return t.type === "garden" && t.gardenId === filterGardenId
      return t.type === "garden"
    }
    if (filter === "plant") {
      if (filterGardenId) return t.type === "plant" && t.gardenId === filterGardenId
      return t.type === "plant"
    }
    return true
  })

  const getGardenName = (id: string) => gardens.find((g) => g.id === id)?.name ?? id
  const getPlantName = (id: string) => plants.find((p) => p.id === id)?.name ?? id

  const handleToggleComplete = async (task: Task) => {
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !task.completed }),
      })
      if (res.ok) {
        const data = await res.json()
        setTasks((prev) => prev.map((t) => (t.id === task.id ? data.task : t)))
      }
    } catch (e) {
      console.error(e)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" })
      if (res.ok) setTasks((prev) => prev.filter((t) => t.id !== id))
    } catch (e) {
      console.error(e)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground">Tasks & Reminders</h1>
            <p className="mt-1 text-muted-foreground">
              Manage reminders and scheduled items: general to-dos (e.g. check compost in store), per garden, or per plant.
            </p>
          </div>
          <Button type="button" variant="secondary" className="gap-2" onClick={() => { setEditingTask(null); setCreateOpen(true); setError(null); }}>
            <Plus className="h-4 w-4" />
            Add task
          </Button>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Show:</span>
          {(["all", "independent", "garden", "plant"] as const).map((f) => (
            <Button
              key={f}
              variant={filter === f ? "secondary" : "outline"}
              size="sm"
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "All" : f === "independent" ? "General" : f === "garden" ? "Garden" : "Plant"}
            </Button>
          ))}
          {(filter === "garden" || filter === "plant") && (
            <Select
              value={filterGardenId || "__any__"}
              onValueChange={(v) => setFilterGardenId(v === "__any__" ? "" : v)}
            >
              <SelectTrigger className="w-[180px] border-border">
                <SelectValue placeholder="Any garden" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__any__">Any garden</SelectItem>
                {gardens.map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <Card className="border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-medium text-foreground flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              Tasks ({filteredTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {filteredTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No tasks match. Add a task or change the filter.
              </p>
            ) : (
              filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/30"
                >
                  <Checkbox
                    checked={task.completed}
                    onCheckedChange={() => handleToggleComplete(task)}
                    className="border-border data-[state=checked]:bg-primary"
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium text-foreground ${task.completed ? "line-through text-muted-foreground" : ""}`}>
                      {task.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs border-border">
                        {task.type === "independent" ? "General" : task.type === "garden" ? "Garden" : "Plant"}
                      </Badge>
                      {task.gardenId && (
                        <span className="text-xs text-muted-foreground">
                          {getGardenName(task.gardenId)}
                          {task.plantId ? ` · ${getPlantName(task.plantId)}` : ""}
                        </span>
                      )}
                      {task.dueDate && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <CalendarIcon className="h-3 w-3" />
                          {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      )}
                      {task.recurrence && task.recurrence !== "none" && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <RefreshCw className="h-3 w-3" />
                          {task.recurrence}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingTask(task); setCreateOpen(false); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDelete(task.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <TaskFormDialog
        open={createOpen || !!editingTask}
        onOpenChange={(open) => {
          if (!open) { setCreateOpen(false); setEditingTask(null); setError(null); }
        }}
        task={editingTask}
        userId={user?.id ?? ""}
        gardens={gardens}
        plants={plants}
        onSaved={(task) => {
          if (editingTask) {
            setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)))
          } else {
            setTasks((prev) => [task, ...prev])
          }
          setCreateOpen(false)
          setEditingTask(null)
        }}
        saving={saving}
        setSaving={setSaving}
        error={error}
        setError={setError}
      />
    </div>
  )
}

interface TaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: Task | null
  userId: string
  gardens: { id: string; name: string }[]
  plants: { id: string; name: string; gardenId?: string }[]
  onSaved: (task: Task) => void
  saving: boolean
  setSaving: (v: boolean) => void
  error: string | null
  setError: (v: string | null) => void
}

function TaskFormDialog({
  open,
  onOpenChange,
  task,
  userId,
  gardens,
  plants,
  onSaved,
  saving,
  setSaving,
  error,
  setError,
}: TaskFormDialogProps) {
  const [type, setType] = useState<TaskType>(task?.type ?? "independent")
  const [gardenId, setGardenId] = useState(task?.gardenId ?? "")
  const [plantId, setPlantId] = useState(task?.plantId ?? "")
  const [title, setTitle] = useState(task?.title ?? "")
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "")
  const [recurrence, setRecurrence] = useState<Task["recurrence"]>(task?.recurrence ?? "none")
  const [datePickerOpen, setDatePickerOpen] = useState(false)

  const isEdit = !!task

  useEffect(() => {
    if (open) {
      setType(task?.type ?? "independent")
      setGardenId(task?.gardenId ?? "")
      setPlantId(task?.plantId ?? "")
      setTitle(task?.title ?? "")
      setDueDate(task?.dueDate ?? "")
      setRecurrence(task?.recurrence ?? "none")
      setDatePickerOpen(false)
    }
  }, [open, task])

  const resetForm = () => {
    setType(task?.type ?? "independent")
    setGardenId(task?.gardenId ?? "")
    setPlantId(task?.plantId ?? "")
    setTitle(task?.title ?? "")
    setDueDate(task?.dueDate ?? "")
    setRecurrence(task?.recurrence ?? "none")
  }

  const plantsInGarden = gardenId ? plants.filter((p) => (p.gardenId ?? "1") === gardenId) : []

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError("Title is required")
      return
    }
    if (type === "garden" && !gardenId) {
      setError("Select a garden")
      return
    }
    if (type === "plant" && (!gardenId || !plantId)) {
      setError("Select a garden and plant")
      return
    }

    setSaving(true)
    try {
      if (isEdit && task) {
        const payload: Record<string, unknown> = {
          title: title.trim(),
          dueDate: dueDate.trim() || undefined,
          recurrence,
          type,
          gardenId: type !== "independent" ? gardenId : null,
          plantId: type === "plant" ? plantId : null,
        }
        const res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error("Update failed")
        const data = await res.json()
        onSaved(data.task)
      } else {
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            type,
            title: title.trim(),
            dueDate: dueDate.trim() || undefined,
            recurrence,
            ...(type !== "independent" && { gardenId }),
            ...(type === "plant" && { plantId }),
          }),
        })
        if (!res.ok) throw new Error("Create failed")
        const data = await res.json()
        onSaved(data.task)
      }
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) resetForm(); onOpenChange(o); }}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit task" : "Add task"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label className="text-foreground">Type</Label>
            <Select value={type} onValueChange={(v: TaskType) => { setType(v); setGardenId(""); setPlantId(""); }}>
              <SelectTrigger className="border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="independent">General</SelectItem>
                <SelectItem value="garden">Garden</SelectItem>
                <SelectItem value="plant">Plant</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {type === "garden" && (
            <div className="grid gap-2">
              <Label className="text-foreground">Garden</Label>
              <Select value={gardenId} onValueChange={setGardenId} required>
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Select garden" />
                </SelectTrigger>
                <SelectContent>
                  {gardens.map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {type === "plant" && (
            <>
              <div className="grid gap-2">
                <Label className="text-foreground">Garden</Label>
                <Select value={gardenId} onValueChange={(v) => { setGardenId(v); setPlantId(""); }} required>
                  <SelectTrigger className="border-border">
                    <SelectValue placeholder="Select garden" />
                  </SelectTrigger>
                  <SelectContent>
                    {gardens.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label className="text-foreground">Plant</Label>
                <Select value={plantId} onValueChange={setPlantId} required disabled={!gardenId}>
                  <SelectTrigger className="border-border">
                    <SelectValue placeholder="Select plant" />
                  </SelectTrigger>
                  <SelectContent>
                    {plantsInGarden.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
          <div className="grid gap-2">
            <Label className="text-foreground">Title</Label>
            <Input
              className="border-border bg-background text-foreground"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-foreground">Due date (optional)</Label>
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                  {dueDate ? format(new Date(dueDate), "MMM d, yyyy") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                <Calendar
                  mode="single"
                  selected={dueDate ? new Date(dueDate) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      setDueDate(format(date, "yyyy-MM-dd"))
                      setDatePickerOpen(false)
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="grid gap-2">
            <Label className="text-foreground">Recurrence</Label>
            <Select value={recurrence ?? "none"} onValueChange={(v: Task["recurrence"]) => setRecurrence(v)}>
              <SelectTrigger className="border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECURRENCE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : isEdit ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

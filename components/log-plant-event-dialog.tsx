"use client"

import React, { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { Plant } from "@/components/plant-card"
import { Calendar as CalendarIcon, Loader2 } from "lucide-react"
import { format } from "date-fns"

type EventType = { id: string; label: string; fields: string[] }

interface LogPlantEventDialogProps {
  plant: Plant | null
  open: boolean
  onClose: () => void
  onLogged: (updatedPlant: Plant) => void
}

export function LogPlantEventDialog({ plant, open, onClose, onLogged }: LogPlantEventDialogProps) {
  const [eventTypes, setEventTypes] = useState<EventType[]>([])
  const [selectedTypeId, setSelectedTypeId] = useState<string>("")
  const [date, setDate] = useState("")
  const [eventDatePickerOpen, setEventDatePickerOpen] = useState(false)
  const [number, setNumber] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      fetch("/api/plant-event-types")
        .then((res) => res.json())
        .then((data) => setEventTypes(data.eventTypes || []))
        .catch(() => setEventTypes([]))
      setSelectedTypeId("")
      setDate(new Date().toISOString().split("T")[0])
      setNumber("")
      setError(null)
    }
  }, [open])

  const selectedType = eventTypes.find((e) => e.id === selectedTypeId)
  const needsNumber = selectedType?.fields.includes("number") ?? false

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!plant || !selectedTypeId || !date) return
    if (needsNumber && (number === "" || isNaN(Number(number)))) {
      setError("Please enter a number.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/plants/log-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          plantId: plant.id,
          userId: plant.userId,
          eventTypeId: selectedTypeId,
          date,
          number: needsNumber ? Number(number) : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Failed to log event")
        return
      }
      onLogged(data.plant)
      onClose()
    } catch {
      setError("Failed to log event")
    } finally {
      setLoading(false)
    }
  }

  if (!plant) return null

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">Log plant event</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {plant.name}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
          <div className="space-y-2">
            <Label htmlFor="event-type" className="text-foreground">Event type</Label>
            <Select value={selectedTypeId} onValueChange={setSelectedTypeId} required>
              <SelectTrigger id="event-type" className="border-border bg-background text-foreground">
                <SelectValue placeholder="Select event…" />
              </SelectTrigger>
              <SelectContent className="border-border bg-card text-foreground">
                {eventTypes.map((et) => (
                  <SelectItem key={et.id} value={et.id}>
                    {et.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-foreground">Date</Label>
            <Popover open={eventDatePickerOpen} onOpenChange={setEventDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start text-left font-normal border-border bg-background text-foreground"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                  {date ? format(new Date(date), "MMM d, yyyy") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 border-border bg-card" align="start">
                <Calendar
                  mode="single"
                  selected={date ? new Date(date) : undefined}
                  onSelect={(d) => {
                    if (d) {
                      setDate(format(d, "yyyy-MM-dd"))
                      setEventDatePickerOpen(false)
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          {needsNumber && (
            <div className="space-y-2">
              <Label htmlFor="event-number" className="text-foreground">Number</Label>
              <Input
                id="event-number"
                type="number"
                min={0}
                step={1}
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                required
                className="border-border bg-background text-foreground"
                placeholder="e.g. 3"
              />
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Log event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

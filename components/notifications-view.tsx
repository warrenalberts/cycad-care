"use client"

import { useState, useEffect, useCallback } from "react"
import { Bell, Trash2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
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
} from "@/components/ui/dialog"
import { format } from "date-fns"

const LAST_DAYS = 7

interface NotificationItem {
  type: "broadcast" | "reminder"
  id: string
  title: string
  body?: string | null
  createdAt: string
  readAt?: string | null
  taskId?: string
  dueDate?: string
}

export function NotificationsView() {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState<NotificationItem | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(
        `/api/notifications?lastDays=${LAST_DAYS}`,
        { credentials: "same-origin" }
      )
      const data = await res.json()
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleDelete = async (id: string) => {
    if (id.startsWith("reminder-")) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
      })
      if (res.ok) {
        setItems((prev) => prev.filter((n) => n.id !== id))
        if (detail?.id === id) setDetail(null)
      }
    } catch {
      // ignore
    } finally {
      setDeletingId(null)
    }
  }

  const handleMarkRead = async (item: NotificationItem) => {
    if (item.type !== "broadcast" || item.readAt) return
    try {
      await fetch(`/api/notifications/${item.id}`, {
        method: "PATCH",
        credentials: "same-origin",
      })
      setItems((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n
        )
      )
      if (detail?.id === item.id) setDetail((d) => (d ? { ...d, readAt: new Date().toISOString() } : null))
    } catch {
      // ignore
    }
  }

  return (
    <div className="w-full p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl text-foreground lg:text-4xl">
            Notifications
          </h1>
          <p className="mt-1 text-muted-foreground">
            Notifications from the last {LAST_DAYS} days. You can open a broadcast to read it or delete it.
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-md border border-border overflow-hidden bg-card shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading…
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No notifications in the last {LAST_DAYS} days.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="text-muted-foreground">
                    {item.type === "broadcast" ? "Broadcast" : "Reminder"}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      className="font-medium text-left hover:underline text-foreground"
                      onClick={() => setDetail(item)}
                    >
                      {item.title}
                    </button>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {format(new Date(item.createdAt), "MMM d, yyyy HH:mm")}
                  </TableCell>
                  <TableCell className="text-sm">
                    {item.type === "reminder" ? (
                      "—"
                    ) : item.readAt ? (
                      <span className="text-muted-foreground">Read</span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">Unread</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.type === "broadcast" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(item.id)}
                        disabled={!!deletingId}
                      >
                        {deletingId === item.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="border-border bg-card text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              {detail?.title ?? "Notification"}
            </DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground whitespace-pre-wrap">
            {detail?.type === "reminder"
              ? `Reminder: ${detail.title} (due ${detail.dueDate ?? ""})`
              : (detail?.body || "No message.")}
          </div>
          {detail?.type === "broadcast" && (
            <div className="flex justify-end gap-2 pt-2 flex-wrap">
              {!detail.readAt && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => detail && handleMarkRead(detail)}
                >
                  Mark as read
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => detail && handleDelete(detail.id)}
                disabled={!!deletingId}
              >
                Delete
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

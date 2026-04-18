"use client"

import React, { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Bell, Send, ChevronsUpDown } from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"

interface UserOption {
  id: string
  email: string
  name: string
}

interface NotificationRecord {
  id: string
  userId: string
  title: string
  body: string | null
  createdAt: string
  readAt: string | null
  createdBy: string | null
}

export function AdminNotificationsView() {
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [userIds, setUserIds] = useState<string[]>([])
  const [usersOpen, setUsersOpen] = useState(false)
  const [users, setUsers] = useState<UserOption[]>([])
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/users", { credentials: "same-origin" })
      const data = await res.json()
      if (res.ok && Array.isArray(data.users)) {
        setUsers(
          data.users.map((u: { id: string; email: string; name: string }) => ({
            id: u.id,
            email: u.email,
            name: u.name || u.email,
          }))
        )
      }
    } catch {
      setError("Failed to load users")
    } finally {
      setLoading(false)
    }
  }, [])

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { credentials: "same-origin" })
      const data = await res.json()
      if (res.ok && Array.isArray(data.notifications)) {
        setNotifications(data.notifications)
      }
    } catch {
      // non-blocking
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const sendToAll = userIds.length === 0
  const handleSend = async () => {
    if (!title.trim()) {
      setError("Title is required")
      return
    }
    setError(null)
    setSuccess(null)
    setSending(true)
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim() || undefined,
          userIds: sendToAll ? undefined : userIds,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to send")
      setSuccess(`Notification sent to ${data.count ?? 0} user(s).`)
      setTitle("")
      setBody("")
      setUserIds([])
      loadNotifications()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send notification")
    } finally {
      setSending(false)
    }
  }

  const toggleUser = (id: string) => {
    setUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const selectAll = () => setUserIds(users.map((u) => u.id))
  const clearSelection = () => setUserIds([])

  const getRecipientDisplayName = (userId: string): string => {
    const u = users.find((x) => x.id === userId)
    if (!u) return userId
    return (u.name || u.email || userId).trim() || userId
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <Bell className="h-4 w-4" />
          Push notifications
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Send a broadcast notification to users. They will see it in the notification bell and can open it from there.
        </p>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
          {error}
        </p>
      )}
      {success && (
        <p className="text-sm text-foreground bg-primary/10 p-3 rounded-lg border border-primary/25">
          {success}
        </p>
      )}

      <div className="rounded-lg border border-border bg-card p-6 space-y-4 max-w-2xl">
        <div className="grid gap-2">
          <Label htmlFor="notif-title">Title</Label>
          <Input
            id="notif-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification title"
            className="border-border"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="notif-body">Message (optional)</Label>
          <Textarea
            id="notif-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Optional message body"
            rows={3}
            className="border-border resize-none"
          />
        </div>
        <div className="grid gap-2">
          <Label>Recipients</Label>
          <Popover open={usersOpen} onOpenChange={setUsersOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="w-full max-w-md justify-between border-border bg-background text-foreground font-normal"
              >
                <span className="truncate">
                  {sendToAll
                    ? "All users"
                    : userIds.length === 1
                      ? users.find((u) => u.id === userIds[0])?.email ?? "1 user"
                      : `${userIds.length} users selected`}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[400px] p-0 border-border bg-card" align="start">
              <Command>
                <CommandInput placeholder="Search users..." className="h-9" />
                <CommandList>
                  <CommandEmpty>No users found.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem
                      onSelect={() => {
                        setUserIds([])
                        setUsersOpen(false)
                      }}
                    >
                      All users
                    </CommandItem>
                    <CommandItem onSelect={selectAll}>Select all</CommandItem>
                    <CommandItem onSelect={clearSelection}>Clear selection</CommandItem>
                  </CommandGroup>
                  <CommandGroup>
                    {users.map((u) => (
                      <CommandItem
                        key={u.id}
                        value={`${u.email} ${u.name}`}
                        onSelect={() => toggleUser(u.id)}
                      >
                        <span
                          className={cn(
                            "mr-2 h-4 w-4 rounded border flex items-center justify-center",
                            userIds.includes(u.id)
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border"
                          )}
                        >
                          {userIds.includes(u.id) ? "✓" : ""}
                        </span>
                        {u.email} {u.name !== u.email ? `(${u.name})` : ""}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <p className="text-xs text-muted-foreground">
            Leave as &quot;All users&quot; to send to everyone, or choose specific users.
          </p>
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="secondary"
            className="gap-2"
            onClick={handleSend}
            disabled={sending || !title.trim()}
          >
            {sending ? (
              <span className="animate-pulse">Sending…</span>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Send notification
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <h3 className="font-semibold text-foreground p-4 border-b border-border">
          Recent notifications
        </h3>
        {notifications.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No notifications sent yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead>Read</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notifications.slice(0, 50).map((n) => (
                <TableRow key={`${n.id}-${n.userId}`}>
                  <TableCell className="font-medium">{n.title}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{getRecipientDisplayName(n.userId)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {format(new Date(n.createdAt), "MMM d, yyyy HH:mm")}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {n.readAt ? format(new Date(n.readAt), "MMM d HH:mm") : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

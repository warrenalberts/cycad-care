"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { UserPlus, Loader2, Trash2, Users } from "lucide-react"

type FriendSummary = { id: string; name: string; email: string }

export function FriendsView() {
  const { user } = useAuth()
  const [friends, setFriends] = useState<FriendSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [addEmail, setAddEmail] = useState("")
  const [lookupUser, setLookupUser] = useState<FriendSummary | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [removeLoading, setRemoveLoading] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return
    }
    fetch(`/api/user/friends?userId=${encodeURIComponent(user.id)}`)
      .then((res) => res.json())
      .then((data) => setFriends(data.friends || []))
      .catch(() => setFriends([]))
      .finally(() => setLoading(false))
  }, [user?.id])

  const handleLookup = () => {
    const email = addEmail.trim()
    if (!email) return
    setAddError(null)
    setLookupUser(null)
    setLookupLoading(true)
    fetch(`/api/users/lookup?email=${encodeURIComponent(email)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.user && data.user.id !== user?.id) {
          setLookupUser(data.user)
        } else if (data.user?.id === user?.id) {
          setAddError("You cannot add yourself.")
        } else {
          setAddError("No user found with that email.")
        }
      })
      .catch(() => setAddError("Lookup failed."))
      .finally(() => setLookupLoading(false))
  }

  const handleAddFriend = (friendId: string) => {
    if (!user?.id) return
    setAddError(null)
    fetch("/api/user/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, friendId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setAddError(data.error)
          return
        }
        setAddEmail("")
        setLookupUser(null)
        fetch(`/api/user/friends?userId=${encodeURIComponent(user.id)}`)
          .then((r) => r.json())
          .then((d) => setFriends(d.friends || []))
      })
      .catch(() => setAddError("Failed to add friend."))
  }

  const handleRemove = (friendId: string) => {
    if (!user?.id) return
    setRemoveLoading(friendId)
    fetch("/api/user/friends", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, friendId }),
    })
      .then(() => {
        setFriends((prev) => prev.filter((f) => f.id !== friendId))
      })
      .finally(() => setRemoveLoading(null))
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-2">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading friends…</p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6">
      <div className="mb-8">
        <h1 className="font-heading text-3xl text-foreground lg:text-4xl">Friends</h1>
        <p className="mt-1 text-muted-foreground">
          Add friends by email. They will be able to see your plants that you mark as ready to sell.
        </p>
      </div>

      <Card className="mb-8 border-border bg-card p-6">
        <h2 className="font-medium text-foreground mb-3 flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Add friend by email
        </h2>
        <div className="flex flex-wrap gap-2">
          <div className="flex-1 min-w-[200px] space-y-1">
            <Label htmlFor="friend-email" className="sr-only">Email</Label>
            <Input
              id="friend-email"
              type="email"
              placeholder="e.g. imperial@demo.com"
              value={addEmail}
              onChange={(e) => { setAddEmail(e.target.value); setAddError(null) }}
              onKeyDown={(e) => e.key === "Enter" && handleLookup()}
              className="border-border"
            />
          </div>
          <Button onClick={handleLookup} disabled={lookupLoading}>
            {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}
          </Button>
        </div>
        {addError && <p className="mt-2 text-sm text-destructive">{addError}</p>}
        {lookupUser && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3">
            <div>
              <p className="font-medium text-foreground">{lookupUser.name}</p>
              <p className="text-sm text-muted-foreground">{lookupUser.email}</p>
            </div>
            <Button
              size="sm"
              onClick={() => handleAddFriend(lookupUser.id)}
              disabled={friends.some((f) => f.id === lookupUser.id)}
            >
              {friends.some((f) => f.id === lookupUser.id) ? "Already friends" : "Add friend"}
            </Button>
          </div>
        )}
      </Card>

      <div>
        <h2 className="font-medium text-foreground mb-3 flex items-center gap-2">
          <Users className="h-5 w-5" />
          Your friends ({friends.length})
        </h2>
        {friends.length === 0 ? (
          <p className="text-sm text-muted-foreground">No friends yet. Add someone by email above.</p>
        ) : (
          <ul className="space-y-2">
            {friends.map((friend) => (
              <li key={friend.id}>
                <Card className="border-border bg-card px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">{friend.name}</p>
                    <p className="text-sm text-muted-foreground">{friend.email}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleRemove(friend.id)}
                    disabled={removeLoading === friend.id}
                  >
                    {removeLoading === friend.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    <span className="ml-1">Remove</span>
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>
    </div>
  )
}

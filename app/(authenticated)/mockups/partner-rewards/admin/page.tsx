"use client"

import Link from "next/link"
import { useState } from "react"
import { MockupBanner } from "@/components/mockups/mockup-banner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, ShieldCheck, Store, User, Calendar, FileText } from "lucide-react"

const MOCK_USER = {
  name: "Jordan Rivera",
  email: "jordan.rivera@example.com",
  id: "user-mock-001",
}

const INITIAL_PARTNER_ROWS = [
  {
    id: "1",
    partner: "GreenLeaf Nursery Co-op",
    status: "verified" as const,
    verifiedBy: "Alex Admin",
    verifiedAt: "2026-03-12",
    loyaltyId: "GL-77821",
  },
  {
    id: "2",
    partner: "Valley Soil & Supply",
    status: "pending" as const,
    verifiedBy: "—",
    verifiedAt: "—",
    loyaltyId: "—",
  },
]

export default function MockupAdminPartnerRewardsPage() {
  const [societyExpiry, setSocietyExpiry] = useState("2026-12-31")
  const [societyVerified] = useState(true)
  const [partnerRows] = useState(INITIAL_PARTNER_ROWS)
  const [addPartner, setAddPartner] = useState("")

  return (
    <div className="container max-w-4xl py-8 px-4 space-y-6">
      <MockupBanner />

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" asChild className="gap-1">
          <Link href="/mockups">
            <ArrowLeft className="h-4 w-4" />
            All mockups
          </Link>
        </Button>
        <Badge variant="secondary">Admin</Badge>
      </div>

      <div>
        <h1 className="font-heading text-2xl font-bold">Membership &amp; partner verifications</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Mock screen: grant or revoke society and partner loyalty verifications for a single user.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <User className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <CardTitle className="text-lg">{MOCK_USER.name}</CardTitle>
                <CardDescription>{MOCK_USER.email}</CardDescription>
                <p className="text-xs text-muted-foreground mt-1 font-mono">ID {MOCK_USER.id}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" type="button" disabled>
              View full user record
            </Button>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Plant society membership</CardTitle>
          </div>
          <CardDescription>
            When verified, this user can show the society badge on their profile (per your product rules).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">Status</span>
            {societyVerified ? (
              <Badge className="bg-emerald-600 hover:bg-emerald-600">Verified</Badge>
            ) : (
              <Badge variant="secondary">Not verified</Badge>
            )}
          </div>
          <div className="grid gap-2 max-w-xs">
            <Label htmlFor="soc-exp" className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="h-3 w-3" />
              Membership valid through
            </Label>
            <Input
              id="soc-exp"
              type="date"
              value={societyExpiry}
              onChange={(e) => setSocietyExpiry(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm">
              Save expiry
            </Button>
            <Button type="button" size="sm" variant="outline">
              Revoke society verification
            </Button>
            <Button type="button" size="sm" variant="secondary" disabled={societyVerified}>
              Mark verified
            </Button>
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <FileText className="h-3 w-3" />
            Audit: each change would log admin id, timestamp, and old/new state.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Partner loyalty verifications</CardTitle>
          </div>
          <CardDescription>
            Confirms you have checked their status with the partner (list, email, or partner portal). Separate from
            the member&apos;s opt-in to receive rewards.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Partner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reference / loyalty ID</TableHead>
                  <TableHead>Verified by</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partnerRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.partner}</TableCell>
                    <TableCell>
                      {row.status === "verified" ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600">Verified</Badge>
                      ) : (
                        <Badge variant="outline">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.loyaltyId}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{row.verifiedBy}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{row.verifiedAt}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" type="button">
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" type="button" className="text-destructive">
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <Separator />

          <div className="space-y-3">
            <Label className="text-sm font-medium">Add verification</Label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-2">
                <Select value={addPartner} onValueChange={setAddPartner}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose partner program" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="greenleaf">GreenLeaf Nursery Co-op</SelectItem>
                    <SelectItem value="valley">Valley Soil &amp; Supply</SelectItem>
                    <SelectItem value="urban">Urban Garden Collective</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="button" disabled={!addPartner}>
                Verify with partner
              </Button>
            </div>
            <div className="grid gap-2 max-w-md">
              <Label htmlFor="loyalty-ref" className="text-xs text-muted-foreground">
                Partner loyalty / reference ID (optional)
              </Label>
              <Input id="loyalty-ref" placeholder="e.g. member card number" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-muted/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Recent audit (preview)</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2 font-mono">
          <p>2026-04-04 14:02 — admin_alex — society_expiry_updated — 2026-12-31</p>
          <p>2026-03-12 09:41 — admin_alex — partner_verified — GreenLeaf Nursery Co-op</p>
        </CardContent>
      </Card>
    </div>
  )
}

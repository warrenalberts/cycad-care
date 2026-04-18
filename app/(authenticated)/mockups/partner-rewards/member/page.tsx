"use client"

import Link from "next/link"
import { useState } from "react"
import { MockupBanner } from "@/components/mockups/mockup-banner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Award, ExternalLink, Leaf, Store } from "lucide-react"

export default function MockupMemberPartnerRewardsPage() {
  const [greenleafOptIn, setGreenleafOptIn] = useState(true)
  const [valleyOptIn, setValleyOptIn] = useState(false)

  return (
    <div className="container max-w-2xl py-8 px-4 space-y-6">
      <MockupBanner />

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" asChild className="gap-1">
          <Link href="/mockups">
            <ArrowLeft className="h-4 w-4" />
            All mockups
          </Link>
        </Button>
        <Badge variant="secondary">Member profile</Badge>
      </div>

      <div>
        <h1 className="font-heading text-2xl font-bold">Profile — badges &amp; partner rewards</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Mock of a section on the user&apos;s own profile or account page.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Your badges</CardTitle>
          </div>
          <CardDescription>Shown on your profile when verifications are active.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant="secondary"
              className="h-8 px-3 text-sm gap-1.5 border border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
            >
              <Leaf className="h-3.5 w-3.5" />
              Plant society member
            </Badge>
            <Badge
              variant="secondary"
              className="h-8 px-3 text-sm gap-1.5 border border-primary/20 bg-primary/5"
            >
              <Store className="h-3.5 w-3.5" />
              GreenLeaf partner — loyalty verified
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Valley Soil &amp; Supply: no badge yet — verification pending or not started.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Partner reward programs</CardTitle>
          </div>
          <CardDescription>
            Opt in to hear about offers and rewards from local partners working with your society. This is separate
            from proving you&apos;re a loyalty member — your admin may verify that first.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-0 divide-y divide-border rounded-md border">
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 min-w-0">
              <p className="font-medium">GreenLeaf Nursery Co-op</p>
              <p className="text-sm text-muted-foreground">
                Seasonal plug trays at 10% off for opted-in members; monthly draw for gift cards.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant="outline" className="text-xs font-normal text-emerald-700 dark:text-emerald-300">
                  Loyalty verified
                </Badge>
                <Button variant="link" className="h-auto p-0 text-xs" type="button" asChild>
                  <a href="#" onClick={(e) => e.preventDefault()}>
                    Program terms <ExternalLink className="h-3 w-3 inline ml-0.5" />
                  </a>
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Label htmlFor="opt-greenleaf" className="text-sm text-muted-foreground">
                Opt in
              </Label>
              <Switch id="opt-greenleaf" checked={greenleafOptIn} onCheckedChange={setGreenleafOptIn} />
            </div>
          </div>

          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 min-w-0">
              <p className="font-medium">Valley Soil &amp; Supply</p>
              <p className="text-sm text-muted-foreground">
                Bulk compost delivery routing; loyalty members get priority scheduling when opted in.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                  Loyalty not verified yet
                </Badge>
                <Button variant="link" className="h-auto p-0 text-xs" type="button" asChild>
                  <a href="#" onClick={(e) => e.preventDefault()}>
                    Program terms <ExternalLink className="h-3 w-3 inline ml-0.5" />
                  </a>
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Label htmlFor="opt-valley" className="text-sm text-muted-foreground">
                Opt in
              </Label>
              <Switch id="opt-valley" checked={valleyOptIn} onCheckedChange={setValleyOptIn} />
            </div>
          </div>

          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between opacity-60">
            <div className="space-y-1 min-w-0">
              <p className="font-medium">Urban Garden Collective</p>
              <p className="text-sm text-muted-foreground">Workshop passes — coming soon for your region.</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs text-muted-foreground">Unavailable</span>
              <Switch disabled checked={false} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <p className="text-xs text-muted-foreground text-center">
        Saving preferences would call a future API; switches here are local only for the mockup.
      </p>
    </div>
  )
}

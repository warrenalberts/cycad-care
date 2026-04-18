import Link from "next/link"
import { MockupBanner } from "@/components/mockups/mockup-banner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Palette } from "lucide-react"

export default function MockupsIndexPage() {
  return (
    <div className="container max-w-2xl py-10 px-4">
      <MockupBanner />
      <div className="mt-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Palette className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="font-heading text-2xl font-bold">UI mockups</h1>
          <p className="text-sm text-muted-foreground">Screens for review before implementation.</p>
        </div>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Partner rewards &amp; membership</CardTitle>
          <CardDescription>
            Admin verification workflow and member-facing badges / opt-ins (proposal from product discussion).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="default">
            <Link href="/mockups/partner-rewards/admin">Admin — verify user</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/mockups/partner-rewards/member">Member — profile &amp; opt-ins</Link>
          </Button>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Plant detail page</CardTitle>
          <CardDescription>
            Six modern, data-dense layout options aligned with current tokens (card, borders, badges, charts as
            sparkline sketches).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="default">
            <Link href="/mockups/plant-detail-designs">Open plant detail design mockups</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

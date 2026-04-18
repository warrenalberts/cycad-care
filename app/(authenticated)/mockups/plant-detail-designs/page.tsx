import Link from "next/link"
import { MockupBanner } from "@/components/mockups/mockup-banner"
import { PlantDetailDesignVariants } from "@/components/mockups/plant-detail-design-variants"
import { Button } from "@/components/ui/button"

export default function PlantDetailDesignsMockupPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6">
      <MockupBanner />
      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Plant detail — design directions</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Six static layouts using the same rich sample plant as the live detail page (care, commerce, lineage,
            events, notes, photos, documents, and chart-friendly series). Pick a tab to compare look and density.
            Nothing here writes to the database.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/mockups">All mockups</Link>
        </Button>
      </div>

      <div className="mt-8">
        <PlantDetailDesignVariants />
      </div>
    </div>
  )
}

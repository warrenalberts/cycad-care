import { NextResponse } from "next/server"
import { getSiteConfig } from "@/lib/db-site-data"

const defaults = { appName: "GreenThumb", tagline: "Garden Portal", appIconKey: "Leaf" }

export async function GET() {
  try {
    const config = await getSiteConfig()
    const branding = config?.branding ?? {}
    return NextResponse.json({
      appName: branding.appName ?? defaults.appName,
      tagline: branding.tagline ?? defaults.tagline,
      appIconKey: branding.appIconKey ?? defaults.appIconKey,
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json(defaults)
  }
}

import { NextResponse } from "next/server"
import { getSystemConfig } from "@/lib/db-system-config"
import { requireSession } from "@/lib/session"

/** Read-only germplasm UI settings for logged-in users (plant detail, etc.). */
export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  try {
    const config = await getSystemConfig()
    const g = config.germplasmSettings
    return NextResponse.json({
      plantAccessionPrefix: g.plantAccessionPrefix,
      lineageUiEnabled: g.lineageUiEnabled,
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json(
      { plantAccessionPrefix: "GT", lineageUiEnabled: true },
      { status: 200 }
    )
  }
}

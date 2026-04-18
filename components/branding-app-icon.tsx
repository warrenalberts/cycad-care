"use client"

import { useBranding } from "@/lib/branding-context"
import { BRANDING_ICON_MAP, normalizeBrandingIconKey } from "@/lib/app-branding-icons"
import type { LucideProps } from "lucide-react"

export function BrandingIconByKey({ iconKey, ...props }: LucideProps & { iconKey: string }) {
  const Icon = BRANDING_ICON_MAP[normalizeBrandingIconKey(iconKey)]
  return <Icon {...props} />
}

export function BrandingAppIcon(props: LucideProps) {
  const { appIconKey } = useBranding()
  const Icon = BRANDING_ICON_MAP[normalizeBrandingIconKey(appIconKey)]
  return <Icon {...props} />
}

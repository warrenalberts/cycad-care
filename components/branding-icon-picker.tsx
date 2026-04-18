"use client"

import { cn } from "@/lib/utils"
import {
  BRANDING_ICON_KEYS,
  BRANDING_ICON_LABELS,
  type BrandingIconKey,
} from "@/lib/app-branding-icons"
import { BrandingIconByKey } from "@/components/branding-app-icon"

export function BrandingIconPicker({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (k: BrandingIconKey) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2 max-h-52 overflow-y-auto rounded-md border border-border p-3 bg-muted/20",
        className,
      )}
      role="listbox"
      aria-label="Application icon"
    >
      {BRANDING_ICON_KEYS.map((key) => {
        const selected = value === key
        return (
          <button
            key={key}
            type="button"
            title={BRANDING_ICON_LABELS[key] ?? key}
            role="option"
            aria-selected={selected}
            onClick={() => onChange(key)}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-md border text-foreground transition-colors shrink-0 mx-auto",
              selected
                ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/30"
                : "border-border bg-background hover:bg-muted",
            )}
          >
            <BrandingIconByKey iconKey={key} className="h-5 w-5" />
          </button>
        )
      })}
    </div>
  )
}

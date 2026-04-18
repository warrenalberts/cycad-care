/**
 * Saved per user in `user_preferences.color_scheme`.
 * CSS variables for each id are defined in `app/globals.css` on `html[data-color-scheme="…"]`.
 */
export const COLOR_SCHEME_IDS = ["default", "app_colour", "sunset", "orange_drip"] as const

export type ColorSchemeId = (typeof COLOR_SCHEME_IDS)[number]

export const COLOR_SCHEMES: {
  id: ColorSchemeId
  label: string
  description: string
  swatches: string[]
}[] = [
  {
    id: "default",
    label: "Garden default",
    description: "Original earthy palette used across the app.",
    swatches: ["#E1DBCB", "#9CA089", "#5D624C", "#868B6B"],
  },
  {
    id: "app_colour",
    label: "App colour",
    description: "Navy, gold accent, charcoal text, and clean white surfaces.",
    swatches: ["#ffbb39", "#083c5d", "#1d2731", "#ffffff"],
  },
  {
    id: "sunset",
    label: "Sunset",
    description: "Deep slate base with rose, coral, and purple highlights.",
    swatches: ["#355C7D", "#725A7A", "#C56C86", "#FF7582"],
  },
  {
    id: "orange_drip",
    label: "Orange drip",
    description: "Midnight teal with vivid orange and amber accents.",
    swatches: ["#051821", "#1A4645", "#F58800", "#F8BC24"],
  },
]

export function normalizeColorScheme(value: unknown): ColorSchemeId {
  if (typeof value === "string" && (COLOR_SCHEME_IDS as readonly string[]).includes(value)) {
    return value as ColorSchemeId
  }
  return "default"
}

export function applyColorSchemeToDocument(scheme: ColorSchemeId) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  if (scheme === "default") {
    delete root.dataset.colorScheme
  } else {
    root.dataset.colorScheme = scheme
  }
}

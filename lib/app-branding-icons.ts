import type { LucideIcon } from "lucide-react"
import {
  CycadCone,
  CycadCrown,
  CycadHabit,
  CycadRosette,
} from "@/lib/cycad-branding-icons"
import {
  Leaf,
  Sprout,
  TreePine,
  TreePalm,
  TreeDeciduous,
  Trees,
  Flower2,
  Flower,
  Sun,
  Moon,
  CloudRain,
  CloudSun,
  Droplets,
  Waves,
  Mountain,
  Compass,
  Globe2,
  Home,
  Heart,
  Star,
  Sparkles,
  Zap,
  Bug,
  Bird,
  Fish,
  Rabbit,
  Apple,
  Cherry,
  Carrot,
  Wheat,
  Egg,
  Clover,
  Gem,
  Shield,
  Award,
  Flag,
  Rocket,
  Package,
  ShoppingBag,
  Store,
  Users,
  UserRound,
  BadgeCheck,
  Palette,
  Paintbrush,
  Camera,
  Image,
  LayoutGrid,
  Grid3x3,
  CircleDot,
  Wind,
  Square,
} from "lucide-react"

export const DEFAULT_BRANDING_ICON_KEY = "Leaf"

export const BRANDING_ICON_MAP = {
  Leaf,
  Sprout,
  TreePine,
  TreePalm,
  TreeDeciduous,
  Trees,
  CycadCrown,
  CycadCone,
  CycadRosette,
  CycadHabit,
  Flower2,
  Flower,
  Sun,
  Moon,
  CloudRain,
  CloudSun,
  Droplets,
  Waves,
  Mountain,
  Compass,
  Globe2,
  Home,
  Heart,
  Star,
  Sparkles,
  Zap,
  Bug,
  Bird,
  Fish,
  Rabbit,
  Apple,
  Cherry,
  Carrot,
  Wheat,
  Egg,
  Clover,
  Gem,
  Shield,
  Award,
  Flag,
  Rocket,
  Package,
  ShoppingBag,
  Store,
  Users,
  UserRound,
  BadgeCheck,
  Palette,
  Paintbrush,
  Camera,
  Image,
  LayoutGrid,
  Grid3x3,
  CircleDot,
  Wind,
  Square,
} as const satisfies Record<string, LucideIcon>

export type BrandingIconKey = keyof typeof BRANDING_ICON_MAP

export const BRANDING_ICON_KEYS = Object.keys(BRANDING_ICON_MAP) as BrandingIconKey[]

/** Picker tooltips for non-obvious keys */
export const BRANDING_ICON_LABELS: Partial<Record<BrandingIconKey, string>> = {
  TreePalm: "Palm tree",
  TreeDeciduous: "Deciduous tree",
  CycadCrown: "Cycad crown (fronds)",
  CycadCone: "Cycad cone",
  CycadRosette: "Cycad rosette (top view)",
  CycadHabit: "Cycad habit (silhouette)",
}

export function isBrandingIconKey(s: string): s is BrandingIconKey {
  return Object.prototype.hasOwnProperty.call(BRANDING_ICON_MAP, s)
}

export function normalizeBrandingIconKey(s: string | undefined | null): BrandingIconKey {
  const k = String(s ?? "").trim()
  return isBrandingIconKey(k) ? k : DEFAULT_BRANDING_ICON_KEY
}

export function getBrandingIconComponent(key: string | undefined | null): LucideIcon {
  const k = normalizeBrandingIconKey(key)
  return BRANDING_ICON_MAP[k]
}

/** Shared domain ids for dated dropdown lookup tables (client + server). */
export const DROPDOWN_DOMAIN_LIST = [
  "plant_statuses",
  "plant_categories",
  "plant_sunlight",
  "plant_offshoot_types",
  "plant_species",
] as const

export type DropdownDomainId = (typeof DROPDOWN_DOMAIN_LIST)[number]

/** Domains shown under Admin → System config → Dropdowns. Species is managed under Plant config only. */
export const SYSTEM_CONFIG_DROPDOWN_DOMAIN_LIST = [
  "plant_statuses",
  "plant_categories",
  "plant_sunlight",
  "plant_offshoot_types",
] as const satisfies readonly DropdownDomainId[]

export type SystemConfigDropdownDomainId = (typeof SYSTEM_CONFIG_DROPDOWN_DOMAIN_LIST)[number]

export const DROPDOWN_DOMAIN_LABELS: Record<DropdownDomainId, string> = {
  plant_statuses: "Plant statuses",
  plant_categories: "Categories",
  plant_sunlight: "Sunlight",
  plant_offshoot_types: "Offshoot types",
  plant_species: "Species",
}

/** Public API path segment for preview (e.g. plant-statuses). */
export const DROPDOWN_PREVIEW_PATH: Record<DropdownDomainId, string> = {
  plant_statuses: "plant-statuses",
  plant_categories: "plant-categories",
  plant_sunlight: "plant-sunlight",
  plant_offshoot_types: "plant-offshoot-types",
  plant_species: "plant-species",
}

export const DROPDOWN_PREVIEW_KEY: Record<DropdownDomainId, string> = {
  plant_statuses: "statuses",
  plant_categories: "categories",
  plant_sunlight: "sunlight",
  plant_offshoot_types: "offshootTypes",
  plant_species: "species",
}

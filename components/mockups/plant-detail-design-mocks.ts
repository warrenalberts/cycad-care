/**
 * Rich static payload for plant detail UI mockups (design review only).
 * Mirrors fields the real plant detail page can show.
 */
export const plantDetailDesignMock = {
  name: "Monstera 'Albo' — East bay",
  species: "Monstera deliciosa f. borsigiana var. albo-variegata",
  accession: "ACC-2024-1847",
  statusId: "thriving" as const,
  statusLabel: "Thriving",
  categoryLabel: "Tropical foliage",
  gardenLabel: "Home · Living room",
  location: "East window · Shelf B · 1.2 m from glass",
  height: "95 cm",
  width: "72 cm spread",
  datePlanted: "Mar 12, 2022",
  lastWatered: "Apr 2, 2026",
  lastFed: "Mar 18, 2026",
  wateringSchedule: "Every 7–9 days when top 2–3 cm dry",
  sunlight: "Bright indirect + 3–4 h soft morning direct",
  humidityNote: "Target 55–65% · pebble tray in winter",
  soilNote: "Chunky aroid mix · orchid bark, perlite, coco",
  potSize: "25 cm terracotta · drainage mesh + LECA base",
  notesSummary:
    "Slow but steady after 2024 repot. Watch new leaves for thrips — treated with spinosad Feb 2026. Variegation stable on last 4 leaves.",

  source: "Greenhouse Collective (local)",
  purchaseDate: "Mar 10, 2022",
  purchasePrice: "R 1 590.00",
  marketValue: "R 6 200.00",
  forSale: true,
  saleVisibility: "Friends only" as const,

  lineage: {
    clonalRoot: "ACC-2019-0092 · Mother plant (deceased 2023)",
    seedBank: "—",
    vegetativeParent: "ACC-2019-0092",
    offshootType: "Stem cutting",
    detachedAt: "Jun 4, 2022",
  },

  offspring: [
    { type: "pup", size: "12 cm", notes: "Air-layer candidate Q3" },
    { type: "offshoot", size: "8 cm", notes: "Basal · still attached" },
  ],

  events: [
    { type: "Watered", date: "2026-04-02", detail: "Deep soak · runoff" },
    { type: "Fertilized", date: "2026-03-18", detail: "Half-strength liquid 20-20-20" },
    { type: "Pest treatment", date: "2026-02-04", detail: "Spinosad · 2 applications" },
    { type: "Repotted", date: "2024-09-14", detail: "25 cm pot · fresh mix" },
    { type: "Pruned", date: "2024-01-22", detail: "Removed damaged leaf" },
  ],

  notesRecords: [
    {
      id: "n1",
      date: "2026-03-28",
      content: "New leaf unfurling — fenestrations on previous node look strong. No edema.",
    },
    {
      id: "n2",
      date: "2026-02-10",
      content: "Thrips on newest leaf; isolated 48h and treated. Inspect weekly.",
    },
    {
      id: "n3",
      date: "2025-11-03",
      content: "Moved 15 cm back from window for winter light reduction.",
    },
  ],

  growthSeries: [
    { date: "2022-06-01", cm: 42, label: "Jun '22" },
    { date: "2023-01-15", cm: 58, label: "Jan '23" },
    { date: "2023-08-20", cm: 71, label: "Aug '23" },
    { date: "2024-03-10", cm: 82, label: "Mar '24" },
    { date: "2025-01-05", cm: 88, label: "Jan '25" },
    { date: "2026-04-01", cm: 95, label: "Now" },
  ],

  floweringSeries: [
    { date: "2024-05-01", count: 0 },
    { date: "2024-08-01", count: 1 },
    { date: "2025-02-01", count: 0 },
    { date: "2025-07-01", count: 2 },
  ],

  leafSproutSeries: [
    { date: "2025-03-01", count: 2 },
    { date: "2025-07-01", count: 1 },
    { date: "2025-11-01", count: 1 },
    { date: "2026-03-01", count: 2 },
  ],

  photos: [
    { uploadedAt: "2026-03-29", note: "New leaf mid-unfurl" },
    { uploadedAt: "2026-01-12", note: "Full plant · winter light" },
    { uploadedAt: "2025-09-05", note: "Post-repot" },
  ],

  documents: [
    { name: "Purchase_receipt_2022.pdf", date: "2022-03-10" },
    { name: "Spinosad_MSDS.pdf", date: "2026-02-04" },
    { name: "Insurance_photos.zip", date: "2025-12-01" },
  ],

  tasksNearby: [
    { title: "Rotate ¼ turn", due: "Apr 6" },
    { title: "Inspect undersides for pests", due: "Apr 9" },
    { title: "Water (if dry)", due: "Apr 10" },
  ],
} as const

export type PlantDetailDesignMock = typeof plantDetailDesignMock

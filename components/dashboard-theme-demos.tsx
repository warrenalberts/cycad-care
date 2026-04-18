"use client"

import {
  Search,
  Leaf,
  Clock,
  CheckCircle2,
  ChevronRight,
  Droplets,
  MapPin,
  Calendar,
  Filter,
  Sun,
  TrendingUp,
  Circle,
} from "lucide-react"

/** Earthy palette (demo-only; does not alter app theme). */
export const PALETTE = {
  bisonHide: "#C5BEAB",
  bone: "#E1DBCB",
  lemonGrass: "#9CA089",
  battleshipGray: "#868B6B",
  finch: "#5D624C",
} as const

type Tokens = {
  pageBg: string
  cardBg: string
  panelBg: string
  heading: string
  text: string
  muted: string
  accent: string
  accentFg: string
  border: string
  statIconBg: string
  statIconFg: string
  sidebarBg: string
  topBarBg?: string
  topBarFg?: string
  statStripes?: [string, string]
}

function MockStats({
  t,
  variant,
}: {
  t: Tokens
  variant?: "stripe"
}) {
  const items = [
    { n: 24, l: "Total" },
    { n: 8, l: "Thriving" },
    { n: 10, l: "Healthy" },
    { n: 4, l: "Growing" },
    { n: 2, l: "Care" },
  ]
  return (
    <div className="grid grid-cols-5 gap-2">
      {items.map((s, i) => {
        const bg =
          variant === "stripe" && t.statStripes
            ? t.statStripes[i % 2]
            : t.cardBg
        return (
          <div
            key={s.l}
            className="rounded-xl border p-3 shadow-sm"
            style={{
              backgroundColor: bg,
              borderColor: t.border,
            }}
          >
            <div
              className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: t.statIconBg, color: t.statIconFg }}
            >
              <Leaf className="h-4 w-4" />
            </div>
            <p className="text-lg font-semibold leading-none" style={{ color: t.heading }}>
              {s.n}
            </p>
            <p className="mt-1 text-[11px] leading-tight" style={{ color: t.muted }}>
              {s.l}
            </p>
          </div>
        )
      })}
    </div>
  )
}

function MockPlants({ t }: { t: Tokens }) {
  const plants = [
    { name: "Silver Maple", sp: "Acer saccharinum" },
    { name: "Eastern Redbud", sp: "Cercis canadensis" },
  ]
  return (
    <div className="grid grid-cols-2 gap-3">
      {plants.map((p) => (
        <div
          key={p.name}
          className="overflow-hidden rounded-xl border"
          style={{ backgroundColor: t.cardBg, borderColor: t.border }}
        >
          <div className="h-24" style={{ backgroundColor: t.panelBg }} />
          <div className="p-3">
            <p className="text-sm font-medium" style={{ color: t.heading }}>
              {p.name}
            </p>
            <p className="text-xs" style={{ color: t.muted }}>
              {p.sp}
            </p>
            <span
              className="mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: t.accent, color: t.accentFg }}
            >
              Healthy
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

function MockSidebar({ t }: { t: Tokens }) {
  return (
    <div
      className="space-y-3 rounded-xl border p-3"
      style={{ backgroundColor: t.sidebarBg, borderColor: t.border }}
    >
      <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: t.heading }}>
        Today
      </p>
      <ul className="space-y-2 text-xs" style={{ color: t.text }}>
        <li className="flex items-center gap-2 rounded-lg px-2 py-1.5" style={{ backgroundColor: t.panelBg }}>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: t.accent }} />
          Water greenhouse beds
        </li>
        <li className="flex items-center gap-2 px-2 py-1.5 opacity-90">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: t.muted }} />
          Check humidity sensors
        </li>
      </ul>
      <div className="border-t pt-3" style={{ borderColor: t.border }}>
        <p className="mb-2 flex items-center gap-1 text-xs font-semibold" style={{ color: t.heading }}>
          <Clock className="h-3.5 w-3.5" style={{ color: t.accent }} />
          Recent
        </p>
        <p className="text-[11px] leading-relaxed" style={{ color: t.muted }}>
          Signed in · Added plant “Silver Maple”
        </p>
      </div>
    </div>
  )
}

const DEMO_PLANTS = [
  {
    name: "Silver Maple",
    sp: "Acer saccharinum",
    status: "Thriving",
    zone: "North bed",
    watered: "2 days ago",
    note: "New flush logged",
  },
  {
    name: "Eastern Redbud",
    sp: "Cercis canadensis",
    status: "Healthy",
    zone: "Courtyard",
    watered: "Today",
    note: "Flowering record updated",
  },
  {
    name: "Sweet Basil",
    sp: "Ocimum basilicum",
    status: "Growing",
    zone: "Herb spiral",
    watered: "Yesterday",
    note: "Due for harvest window",
  },
  {
    name: "Japanese Maple",
    sp: "Acer palmatum",
    status: "Needs care",
    zone: "Shade patio",
    watered: "5 days ago",
    note: "Check leaf tips",
  },
] as const

const DEMO_TASKS = [
  { title: "Water greenhouse beds", due: "Today · 4:00 pm", done: false, scope: "Garden" },
  { title: "Rotate shade cloth on patio", due: "Tomorrow", done: false, scope: "Task" },
  { title: "Fertilize citrus (half strength)", due: "Sat 15 Mar", done: true, scope: "Plant" },
  { title: "Inventory seed packets for swap", due: "Next week", done: false, scope: "Independent" },
] as const

const DEMO_ACTIVITY = [
  { line: "Signed in from Chrome · Cape Town", time: "08:12" },
  { line: "Logged event: New flush · Silver Maple", time: "Yesterday" },
  { line: "Updated photos · Japanese Maple", time: "Mon 10 Mar" },
  { line: "Completed task · Water greenhouse beds", time: "Sun 9 Mar" },
] as const

/** Richer dashboard mock for Option 1 (Bone + Bison Hide). */
function DetailedOption1({
  t,
  lemonGrass,
  finch,
}: {
  t: Tokens
  lemonGrass: string
  finch: string
}) {
  const categories = ["All", "Trees", "Shrubs", "Herbs", "Indoor"] as const

  return (
    <div className="p-5 md:p-6" style={{ backgroundColor: t.pageBg }}>
      <div className="mb-5 flex flex-col gap-4 border-b pb-5" style={{ borderColor: t.border }}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-semibold tracking-tight md:text-2xl" style={{ color: t.heading }}>
                Front garden
              </h3>
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                style={{ backgroundColor: t.cardBg, color: t.muted, border: `1px solid ${t.border}` }}
              >
                Primary
              </span>
            </div>
            <p className="max-w-xl text-sm leading-relaxed" style={{ color: t.muted }}>
              Welcome back, <span style={{ color: t.heading }}>Alex</span>. Twenty-four plants across this garden;
              two need attention before the weekend heat. Soil moisture in the north bed is trending drier than last
              week.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs" style={{ color: t.muted }}>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Wednesday 12 March 2025
              </span>
              <span className="inline-flex items-center gap-1">
                <Sun className="h-3.5 w-3.5" />
                24°C · partly cloudy
              </span>
            </div>
          </div>
          <div className="flex flex-shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <button
              type="button"
              className="rounded-lg px-4 py-2 text-sm font-medium shadow-sm transition-opacity hover:opacity-90"
              style={{ backgroundColor: t.accent, color: t.accentFg }}
            >
              + Add plant
            </button>
            <button
              type="button"
              className="rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: t.border, backgroundColor: t.cardBg, color: t.heading }}
            >
              Log quick event
            </button>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: t.muted }}>
            Overview
          </p>
          <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: t.muted }}>
            <TrendingUp className="h-3 w-3" style={{ color: lemonGrass }} />+3 plants vs last month
          </span>
        </div>
        <MockStats t={t} />
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="relative flex max-w-md flex-1 items-center rounded-xl border px-3 py-2.5 shadow-sm"
          style={{ borderColor: t.border, backgroundColor: t.cardBg }}
        >
          <Search className="mr-2 h-4 w-4 shrink-0" style={{ color: t.muted }} />
          <span className="text-sm" style={{ color: t.muted }}>
            Search by name, species, or accession…
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
            style={{ borderColor: t.border, backgroundColor: t.pageBg, color: t.heading }}
          >
            <Filter className="h-3.5 w-3.5" />
            Filters
          </button>
          <span className="text-[11px]" style={{ color: t.muted }}>
            4 shown · 24 total
          </span>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className="rounded-full px-3 py-1 text-xs font-medium transition-opacity hover:opacity-90"
            style={
              cat === "All"
                ? { backgroundColor: lemonGrass, color: t.accentFg }
                : { backgroundColor: t.cardBg, color: t.muted, border: `1px solid ${t.border}` }
            }
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {DEMO_PLANTS.map((p) => (
            <div
              key={p.name}
              className="overflow-hidden rounded-xl border shadow-sm"
              style={{ backgroundColor: t.cardBg, borderColor: t.border }}
            >
              <div className="relative h-28" style={{ backgroundColor: t.panelBg }}>
                <span
                  className="absolute right-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: p.status === "Needs care" ? finch : lemonGrass,
                    color: t.accentFg,
                  }}
                >
                  {p.status}
                </span>
              </div>
              <div className="space-y-2 p-3.5">
                <div>
                  <p className="font-medium leading-tight" style={{ color: t.heading }}>
                    {p.name}
                  </p>
                  <p className="text-xs italic" style={{ color: t.muted }}>
                    {p.sp}
                  </p>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: t.muted }}>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {p.zone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="h-3 w-3" />
                    {p.watered}
                  </span>
                </div>
                <p className="border-t pt-2 text-[11px] leading-snug" style={{ borderColor: t.border, color: t.muted }}>
                  {p.note}
                </p>
                <button
                  type="button"
                  className="flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium"
                  style={{ backgroundColor: t.panelBg, color: finch }}
                >
                  Open plant
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div
            className="rounded-xl border p-4 shadow-sm"
            style={{ backgroundColor: t.sidebarBg, borderColor: t.border }}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: t.heading }}>
                Today & upcoming
              </p>
              <button type="button" className="text-[11px] font-medium underline" style={{ color: lemonGrass }}>
                View all tasks
              </button>
            </div>
            <ul className="space-y-2.5">
              {DEMO_TASKS.map((task) => (
                <li
                  key={task.title}
                  className="flex gap-2 rounded-lg border p-2.5"
                  style={{
                    borderColor: t.border,
                    backgroundColor: task.done ? t.panelBg : t.pageBg,
                    opacity: task.done ? 0.85 : 1,
                  }}
                >
                  <span className="mt-0.5 shrink-0">
                    {task.done ? (
                      <CheckCircle2 className="h-4 w-4" style={{ color: lemonGrass }} />
                    ) : (
                      <Circle className="h-4 w-4" style={{ color: t.muted }} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-medium leading-snug ${task.done ? "line-through" : ""}`}
                      style={{ color: t.heading }}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-[10px]" style={{ color: t.muted }}>
                      {task.due} · {task.scope}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="rounded-xl border p-4 shadow-sm"
            style={{ backgroundColor: t.sidebarBg, borderColor: t.border }}
          >
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: t.heading }}>
              <Clock className="h-3.5 w-3.5" style={{ color: lemonGrass }} />
              Recent activity
            </p>
            <ul className="space-y-3">
              {DEMO_ACTIVITY.map((row, i) => (
                <li key={i} className="flex gap-2 text-[11px] leading-relaxed">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: lemonGrass }} />
                  <div>
                    <p style={{ color: t.text }}>{row.line}</p>
                    <p className="mt-0.5" style={{ color: t.muted }}>
                      {row.time}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Richer dashboard mock for Option 3 (Bison field + floating Bone). */
function DetailedOption3({
  t,
  bisonHide,
  lemonGrass,
  finch,
}: {
  t: Tokens
  bisonHide: string
  lemonGrass: string
  finch: string
}) {
  return (
    <div className="p-5 md:p-6" style={{ backgroundColor: bisonHide }}>
      <div
        className="mb-6 rounded-2xl border p-5 shadow-md"
        style={{
          backgroundColor: t.cardBg,
          borderColor: t.border,
          boxShadow: `0 12px 40px ${finch}18`,
        }}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest" style={{ color: t.muted }}>
              Gardens / Courtyard
            </p>
            <h3 className="text-2xl font-semibold tracking-tight" style={{ color: t.heading }}>
              Courtyard collection
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed" style={{ color: t.muted }}>
              This layout keeps the page on Bison Hide so the screen feels like a single field, with Bone panels
              “floating” forward. Stat tiles and plant cards use stronger Battleship borders; Lemon Grass anchors
              icons and links so the eye still finds actions without default app green.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-lg px-4 py-2 text-sm font-medium shadow-sm"
              style={{ backgroundColor: lemonGrass, color: finch }}
            >
              Add plant
            </button>
            <button
              type="button"
              className="rounded-lg border px-3 py-2 text-sm font-medium"
              style={{ borderColor: t.border, backgroundColor: t.panelBg, color: t.heading }}
            >
              Layout map
            </button>
          </div>
        </div>
        <div
          className="mt-4 flex flex-wrap gap-2 border-t pt-4 text-[11px]"
          style={{ borderColor: t.border, color: t.muted }}
        >
          <span>Last full sync · 06:40</span>
          <span>·</span>
          <span>Reporting cache fresh</span>
          <span>·</span>
          <span className="font-medium" style={{ color: lemonGrass }}>
            2 alerts muted
          </span>
        </div>
      </div>

      <div className="mb-2 flex items-end justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: finch }}>
          Metrics
        </p>
        <div className="h-1.5 max-w-[120px] flex-1 rounded-full" style={{ backgroundColor: `${finch}33` }}>
          <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: lemonGrass }} />
        </div>
      </div>
      <div className="mb-6">
        <MockStats t={t} />
      </div>

      <div
        className="mb-4 flex flex-col gap-3 rounded-xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        style={{ backgroundColor: t.cardBg, borderColor: t.border }}
      >
        <div
          className="flex max-w-lg flex-1 items-center rounded-lg border px-3 py-2"
          style={{ borderColor: t.border, backgroundColor: t.panelBg }}
        >
          <Search className="mr-2 h-4 w-4" style={{ color: t.muted }} />
          <span className="text-sm" style={{ color: t.muted }}>
            Search plants, tags, or accession…
          </span>
        </div>
        <div className="flex gap-2">
          {(["Status", "Watering", "Sale"] as const).map((label) => (
            <button
              key={label}
              type="button"
              className="rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: t.border, color: t.heading, backgroundColor: t.panelBg }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide" style={{ color: finch }}>
            Your plants
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {DEMO_PLANTS.map((p) => (
              <div
                key={p.name}
                className="overflow-hidden rounded-xl border-2 shadow-md"
                style={{ backgroundColor: t.cardBg, borderColor: t.border }}
              >
                <div className="h-24" style={{ backgroundColor: bisonHide }} />
                <div className="p-3.5">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium" style={{ color: t.heading }}>
                        {p.name}
                      </p>
                      <p className="text-xs" style={{ color: t.muted }}>
                        {p.sp}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: p.status === "Needs care" ? `${finch}22` : `${lemonGrass}44`,
                        color: finch,
                      }}
                    >
                      {p.status}
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px]" style={{ color: t.muted }}>
                    <p className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {p.zone}
                    </p>
                    <p className="flex items-center gap-1">
                      <Droplets className="h-3 w-3 shrink-0" />
                      Last watered · {p.watered}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div
            className="rounded-xl border-2 p-4 shadow-md"
            style={{ backgroundColor: t.sidebarBg, borderColor: t.border }}
          >
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide" style={{ color: t.heading }}>
              Tasks
            </p>
            <ul className="space-y-2">
              {DEMO_TASKS.slice(0, 3).map((task) => (
                <li
                  key={task.title}
                  className="flex items-start gap-2 rounded-lg border p-2 text-xs"
                  style={{ borderColor: t.border, backgroundColor: t.panelBg }}
                >
                  {task.done ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: lemonGrass }} />
                  ) : (
                    <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: t.muted }} />
                  )}
                  <div>
                    <p className="font-medium leading-snug" style={{ color: t.heading }}>
                      {task.title}
                    </p>
                    <p className="text-[10px]" style={{ color: t.muted }}>
                      {task.due}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-3 w-full rounded-lg py-2 text-[11px] font-medium"
              style={{ backgroundColor: bisonHide, color: finch }}
            >
              Open task board
            </button>
          </div>

          <div
            className="rounded-xl border-2 p-4 shadow-md"
            style={{ backgroundColor: t.cardBg, borderColor: t.border }}
          >
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold" style={{ color: t.heading }}>
              <Clock className="h-3.5 w-3.5" style={{ color: lemonGrass }} />
              Activity
            </p>
            <ul className="space-y-2.5 text-[11px]">
              {DEMO_ACTIVITY.map((row, i) => (
                <li
                  key={i}
                  className="border-b pb-2.5 last:border-0 last:pb-0"
                  style={{ borderColor: t.border }}
                >
                  <span style={{ color: t.text }}>{row.line}</span>
                  <span className="mt-0.5 block" style={{ color: t.muted }}>
                    {row.time}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

function DemoBlock({
  name,
  description,
  children,
}: {
  name: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card/30 p-4 shadow-sm">
      <div className="mb-3">
        <h2 className="font-heading text-lg text-foreground">{name}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="overflow-hidden rounded-xl border border-border/40">{children}</div>
    </section>
  )
}

export function DashboardThemeDemos() {
  const { bisonHide, bone, lemonGrass, battleshipGray, finch } = PALETTE

  const opt1: Tokens = {
    pageBg: bone,
    cardBg: bisonHide,
    panelBg: bone,
    heading: finch,
    text: finch,
    muted: battleshipGray,
    accent: lemonGrass,
    accentFg: bone,
    border: `${battleshipGray}99`,
    statIconBg: bone,
    statIconFg: finch,
    sidebarBg: bisonHide,
  }

  const opt2: Tokens = {
    pageBg: bone,
    cardBg: bone,
    panelBg: bisonHide,
    heading: finch,
    text: finch,
    muted: battleshipGray,
    accent: lemonGrass,
    accentFg: finch,
    border: bisonHide,
    statIconBg: lemonGrass,
    statIconFg: bone,
    sidebarBg: bisonHide,
    topBarBg: finch,
    topBarFg: bone,
  }

  const opt3: Tokens = {
    pageBg: bisonHide,
    cardBg: bone,
    panelBg: `${bone}ee`,
    heading: finch,
    text: finch,
    muted: battleshipGray,
    accent: battleshipGray,
    accentFg: bone,
    border: battleshipGray,
    statIconBg: lemonGrass,
    statIconFg: bone,
    sidebarBg: bone,
  }

  const opt4: Tokens = {
    pageBg: bone,
    cardBg: bone,
    panelBg: bisonHide,
    heading: finch,
    text: finch,
    muted: battleshipGray,
    accent: finch,
    accentFg: bone,
    border: lemonGrass,
    statIconBg: bisonHide,
    statIconFg: finch,
    sidebarBg: lemonGrass,
  }

  const opt5: Tokens = {
    pageBg: battleshipGray,
    cardBg: bone,
    panelBg: bisonHide,
    heading: finch,
    text: finch,
    muted: battleshipGray,
    accent: lemonGrass,
    accentFg: finch,
    border: `${finch}cc`,
    statIconBg: lemonGrass,
    statIconFg: bone,
    sidebarBg: bone,
    topBarBg: finch,
    topBarFg: bone,
  }

  const opt6: Tokens = {
    pageBg: bone,
    cardBg: bisonHide,
    panelBg: bone,
    heading: finch,
    text: finch,
    muted: battleshipGray,
    accent: lemonGrass,
    accentFg: bone,
    border: finch,
    statIconBg: battleshipGray,
    statIconFg: bone,
    sidebarBg: bisonHide,
    statStripes: [bisonHide, lemonGrass],
  }

  return (
    <div className="min-h-full bg-background p-6">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <h1 className="font-heading text-3xl text-foreground">Dashboard color demos</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Six layout treatments using only the palette: Bison Hide ({bisonHide}), Bone ({bone}), Lemon Grass (
            {lemonGrass}), Battleship Gray ({battleshipGray}), Finch ({finch}). These previews do not change your
            live dashboard or global theme.
          </p>
        </header>

        <DemoBlock
          name="Option 1 — Bone canvas, bison cards (detailed sample)"
          description="Warm page on Bone; stat and plant cards on Bison Hide; Finch typography; Lemon Grass chips. Expanded mock: header, filters, four plants, full task list, activity feed."
        >
          <DetailedOption1 t={opt1} lemonGrass={lemonGrass} finch={finch} />
        </DemoBlock>

        <DemoBlock
          name="Option 2 — Finch top band"
          description="Dark Finch header bar with Bone type; content on Bone; stats with Lemon Grass icon wells."
        >
          <div style={{ backgroundColor: opt2.pageBg }}>
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{ backgroundColor: opt2.topBarBg, color: opt2.topBarFg }}
            >
              <span className="text-sm font-semibold">All gardens</span>
              <span className="rounded-md px-2 py-1 text-[10px]" style={{ backgroundColor: lemonGrass, color: finch }}>
                Demo
              </span>
            </div>
            <div className="p-4">
              <p className="mb-4 text-xs" style={{ color: opt2.muted }}>
                Welcome back — snapshot below.
              </p>
              <div className="mb-4">
                <MockStats t={opt2} />
              </div>
              <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
                <MockPlants t={opt2} />
                <MockSidebar t={opt2} />
              </div>
            </div>
          </div>
        </DemoBlock>

        <DemoBlock
          name="Option 3 — Bison field (detailed sample)"
          description="Full wash of Bison Hide; Bone panels float with shadow; Battleship borders; Lemon Grass for icons and CTAs. Expanded mock: hero card, progress hint, filter row, four plants, split task/activity cards."
        >
          <DetailedOption3 t={opt3} bisonHide={bisonHide} lemonGrass={lemonGrass} finch={finch} />
        </DemoBlock>

        <DemoBlock
          name="Option 4 — Lemon sidebar"
          description="Bone main column; Lemon Grass task column; Bison photo strips; Finch headings."
        >
          <div className="grid gap-0 lg:grid-cols-[1fr_240px]">
            <div className="p-4" style={{ backgroundColor: opt4.pageBg }}>
              <h3 className="mb-1 text-lg font-semibold" style={{ color: opt4.heading }}>
                Greenhouse row
              </h3>
              <p className="mb-4 text-xs" style={{ color: opt4.muted }}>
                Primary content stays light; sidebar carries saturation.
              </p>
              <div className="mb-4">
                <MockStats t={opt4} />
              </div>
              <MockPlants t={opt4} />
            </div>
            <div className="border-l p-4 lg:border-l" style={{ backgroundColor: opt4.sidebarBg, borderColor: opt4.border }}>
              <MockSidebar
                t={{
                  ...opt4,
                  sidebarBg: "transparent",
                  heading: finch,
                  text: finch,
                  muted: battleshipGray,
                  panelBg: bone,
                  border: `${finch}55`,
                }}
              />
            </div>
          </div>
        </DemoBlock>

        <DemoBlock
          name="Option 5 — Battleship envelope"
          description="Mid exterior (Battleship Gray); inner sheet Bone; Finch band; Lemon Grass focal buttons."
        >
          <div className="p-3" style={{ backgroundColor: opt5.pageBg }}>
            <div
              className="overflow-hidden rounded-xl border"
              style={{ borderColor: opt5.border, backgroundColor: opt5.cardBg }}
            >
              <div className="px-4 py-2.5" style={{ backgroundColor: opt5.topBarBg, color: opt5.topBarFg }}>
                <span className="text-sm font-medium">Dashboard</span>
              </div>
              <div className="p-4">
                <div className="mb-4">
                  <MockStats t={opt5} />
                </div>
                <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
                  <MockPlants t={opt5} />
                  <MockSidebar t={opt5} />
                </div>
              </div>
            </div>
          </div>
        </DemoBlock>

        <DemoBlock
          name="Option 6 — Finch frame & striped stats"
          description="Finch outline; alternating Bison Hide / Lemon Grass stat tiles; Bone plant cards."
        >
          <div className="p-2" style={{ backgroundColor: finch }}>
            <div className="rounded-lg p-4" style={{ backgroundColor: opt6.pageBg }}>
              <h3 className="mb-4 text-center text-sm font-semibold" style={{ color: opt6.heading }}>
                Herb spiral
              </h3>
              <div className="mb-4">
                <MockStats t={opt6} variant="stripe" />
              </div>
              <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
                <MockPlants t={opt6} />
                <MockSidebar t={opt6} />
              </div>
            </div>
          </div>
        </DemoBlock>
      </div>
    </div>
  )
}

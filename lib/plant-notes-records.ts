/** One dated note row for `plants.notes_records`. */

export type PlantNoteRecord = { id: string; date: string; content: string }

function newNoteId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

/** If `content` is non-empty, returns a single-element list dated with `dateYmd` (YYYY-MM-DD). */
export function singleNoteRecord(content: string | undefined, dateYmd: string): PlantNoteRecord[] {
  const t = (content ?? "").trim()
  if (!t) return []
  const d = dateYmd.trim().slice(0, 10) || new Date().toISOString().slice(0, 10)
  return [{ id: newNoteId(), date: d, content: t }]
}

/** Parse optional `?asOf=YYYY-MM-DD` (UTC noon) for time-travel dropdown APIs. */
export function asOfDateFromRequest(request: Request): Date {
  const u = new URL(request.url)
  const s = u.searchParams.get("asOf")
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date()
  const d = new Date(`${s}T12:00:00.000Z`)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

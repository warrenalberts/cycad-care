/** Public base URL for this app (return/cancel/notify links). Prefer request URL in API routes. */
export function getRequestBaseUrl(request: Request): string {
  try {
    const u = new URL(request.url)
    return `${u.protocol}//${u.host}`
  } catch {
    return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "")
  }
}

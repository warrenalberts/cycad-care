/**
 * Simple in-memory rate limiting for API routes (single Node process).
 * For multi-instance production, use Redis or your edge/WAF instead.
 */

const buckets = new Map<string, { count: number; resetAt: number }>()

/** Skip limiting during Vitest so route tests stay deterministic. */
function skipRateLimit(): boolean {
  return process.env.VITEST === "true"
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  const realIp = request.headers.get("x-real-ip")?.trim()
  if (realIp) return realIp
  return "unknown"
}

export function rateKey(request: Request, routeId: string): string {
  return `${routeId}:${getClientIp(request)}`
}

export type RateLimitResult = { limited: false } | { limited: true; retryAfterSec: number }

/**
 * Fixed window counter. Returns limited=true when max requests exceeded within windowMs.
 */
export function checkRateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  if (skipRateLimit()) return { limited: false }

  const now = Date.now()
  let b = buckets.get(key)
  if (!b || now >= b.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    if (buckets.size > 20_000) {
      for (const [k, v] of buckets) {
        if (now >= v.resetAt) buckets.delete(k)
      }
    }
    return { limited: false }
  }
  if (b.count < max) {
    b.count += 1
    return { limited: false }
  }
  return { limited: true, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) }
}

/** Login: burst-friendly but caps abuse per IP. */
export function rateLimitAuthLogin(request: Request): RateLimitResult {
  return checkRateLimit(rateKey(request, "auth_login"), 40, 15 * 60 * 1000)
}

/** Registration: stricter (account creation cost). */
export function rateLimitAuthRegister(request: Request): RateLimitResult {
  return checkRateLimit(rateKey(request, "auth_register"), 8, 60 * 60 * 1000)
}

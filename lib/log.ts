/**
 * Minimal structured logging for server routes. Prefer JSON in production for log aggregation.
 * Never log passwords, tokens, or full session cookies.
 */

type Level = "info" | "warn" | "error"

function emit(level: Level, msg: string, meta?: Record<string, unknown>) {
  const payload = {
    level,
    msg,
    t: new Date().toISOString(),
    ...meta,
  }
  if (process.env.NODE_ENV === "production") {
    const line = JSON.stringify(payload)
    if (level === "error") console.error(line)
    else if (level === "warn") console.warn(line)
    else console.log(line)
  } else {
    const fn = level === "error" ? console.error : level === "warn" ? console.warn : console.log
    fn(`[${level}] ${msg}`, meta && Object.keys(meta).length ? meta : "")
  }
}

export function logRouteError(route: string, err: unknown, extra?: Record<string, unknown>) {
  const message = err instanceof Error ? err.message : String(err)
  emit("error", message, { route, ...extra })
}

export function logRouteWarn(route: string, msg: string, extra?: Record<string, unknown>) {
  emit("warn", msg, { route, ...extra })
}

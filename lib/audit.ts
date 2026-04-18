import { query, queryOne } from "@/lib/db"

/**
 * Audit entry schema (maps to audit table).
 * - id: unique row id
 * - user_id: who performed the action (nullable for anonymous)
 * - timestamp: ISO 8601
 * - entity_type: plant | garden | task | user_profile | preferences | friend | auth | admin_*
 * - entity_id: id of the affected entity (nullable)
 * - action: create | update | delete | login | event | friend_add | friend_remove | password_change | etc.
 * - details: JSON object (no secrets)
 */
export interface AuditEntry {
  id: string
  user_id: string | null
  timestamp: string
  entity_type: string
  entity_id: string | null
  action: string
  details: Record<string, unknown>
}

function nextId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

export interface AuditFilters {
  user_id?: string
  entity_type?: string
  action?: string
  from_date?: string
  to_date?: string
  /** Max rows (default 1000 cap). Newest first. */
  limit?: number
}

/**
 * Read audit entries with optional filters. Returns newest first.
 */
export async function getAuditEntries(filters?: AuditFilters): Promise<AuditEntry[]> {
  try {
    let text = `SELECT id, user_id, created_at AS timestamp, entity_type, entity_id, action, details FROM audit ORDER BY created_at DESC`
    const values: unknown[] = []
    const conditions: string[] = []
    let paramIndex = 1
    if (filters?.user_id) {
      conditions.push(`user_id = $${paramIndex++}`)
      values.push(filters.user_id)
    }
    if (filters?.entity_type) {
      conditions.push(`entity_type = $${paramIndex++}`)
      values.push(filters.entity_type)
    }
    if (filters?.action) {
      conditions.push(`action = $${paramIndex++}`)
      values.push(filters.action)
    }
    if (filters?.from_date) {
      conditions.push(`created_at >= $${paramIndex++}`)
      values.push(filters.from_date)
    }
    if (filters?.to_date) {
      conditions.push(`created_at <= $${paramIndex++}`)
      values.push(filters.to_date)
    }
    if (conditions.length) {
      text = `SELECT id, user_id, created_at AS timestamp, entity_type, entity_id, action, details FROM audit WHERE ${conditions.join(" AND ")} ORDER BY created_at DESC`
    }
    const lim = filters?.limit != null ? Math.min(500, Math.max(1, Math.floor(filters.limit))) : undefined
    if (lim != null) {
      values.push(lim)
      text += ` LIMIT $${paramIndex++}`
    }
    const { rows } = await query<{
      id: string
      user_id: string | null
      timestamp: Date
      entity_type: string
      entity_id: string | null
      action: string
      details: Record<string, unknown>
    }>(text, values.length ? values : undefined)
    return rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      timestamp: typeof r.timestamp === "string" ? r.timestamp : r.timestamp?.toISOString?.() ?? "",
      entity_type: r.entity_type,
      entity_id: r.entity_id,
      action: r.action,
      details: (r.details as Record<string, unknown>) ?? {},
    }))
  } catch (e) {
    console.error("Audit read failed:", e)
    return []
  }
}

/**
 * Get distinct entity_type and action values from the audit table (for admin filter dropdowns).
 */
export async function getAuditFilterOptions(): Promise<{ entityTypes: string[]; actions: string[] }> {
  try {
    const [entityRes, actionRes] = await Promise.all([
      query<{ entity_type: string }>("SELECT DISTINCT entity_type FROM audit WHERE entity_type IS NOT NULL AND entity_type != '' ORDER BY entity_type"),
      query<{ action: string }>("SELECT DISTINCT action FROM audit WHERE action IS NOT NULL AND action != '' ORDER BY action"),
    ])
    return {
      entityTypes: entityRes.rows.map((r) => r.entity_type),
      actions: actionRes.rows.map((r) => r.action),
    }
  } catch (e) {
    console.error("Audit filter options failed:", e)
    return { entityTypes: [], actions: [] }
  }
}

/**
 * Append one audit entry. Safe to call from any API route; never throws (logs to console on write failure).
 */
export async function appendAudit(entry: Omit<AuditEntry, "id" | "timestamp">): Promise<void> {
  const id = nextId()
  const timestamp = new Date().toISOString()
  try {
    await query(
      `INSERT INTO audit (id, user_id, entity_type, entity_id, action, details) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        id,
        entry.user_id ?? null,
        entry.entity_type,
        entry.entity_id ?? null,
        entry.action,
        JSON.stringify(entry.details ?? {}),
      ]
    )
  } catch (e) {
    console.error("Audit write failed:", e)
  }
}

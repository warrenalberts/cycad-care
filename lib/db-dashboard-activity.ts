import { query } from "@/lib/db"

export interface DashboardActivityItem {
  date: string
  action: string
}

interface AuditRow {
  created_at: Date | string
  entity_type: string
  entity_id: string | null
  action: string
  details: Record<string, unknown>
}

function detailStr(d: Record<string, unknown>, key: string): string | null {
  const v = d[key]
  return typeof v === "string" && v.length > 0 ? v : null
}

/** Human-readable line for the dashboard activity feed (garden-scoped audit). */
export function formatDashboardActivity(row: AuditRow): string {
  const d = row.details ?? {}
  switch (row.entity_type) {
    case "auth":
      if (row.action === "login") return "Signed in"
      return `Account: ${row.action}`
    case "garden": {
      if (row.action === "create") {
        const name = detailStr(d, "name")
        return name ? `Created garden “${name}”` : "Created a garden"
      }
      if (row.action === "update") {
        const nameField = d.name
        if (nameField && typeof nameField === "object" && nameField !== null && "new" in nameField) {
          const n = (nameField as { new?: unknown }).new
          if (typeof n === "string" && n.length > 0) return `Updated garden “${n}”`
        }
        return "Updated garden"
      }
      return `Garden: ${row.action}`
    }
    case "plant": {
      const name = detailStr(d, "name")
      const label = name ? `“${name}”` : "a plant"
      if (row.action === "create") return `Added plant ${label}`
      if (row.action === "event") {
        const el = detailStr(d, "eventLabel")
        return el ? `Logged: ${el}` : "Logged a plant event"
      }
      if (row.action === "germinate_from_seed") {
        return name ? `Grew plant from seed: ${name}` : "Grew a plant from seed"
      }
      if (row.action === "vegetative_offset") {
        const acc = detailStr(d, "accession")
        return acc ? `Registered vegetative offset (${acc})` : "Registered vegetative offset"
      }
      if (row.action === "update") return name ? `Updated plant ${label}` : "Updated a plant"
      return `Plant: ${row.action}`
    }
    case "task": {
      const title = detailStr(d, "title")
      const t = title ? `“${title}”` : "a task"
      if (row.action === "create") return `New task ${t}`
      if (row.action === "delete") return `Deleted task ${t}`
      if (row.action === "update") {
        if (d.completed === true) return `Completed task ${t}`
        return title ? `Updated task ${t}` : "Updated a task"
      }
      return `Task: ${row.action}`
    }
    case "bulk":
      if (row.action === "bulk_update") {
        const plantIds = d.plantIds
        const n = Array.isArray(plantIds) ? plantIds.length : 0
        return n > 0 ? `Bulk updated ${n} plant(s)` : "Bulk plant update"
      }
      return row.action
    default:
      return `${row.entity_type}: ${row.action}`
  }
}

const ACTIVITY_LIMIT = 20

/**
 * Recent audit rows for the user dashboard: successful sign-in, garden/plant/task work
 * scoped to the selected garden (or all gardens). Excludes admin, payments, preferences, etc.
 */
export async function getRecentDashboardActivity(
  userId: string,
  gardenId: string | undefined
): Promise<DashboardActivityItem[]> {
  const isAll = !gardenId || gardenId === "all"

  const sqlAll = `
    SELECT a.created_at, a.entity_type, a.entity_id, a.action, a.details
    FROM audit a
    WHERE a.user_id = $1
    AND (
      (a.entity_type = 'auth' AND a.action = 'login' AND a.details->>'success' = 'true')
      OR (
        a.entity_type = 'garden'
        AND a.entity_id IN (SELECT id FROM gardens WHERE user_id = $1)
      )
      OR (
        a.entity_type = 'plant'
        AND EXISTS (
          SELECT 1 FROM plants p
          WHERE p.id = a.entity_id AND p.user_id = $1
        )
      )
      OR (
        a.entity_type = 'task'
        AND EXISTS (
          SELECT 1 FROM tasks t
          WHERE t.id::text = a.entity_id AND t.user_id = $1
          AND (
            t.type = 'independent'
            OR t.garden_id IN (SELECT id FROM gardens WHERE user_id = $1)
            OR (
              t.type = 'plant'
              AND t.plant_id IS NOT NULL
              AND EXISTS (
                SELECT 1 FROM plants p
                WHERE p.id = t.plant_id AND p.user_id = $1
              )
            )
          )
        )
      )
      OR (
        a.entity_type = 'bulk'
        AND a.action = 'bulk_update'
        AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(COALESCE(a.details->'plantIds', '[]'::jsonb)) AS pid(pid)
          INNER JOIN plants p ON p.id = pid AND p.user_id = $1
        )
      )
    )
    ORDER BY a.created_at DESC
    LIMIT $2
  `

  const sqlGarden = `
    SELECT a.created_at, a.entity_type, a.entity_id, a.action, a.details
    FROM audit a
    WHERE a.user_id = $1
    AND (
      (a.entity_type = 'auth' AND a.action = 'login' AND a.details->>'success' = 'true')
      OR (a.entity_type = 'garden' AND a.entity_id = $2)
      OR (
        a.entity_type = 'plant'
        AND EXISTS (
          SELECT 1 FROM plants p
          WHERE p.id = a.entity_id AND p.user_id = $1
          AND (p.garden_id = $2 OR (p.garden_id IS NULL AND $2 = '1'))
        )
      )
      OR (
        a.entity_type = 'task'
        AND EXISTS (
          SELECT 1 FROM tasks t
          WHERE t.id::text = a.entity_id AND t.user_id = $1
          AND t.type != 'independent'
          AND (
            t.garden_id = $2
            OR (
              t.type = 'plant'
              AND t.plant_id IS NOT NULL
              AND EXISTS (
                SELECT 1 FROM plants p
                WHERE p.id = t.plant_id AND p.user_id = $1
                AND (p.garden_id = $2 OR (p.garden_id IS NULL AND $2 = '1'))
              )
            )
          )
        )
      )
      OR (
        a.entity_type = 'bulk'
        AND a.action = 'bulk_update'
        AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(COALESCE(a.details->'plantIds', '[]'::jsonb)) AS pid(pid)
          INNER JOIN plants p ON p.id = pid AND p.user_id = $1
          AND (p.garden_id = $2 OR (p.garden_id IS NULL AND $2 = '1'))
        )
      )
    )
    ORDER BY a.created_at DESC
    LIMIT $3
  `

  try {
    const { rows } = await query<AuditRow>(
      isAll ? sqlAll : sqlGarden,
      isAll ? [userId, ACTIVITY_LIMIT] : [userId, gardenId, ACTIVITY_LIMIT]
    )
    return rows.map((r) => ({
      date: typeof r.created_at === "string" ? r.created_at : r.created_at.toISOString(),
      action: formatDashboardActivity({
        ...r,
        details: (r.details as Record<string, unknown>) ?? {},
      }),
    }))
  } catch (e) {
    console.error("getRecentDashboardActivity failed:", e)
    return []
  }
}

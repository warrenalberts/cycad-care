import { query, queryOne } from "@/lib/db"
import { getTasksByUser } from "@/lib/db-tasks"

export interface NotificationRow {
  id: string
  user_id: string
  title: string
  body: string | null
  created_at: string
  read_at: string | null
  created_by: string | null
}

export interface Notification {
  id: string
  userId: string
  title: string
  body: string | null
  createdAt: string
  readAt: string | null
  createdBy: string | null
}

export type NotificationItemType = "broadcast" | "reminder"

export interface NotificationItem {
  type: NotificationItemType
  id: string
  title: string
  body?: string | null
  createdAt: string
  readAt?: string | null
  /** For reminder: task id to navigate to */
  taskId?: string
  /** For reminder: due date (YYYY-MM-DD) */
  dueDate?: string
}

let tablesEnsured: Promise<void> | null = null

async function ensureTables(): Promise<void> {
  if (tablesEnsured) {
    await tablesEnsured
    return
  }
  tablesEnsured = (async () => {
    await query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        read_at TIMESTAMPTZ,
        created_by TEXT REFERENCES users (id) ON DELETE SET NULL
      )
    `)
    await query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications (user_id)
    `).catch(() => {})
    await query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_read_at ON notifications (user_id, read_at)
    `).catch(() => {})

    await query(`
      CREATE TABLE IF NOT EXISTS reminder_views (
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        task_id INTEGER NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
        due_date DATE NOT NULL,
        viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, task_id, due_date)
      )
    `)
    await query(`
      CREATE INDEX IF NOT EXISTS idx_reminder_views_user_id ON reminder_views (user_id)
    `).catch(() => {})
  })()
  await tablesEnsured
}

function rowToNotification(r: NotificationRow): Notification {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    body: r.body,
    createdAt: r.created_at,
    readAt: r.read_at,
    createdBy: r.created_by,
  }
}

const TODAY = new Date().toISOString().slice(0, 10)

/** Get unread count for badge: broadcasts with read_at null + reminders due today not yet viewed */
export async function getUnreadCount(userId: string): Promise<number> {
  await ensureTables()
  const uid = String(userId)
  const { rows: broadcastRows } = await query<{ n: string }>(
    "SELECT COUNT(*)::text AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL",
    [uid]
  )
  const broadcastCount = parseInt(broadcastRows[0]?.n ?? "0", 10)
  const tasks = await getTasksByUser(userId)
  const dueToday = tasks.filter(
    (t) => t.dueDate && t.dueDate.slice(0, 10) === TODAY && !t.completed
  )
  if (dueToday.length === 0) return broadcastCount
  const { rows: viewedRows } = await query<{ task_id: string }>(
    "SELECT task_id::text FROM reminder_views WHERE user_id = $1 AND due_date = $2::date",
    [uid, TODAY]
  )
  const viewedTaskIds = new Set(viewedRows.map((r) => r.task_id))
  const reminderCount = dueToday.filter((t) => !viewedTaskIds.has(String(t.id))).length
  return broadcastCount + reminderCount
}

/** List notifications for user: broadcasts (from DB) + reminder items (tasks due today not viewed). lastDays = only broadcasts from DB. */
export async function getNotificationsForUser(
  userId: string,
  options: { unreadOnly?: boolean; lastDays?: number } = {}
): Promise<NotificationItem[]> {
  await ensureTables()
  const uid = String(userId)
  const { unreadOnly = false, lastDays } = options
  let sql = "SELECT id, user_id, title, body, created_at, read_at, created_by FROM notifications WHERE user_id = $1"
  const values: (string | number)[] = [uid]
  if (unreadOnly) {
    sql += " AND read_at IS NULL"
  }
  if (lastDays != null && lastDays > 0) {
    sql += " AND created_at >= now() - ($2::text || ' days')::interval"
    values.push(lastDays)
  }
  sql += " ORDER BY created_at DESC"
  const { rows } = await query<NotificationRow>(sql, values)
  const items: NotificationItem[] = rows.map((r) => ({
    type: "broadcast" as const,
    id: r.id,
    title: r.title,
    body: r.body,
    createdAt: r.created_at,
    readAt: r.read_at,
  }))

  const includeReminders = (unreadOnly || (lastDays == null || lastDays === 0))
  if (includeReminders) {
    const tasks = await getTasksByUser(uid)
    const dueToday = tasks.filter(
      (t) => t.dueDate && t.dueDate.slice(0, 10) === TODAY && !t.completed
    )
    const { rows: viewedRows } = await query<{ task_id: number }>(
      "SELECT task_id FROM reminder_views WHERE user_id = $1 AND due_date = $2::date",
      [uid, TODAY]
    )
    const viewedSet = new Set(viewedRows.map((r) => r.task_id))
    dueToday.forEach((t) => {
      if (viewedSet.has(Number(t.id))) return
      items.push({
        type: "reminder",
        id: `reminder-${t.id}-${t.dueDate}`,
        title: t.title,
        body: null,
        createdAt: t.createdAt,
        readAt: null,
        taskId: t.id,
        dueDate: t.dueDate?.slice(0, 10),
      })
    })
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  return items
}

/** Mark a broadcast notification as read */
export async function markNotificationRead(
  notificationId: string,
  userId: string
): Promise<boolean> {
  await ensureTables()
  const { rowCount } = await query(
    "UPDATE notifications SET read_at = now() WHERE id = $1 AND user_id = $2",
    [notificationId, userId]
  )
  return (rowCount ?? 0) > 0
}

/** Record that user viewed a reminder (so it no longer counts as active) */
export async function recordReminderViewed(
  userId: string,
  taskId: string,
  dueDate: string
): Promise<void> {
  await ensureTables()
  const dateOnly = dueDate.slice(0, 10)
  await query(
    `INSERT INTO reminder_views (user_id, task_id, due_date) VALUES ($1, $2, $3::date)
     ON CONFLICT (user_id, task_id, due_date) DO NOTHING`,
    [userId, taskId, dateOnly]
  )
}

/** Delete a notification (user clearing their list) */
export async function deleteNotification(
  notificationId: string,
  userId: string
): Promise<boolean> {
  await ensureTables()
  const { rowCount } = await query(
    "DELETE FROM notifications WHERE id = $1 AND user_id = $2",
    [notificationId, userId]
  )
  return (rowCount ?? 0) > 0
}

/** Admin: create broadcast notifications for target users */
export async function createBroadcast(
  createdBy: string,
  title: string,
  body: string | null,
  userIds: string[]
): Promise<number> {
  await ensureTables()
  let inserted = 0
  const createdByStr = String(createdBy)
  for (const uid of userIds) {
    const targetId = String(uid)
    const { rowCount } = await query(
      `INSERT INTO notifications (user_id, title, body, created_by) VALUES ($1, $2, $3, $4)`,
      [targetId, title, body ?? "", createdByStr]
    )
    if (rowCount) inserted += 1
  }
  return inserted
}

/** Admin: list all notifications (broadcasts) for audit */
export async function listNotificationsAdmin(options: {
  limit?: number
  userId?: string
} = {}): Promise<Notification[]> {
  await ensureTables()
  let sql = "SELECT id, user_id, title, body, created_at, read_at, created_by FROM notifications WHERE 1=1"
  const values: string[] = []
  if (options.userId) {
    values.push(options.userId)
    sql += ` AND user_id = $${values.length}`
  }
  sql += " ORDER BY created_at DESC"
  if (options.limit) {
    values.push(String(options.limit))
    sql += ` LIMIT $${values.length}`
  }
  const { rows } = await query<NotificationRow>(sql, values.length ? values : undefined)
  return rows.map(rowToNotification)
}

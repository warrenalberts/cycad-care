import { query } from "@/lib/db"

export interface Task {
  id: string
  userId: string
  type: "independent" | "garden" | "plant"
  gardenId?: string
  plantId?: string
  title: string
  dueDate?: string
  recurrence: "none" | "daily" | "weekly" | "monthly"
  completed: boolean
  completedAt?: string
  createdAt: string
}

interface TaskRow {
  id: number
  user_id: string
  type: string
  garden_id: string | null
  plant_id: string | null
  title: string
  due_date: string | null
  recurrence: string
  completed: boolean
  completed_at: string | null
  created_at: string
}

function rowToTask(r: TaskRow): Task {
  return {
    id: String(r.id),
    userId: r.user_id,
    type: r.type as Task["type"],
    gardenId: r.garden_id ?? undefined,
    plantId: r.plant_id ?? undefined,
    title: r.title,
    dueDate: r.due_date ?? undefined,
    recurrence: (r.recurrence as Task["recurrence"]) ?? "none",
    completed: r.completed,
    completedAt: r.completed_at ?? undefined,
    createdAt: r.created_at,
  }
}

export async function getTasksByUser(userId: string, gardenId?: string): Promise<Task[]> {
  let text = "SELECT id, user_id, type, garden_id, plant_id, title, due_date, recurrence, completed, completed_at, created_at FROM tasks WHERE user_id = $1 ORDER BY created_at DESC"
  const values: string[] = [userId]
  if (gardenId && gardenId !== "all") {
    text += " AND (type = 'independent' OR garden_id = $2)"
    values.push(gardenId)
  }
  const { rows } = await query<TaskRow>(text, values)
  return rows.map(rowToTask)
}

export async function getTaskById(id: string): Promise<Task | null> {
  const { rows } = await query<TaskRow>(
    "SELECT id, user_id, type, garden_id, plant_id, title, due_date, recurrence, completed, completed_at, created_at FROM tasks WHERE id = $1",
    [id]
  )
  return rows[0] ? rowToTask(rows[0]) : null
}

export async function createTask(params: {
  userId: string
  type: "independent" | "garden" | "plant"
  gardenId?: string
  plantId?: string
  title: string
  dueDate?: string
  recurrence?: "none" | "daily" | "weekly" | "monthly"
}): Promise<Task> {
  const { rows } = await query<{ id: number; created_at: string }>(
    `INSERT INTO tasks (user_id, type, garden_id, plant_id, title, due_date, recurrence)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, created_at`,
    [
      params.userId,
      params.type,
      params.gardenId ?? null,
      params.plantId ?? null,
      params.title,
      params.dueDate ?? null,
      params.recurrence ?? "none",
    ]
  )
  const task = await getTaskById(String(rows[0].id))
  if (!task) throw new Error("Failed to read created task")
  return task
}

export async function updateTask(
  id: string,
  updates: {
    title?: string
    dueDate?: string
    recurrence?: string
    completed?: boolean
    completedAt?: string
    type?: string
    gardenId?: string | null
    plantId?: string | null
  }
): Promise<Task | null> {
  const current = await getTaskById(id)
  if (!current) return null

  const completed = updates.completed !== undefined ? updates.completed : current.completed
  const completedAt =
    updates.completed !== undefined
      ? updates.completed
        ? new Date().toISOString()
        : null
      : updates.completedAt !== undefined
        ? updates.completedAt
        : current.completedAt

  await query(
    `UPDATE tasks SET title = $1, due_date = $2, recurrence = $3, completed = $4, completed_at = $5, type = $6, garden_id = $7, plant_id = $8 WHERE id = $9`,
    [
      updates.title ?? current.title,
      updates.dueDate !== undefined ? updates.dueDate : current.dueDate,
      updates.recurrence ?? current.recurrence,
      completed,
      completedAt,
      updates.type ?? current.type,
      updates.gardenId !== undefined ? updates.gardenId : current.gardenId,
      updates.plantId !== undefined ? updates.plantId : current.plantId,
      id,
    ]
  )
  return getTaskById(id)
}

export async function deleteTask(id: string): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM tasks WHERE id = $1", [id])
  return (rowCount ?? 0) > 0
}

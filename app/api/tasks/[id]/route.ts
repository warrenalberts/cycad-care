import { NextResponse } from "next/server"
import type { Task } from "../route"
import { appendAudit } from "@/lib/audit"
import { getTaskById, updateTask, deleteTask } from "@/lib/db-tasks"
import { requireSession } from "@/lib/session"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const sessionUserId = auth.session.userId

  try {
    const { id } = await params
    const body = (await request.json()) as Partial<{
      title: string
      dueDate: string
      recurrence: "none" | "daily" | "weekly" | "monthly"
      completed: boolean
      completedAt: string
      type: Task["type"]
      gardenId: string
      plantId: string
    }>

    const current = await getTaskById(id)
    if (!current) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }
    if (current.userId !== sessionUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const updated = await updateTask(id, {
      title: body.title,
      dueDate: body.dueDate,
      recurrence: body.recurrence,
      completed: body.completed,
      type: body.type,
      gardenId: body.gardenId,
      plantId: body.plantId,
    })
    if (!updated) return NextResponse.json({ error: "Task not found" }, { status: 404 })

    const changes = Object.keys(body).filter((k) => (body as Record<string, unknown>)[k] !== undefined)
    await appendAudit({
      user_id: String(current.userId),
      entity_type: "task",
      entity_id: id,
      action: "update",
      details: {
        title: updated.title,
        gardenId: updated.gardenId ?? null,
        fields: changes,
        completed: body.completed ?? updated.completed,
      },
    })

    return NextResponse.json({ task: updated })
  } catch (error) {
    console.error("Error updating task:", error)
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const sessionUserId = auth.session.userId

  try {
    const { id } = await params
    const task = await getTaskById(id)
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }
    if (task.userId !== sessionUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await deleteTask(id)

    await appendAudit({
      user_id: String(task.userId),
      entity_type: "task",
      entity_id: id,
      action: "delete",
      details: { title: task.title, gardenId: task.gardenId ?? null },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting task:", error)
    return NextResponse.json({ error: "Failed to delete task" }, { status: 500 })
  }
}

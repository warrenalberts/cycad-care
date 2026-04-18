import { NextResponse } from "next/server"
import { appendAudit } from "@/lib/audit"
import { getTasksByUser, createTask } from "@/lib/db-tasks"
import { getGardensByUser } from "@/lib/db-gardens"
import { requireSession } from "@/lib/session"

export type Task = {
  id: string
  userId: string
  type: "independent" | "garden" | "plant"
  gardenId?: string
  plantId?: string
  title: string
  dueDate?: string
  recurrence?: "none" | "daily" | "weekly" | "monthly"
  completed: boolean
  completedAt?: string
  createdAt: string
}

export async function GET(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  const { searchParams } = new URL(request.url)
  const gardenId = searchParams.get("gardenId")

  try {
    let tasks = await getTasksByUser(userId, gardenId ?? undefined)
    if (!gardenId || gardenId === "all") {
      const userGardenIds = (await getGardensByUser(userId)).map((g) => g.id)
      tasks = tasks.filter((t) => {
        if (t.type === "independent") return true
        if (t.type === "garden" && t.gardenId && userGardenIds.includes(t.gardenId)) return true
        if (t.type === "plant" && t.gardenId && userGardenIds.includes(t.gardenId)) return true
        return false
      })
    }
    return NextResponse.json({ tasks })
  } catch (error) {
    console.error("Error fetching tasks:", error)
    return NextResponse.json({ tasks: [] })
  }
}

export async function POST(request: Request) {
  const auth = requireSession(request)
  if ("response" in auth) return auth.response
  const userId = auth.session.userId

  try {
    const body = (await request.json()) as {
      type: "independent" | "garden" | "plant"
      gardenId?: string
      plantId?: string
      title: string
      dueDate?: string
      recurrence?: "none" | "daily" | "weekly" | "monthly"
    }
    const { type, gardenId, plantId, title, dueDate, recurrence = "none" } = body

    if (!title?.trim()) {
      return NextResponse.json({ error: "title required" }, { status: 400 })
    }
    if (type === "garden" && !gardenId) {
      return NextResponse.json({ error: "gardenId required for garden task" }, { status: 400 })
    }
    if (type === "plant" && (!gardenId || !plantId)) {
      return NextResponse.json({ error: "gardenId and plantId required for plant task" }, { status: 400 })
    }

    const newTask = await createTask({
      userId,
      type,
      gardenId,
      plantId,
      title: title.trim(),
      dueDate: dueDate?.trim() || undefined,
      recurrence: recurrence ?? "none",
    })

    await appendAudit({
      user_id: String(userId),
      entity_type: "task",
      entity_id: newTask.id,
      action: "create",
      details: {
        title: newTask.title,
        type: newTask.type,
        gardenId: newTask.gardenId ?? null,
        plantId: newTask.plantId ?? null,
      },
    })

    return NextResponse.json({ task: newTask })
  } catch (error) {
    console.error("Error creating task:", error)
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 })
  }
}

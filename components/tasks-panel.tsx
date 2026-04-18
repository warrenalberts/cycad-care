"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ClipboardList } from "lucide-react"
import type { Task } from "@/components/tasks-view"

interface TasksPanelProps {
  tasks: Task[]
  onToggleComplete: (taskId: string, completed: boolean) => void
  onNavigateToTasks?: () => void
}

export function TasksPanel({ tasks, onToggleComplete, onNavigateToTasks }: TasksPanelProps) {
  const completedCount = tasks.filter((t) => t.completed).length

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between font-heading text-base text-foreground">
          <span className="flex items-center gap-1.5">
            <ClipboardList className="h-4 w-4 text-primary" />
            {"Today's Tasks"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-xs font-normal text-muted-foreground">
              {completedCount}/{tasks.length}
            </span>
            {onNavigateToTasks && (
              <button
                type="button"
                onClick={onNavigateToTasks}
                className="text-[11px] text-primary hover:underline"
              >
                Manage
              </button>
            )}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {tasks.length === 0 ? (
          <p className="text-xs text-muted-foreground py-1.5">
            No tasks for this view. Add or manage tasks in the Tasks page.
          </p>
        ) : (
          tasks.map((task) => (
            <label
              key={task.id}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-border p-2 transition-colors hover:bg-muted/50"
            >
              <Checkbox
                checked={task.completed}
                onCheckedChange={() => onToggleComplete(task.id, !task.completed)}
                className="h-3.5 w-3.5 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
              />
              <span
                className={`text-xs transition-all flex-1 ${
                  task.completed
                    ? "text-muted-foreground line-through"
                    : "text-foreground"
                }`}
              >
                {task.title}
              </span>
            </label>
          ))
        )}
      </CardContent>
    </Card>
  )
}

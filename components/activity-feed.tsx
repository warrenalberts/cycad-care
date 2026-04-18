"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Clock } from "lucide-react"
import { format } from "date-fns"

interface Activity {
  date: string
  action: string
}

interface ActivityFeedProps {
  activities: Activity[]
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 font-heading text-base text-foreground">
          <Clock className="h-4 w-4 text-primary" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground py-1">No recent activity yet.</p>
        ) : null}
        {activities.map((activity, index) => (
          <div key={index} className="flex gap-2">
            <div className="flex flex-col items-center">
              <div className="h-2 w-2 rounded-full bg-primary" />
              {index < activities.length - 1 && (
                <div className="mt-0.5 w-px flex-1 bg-border" />
              )}
            </div>
            <div className="pb-2">
              <p className="text-xs text-foreground">{activity.action}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {format(new Date(activity.date), "MMM d, yyyy")}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

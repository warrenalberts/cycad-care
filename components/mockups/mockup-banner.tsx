import { AlertTriangle } from "lucide-react"

export function MockupBanner() {
  return (
    <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-950 dark:text-amber-100">
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <span>
        <strong>Design mockup</strong> — static preview for review. Not connected to the database or APIs.
      </span>
    </div>
  )
}

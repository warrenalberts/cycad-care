"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Sparkles } from "lucide-react"

interface UpgradePlanDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called when user clicks to go to upgrade/payment options (e.g. router.push("/upgrade")). */
  onUpgrade: () => void
}

export function UpgradePlanDialog({ open, onOpenChange, onUpgrade }: UpgradePlanDialogProps) {
  const handleUpgrade = () => {
    onOpenChange(false)
    onUpgrade()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <DialogTitle className="text-xl">Plan limit reached</DialogTitle>
          </div>
        </DialogHeader>
        <p className="text-muted-foreground text-sm leading-relaxed">
          Adding more plants isn&apos;t included in your current plan. We&apos;d be happy to upgrade you—choose a plan below to get more plants and extra features.
        </p>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Maybe later
          </Button>
          <Button onClick={handleUpgrade}>
            View upgrade options
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

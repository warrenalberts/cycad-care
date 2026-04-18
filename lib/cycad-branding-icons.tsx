import * as React from "react"
import type { LucideProps } from "lucide-react"

/** Stroke icons in Lucide style — cycad / sago–inspired marks for app branding. */

export const CycadCrown = React.forwardRef<SVGSVGElement, LucideProps>(
  ({ className, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M12 21v-6" />
      <path d="M12 15c-2.5-2-4.5-5-5.5-8.5" />
      <path d="M12 15c-1-3.5-1-7 .5-9.5" />
      <path d="M12 15c1-3.5 1-7-.5-9.5" />
      <path d="M12 15c2.5-2 4.5-5 5.5-8.5" />
      <path d="M8 17.5c1-1.5 2.5-2.5 4-3" />
      <path d="M16 17.5c-1-1.5-2.5-2.5-4-3" />
    </svg>
  ),
)
CycadCrown.displayName = "CycadCrown"

export const CycadCone = React.forwardRef<SVGSVGElement, LucideProps>(
  ({ className, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M12 4v16" />
      <path d="M9.5 7.5c1.5-.8 3.5-.8 5 0" />
      <path d="M8.5 11c2.2-1 5.8-1 8 0" />
      <path d="M8 14.5c2.5-1.2 5.5-1.2 8 0" />
      <path d="M9 18c2-.8 4-.8 6 0" />
      <ellipse cx="12" cy="12" rx="3.5" ry="8" />
    </svg>
  ),
)
CycadCone.displayName = "CycadCone"

export const CycadRosette = React.forwardRef<SVGSVGElement, LucideProps>(
  ({ className, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 12V5" />
      <path d="M12 12l5.2-5.2" />
      <path d="M12 12l7.3 1.5" />
      <path d="M12 12l4.5 6.3" />
      <path d="M12 12l-1.5 7.3" />
      <path d="M12 12l-6.3 4.5" />
      <path d="M12 12l-7.3-1.5" />
      <path d="M12 12l-5.2-5.2" />
      <path d="M12 12l1.5-7.3" />
    </svg>
  ),
)
CycadRosette.displayName = "CycadRosette"

export const CycadHabit = React.forwardRef<SVGSVGElement, LucideProps>(
  ({ className, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M12 21V12" />
      <path d="M12 12c-4.5 0-7-2.5-7-5.5S7.5 4 12 4s7 1.5 7 4.5-2.5 5.5-7 5.5" />
      <path d="M7 14c-1.5-1-2.5-2.8-2.5-4.8" />
      <path d="M17 14c1.5-1 2.5-2.8 2.5-4.8" />
      <path d="M9 16.5c-.8-1.2-1.2-2.6-1.2-4" />
      <path d="M15 16.5c.8-1.2 1.2-2.6 1.2-4" />
    </svg>
  ),
)
CycadHabit.displayName = "CycadHabit"

import { cn } from "cn"

/** Four dots that gather and spread as they turn (`petals` in globals.css). Takes the text's colour. */
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg data-slot="spinner" role="status" aria-label="Loading" viewBox="0 0 24 24" fill="currentColor" className={cn("petals size-4", className)} {...props}>
      <g>
        <circle cx="12" cy="12" r="3.3" />
        <circle cx="12" cy="12" r="3.3" />
        <circle cx="12" cy="12" r="3.3" />
        <circle cx="12" cy="12" r="3.3" />
      </g>
    </svg>
  )
}

export { Spinner }

"use client";

import { Popover as PopoverPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * A panel under its trigger. Not modal: a click outside closes it and lands on
 * what was clicked. Modal would send focus back to the trigger instead, so
 * typing after clicking a text box reopened the panel on the first space.
 */
export const Popover = PopoverPrimitive.Root;

export const PopoverTrigger = PopoverPrimitive.Trigger;

export function PopoverContent({ className, align = "start", sideOffset = 8, ...props }: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        // A dialog blocks scrolling outside itself with listeners on the document. The
        // panel is portalled out of it, so its scrolling must not reach them.
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className={cn(
          "z-50 origin-(--radix-popover-content-transform-origin) rounded-2xl bg-popover text-popover-foreground shadow-[0_12px_40px_rgb(33_33_33/0.18)] dark:shadow-float ring-1 ring-foreground/5 outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 motion-reduce:animate-none",
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

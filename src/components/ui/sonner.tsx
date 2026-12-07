"use client";

// Toasts (R8 D1: Reject and Reject the rest answer with Undo, not a confirm
// dialog). sonner, styled with the app's tokens. Light only: the app has no
// dark theme.
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-center"
      // Undo needs time to be read and reached (sonner's default is 4 s).
      duration={8000}
      // Sits above the ad drawer's footer instead of covering its buttons.
      offset={{ bottom: 76 }}
      mobileOffset={{ bottom: 76 }}
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border !bg-card !text-foreground !shadow-card !text-sm",
          actionButton: "!bg-foreground !text-background !rounded-full !font-medium",
          cancelButton: "!bg-muted !text-foreground !rounded-full",
        },
      }}
      {...props}
    />
  );
}

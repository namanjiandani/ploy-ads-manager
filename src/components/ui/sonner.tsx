"use client";

// Toasts (R8 D1: Reject and Reject the rest answer with Undo, not a confirm
// dialog). sonner, styled with the app's tokens.
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useIsDark } from "@/components/theme/use-theme";

export function Toaster(props: ToasterProps) {
  const dark = useIsDark();
  return (
    <Sonner
      theme={dark ? "dark" : "light"}
      position="bottom-center"
      // Undo needs time to be read and reached (sonner's default is 4 s).
      duration={8000}
      // Sits above the ad drawer's footer instead of covering its buttons.
      offset={{ bottom: 76 }}
      mobileOffset={{ bottom: 76 }}
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border !bg-card !text-foreground !shadow-card dark:!bg-popover dark:!shadow-float !text-sm",
          actionButton: "!bg-primary !text-primary-foreground !rounded-full !font-medium",
          cancelButton: "!bg-muted !text-foreground !rounded-full",
        },
      }}
      {...props}
    />
  );
}

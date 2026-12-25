"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { parseTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { setTheme, useThemeChoice } from "./use-theme";

const OPTIONS = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const;

/** Light, Dark or System (spec §1.1, Theme): at the foot of the rail, and on the Brand kit page on a phone. */
export function ThemeMenu({ className }: { className?: string }) {
  const choice = useThemeChoice();
  const current = OPTIONS.find((o) => o.value === choice)!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Theme: ${current.label}`}
        title="Theme"
        className={cn("flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40", className)}
      >
        <current.icon className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-36">
        <DropdownMenuRadioGroup value={choice} onValueChange={(v) => setTheme(parseTheme(v))}>
          {OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} className="py-1.5">
              <Icon aria-hidden /> {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

"use client";

import { InfoIcon, UploadIcon } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { uploadLogo } from "@/app/brands/[brandId]/setup-actions";
import { Spinner } from "@/components/ui/spinner";
import type { KitLogo, LogoCandidate } from "@/lib/brand-kit";
import { LOGO_MAX_BYTES, LOGO_MIN_WIDTH, LOGO_TYPES, needsSharperLogo } from "@/lib/setup/types";
import { cn } from "@/lib/utils";
import { Field, type Badge } from "./fields";

const SOURCE_LABEL: Record<LogoCandidate["source"], string> = {
  og: "Share image",
  header: "Site header",
  upload: "Uploaded",
};

/**
 * Logo (spec §1.4): research's candidates side by side (og:image first, the
 * header logo second) plus Upload. The user picks one. v1 ads don't use the
 * logo [D1.4], so a missing or small one is a notice, not a blocker.
 */
export function LogoField({
  brandId,
  logo,
  badge,
  background,
  onChange,
}: {
  brandId: string;
  logo: KitLogo | null;
  badge: Badge;
  /** The brand's background colour: each candidate is also shown on it (R6 §3.2). */
  background: string | null;
  onChange: (logo: KitLogo) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const candidates = logo?.candidates ?? [];

  const pick = (c: LogoCandidate) => onChange({ ...c, candidates });

  const upload = (file: File) => {
    setError(null);
    if (!(file.type in LOGO_TYPES)) return setError("Use a PNG, JPEG or WebP image.");
    if (file.size > LOGO_MAX_BYTES) return setError("That file is over 3 MB. Try a smaller one.");
    startTransition(async () => {
      const form = new FormData();
      form.set("brandId", brandId);
      form.set("file", file);
      const res = await uploadLogo(form).catch(() => ({ ok: false as const, error: "The upload failed. Try again." }));
      if (!res.ok) return setError(res.error);
      const next = [...candidates.filter((c) => c.source !== "upload"), res.candidate];
      onChange({ ...res.candidate, candidates: next });
    });
  };

  return (
    <Field label="Logo" badge={badge}>
      <div className="flex flex-wrap gap-3">
        {candidates.map((c) => {
          const selected = logo?.url === c.url;
          return (
            <button
              key={c.url}
              type="button"
              onClick={() => pick(c)}
              aria-pressed={selected}
              className={cn(
                "flex w-44 flex-col gap-1.5 rounded-lg border bg-card p-2 text-left transition-colors",
                selected ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40",
              )}
            >
              {/* On a checkerboard (shows transparency) and on the brand's background. */}
              <span className="grid h-20 grid-cols-2 overflow-hidden rounded-md border">
                <span className="flex items-center justify-center bg-[conic-gradient(var(--color-muted)_25%,transparent_0_50%,var(--color-muted)_0_75%,transparent_0)] bg-[length:12px_12px] p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote store images of any host */}
                  <img src={c.url} alt="" className="max-h-full max-w-full object-contain" />
                </span>
                <span
                  className="flex items-center justify-center bg-muted p-1.5"
                  style={background ? { backgroundColor: background } : undefined}
                  title={background ? `On ${background}` : "No background colour yet"}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote store images of any host */}
                  <img src={c.url} alt="" className="max-h-full max-w-full object-contain" />
                </span>
              </span>
              <span className="text-xs font-medium">{SOURCE_LABEL[c.source]}</span>
              <span className={cn("text-xs", c.width !== null && c.width < LOGO_MIN_WIDTH ? "text-status-missing-foreground" : "text-muted-foreground")}>
                {c.width && c.height ? `${c.width} × ${c.height}` : "Size unknown"}
                {c.width !== null && c.width < LOGO_MIN_WIDTH && " · small"}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="flex h-[8rem] w-44 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed text-sm text-muted-foreground hover:border-foreground/40 hover:text-foreground"
        >
          {pending ? <Spinner className="size-4" /> : <UploadIcon className="size-4" />}
          {pending ? "Uploading…" : "Upload"}
        </button>
        <input
          ref={input}
          type="file"
          accept={Object.keys(LOGO_TYPES).join(",")}
          className="hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) upload(file);
          }}
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {needsSharperLogo(logo) && (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <InfoIcon className="mt-px size-3.5 shrink-0" />
          We didn&apos;t find a sharp logo. Upload one (not used in v1 ads, kept for later).
        </p>
      )}
    </Field>
  );
}

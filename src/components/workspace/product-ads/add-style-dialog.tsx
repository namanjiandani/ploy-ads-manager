"use client";

import { ImagePlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { readStylePicture, saveStyle } from "@/app/brands/[brandId]/style-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { BrandStyle } from "@/lib/brand-live/types";
import { LIMITS } from "@/lib/limits";

const UNREACHABLE = { ok: false as const, error: "We couldn't reach the server. Try again." };
const MAX_SIDE = 1280;

/** Made smaller here, so a phone photo of any size fits the upload limit. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/jpeg", 0.85));
}

/** Add your own style (spec §1.5c, #325): from words, a picture, or both. The picture is read into words the user can change. */
export function AddStyleDialog({ brandId, open, onOpenChange, onSaved }: { brandId: string; open: boolean; onOpenChange: (open: boolean) => void; onSaved: (style: BrandStyle) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-lg">{open && <Body brandId={brandId} onSaved={onSaved} />}</DialogContent>
    </Dialog>
  );
}

function Body({ brandId, onSaved }: { brandId: string; onSaved: (style: BrandStyle) => void }) {
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState<"reading" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // Words the user typed are never replaced by what we read from a picture.
  const typed = useRef({ name: false, description: false });
  const turn = useRef(0);

  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.url)), [picture]);

  const form = (blob: Blob | undefined) => {
    const f = new FormData();
    f.set("brandId", brandId);
    if (blob) f.set("file", blob, "style.jpg");
    return f;
  };

  const pick = async (file: File) => {
    const mine = ++turn.current;
    setError(null);
    setBusy("reading");
    const blob = await shrink(file).catch(() => null);
    if (mine !== turn.current) return;
    if (!blob) {
      setBusy(null);
      return setError("We couldn't open that picture. Use a PNG, JPEG or WebP.");
    }
    setPicture({ blob, url: URL.createObjectURL(blob) });
    const res = await readStylePicture(form(blob)).catch(() => UNREACHABLE);
    if (mine !== turn.current) return;
    setBusy(null);
    if (!res.ok) return setError(res.error);
    if (!typed.current.name) setName(res.name);
    if (!typed.current.description) setDescription(res.description);
  };

  const removePicture = () => {
    turn.current++;
    setPicture(null);
    setError(null);
    setBusy(null);
  };

  const save = async () => {
    setError(null);
    setBusy("saving");
    const f = form(picture?.blob);
    f.set("name", name);
    f.set("description", description);
    const res = await saveStyle(f).catch(() => UNREACHABLE);
    if (res.ok) return onSaved(res.style);
    setBusy(null);
    setError(res.error);
  };

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle className="text-lg">Add your own style</DialogTitle>
        <DialogDescription>Describe a look, or add a picture you like and we&apos;ll describe it for you. You can use the style for any product.</DialogDescription>
      </DialogHeader>
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void pick(file);
          }}
        />
        {picture ? (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local file */}
            <img src={picture.url} alt="Your picture" className="h-28 w-22 rounded-xl object-cover" />
            <div className="grid justify-items-start gap-2">
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" className="rounded-full" disabled={busy === "saving"} onClick={() => input.current?.click()}>
                  Change picture
                </Button>
                <Button type="button" size="sm" variant="ghost" className="rounded-full" disabled={busy === "saving"} onClick={removePicture}>
                  Remove
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">We only use its look, not what&apos;s in it.</p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={!!busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file && !busy) void pick(file);
            }}
            className="flex h-28 items-center justify-center gap-2 rounded-2xl border border-dashed text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ImagePlusIcon className="size-4" aria-hidden /> Add a picture (optional)
          </button>
        )}
        <label className="grid gap-2 text-sm font-medium">
          What should it look like?
          <Textarea
            value={description}
            maxLength={LIMITS.styleDescriptionMaxChars}
            className="min-h-28"
            placeholder="Night street, neon pink and blue light on wet ground, glossy reflections, bold and a little moody"
            onChange={(e) => {
              typed.current.description = !!e.target.value;
              setDescription(e.target.value);
            }}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Name
          <Input
            value={name}
            maxLength={LIMITS.styleNameMaxChars}
            placeholder="Neon night"
            onChange={(e) => {
              typed.current.name = !!e.target.value;
              setName(e.target.value);
            }}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-4">
          {busy === "reading" && (
            <span role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner /> Reading the picture&apos;s style
            </span>
          )}
          <Button type="submit" size="pill" disabled={!!busy || !name.trim() || !description.trim()}>
            {busy === "saving" && <Spinner />} Save style
          </Button>
        </div>
      </form>
    </>
  );
}

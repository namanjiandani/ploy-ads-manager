"use client";

import { RotateCwIcon } from "lucide-react";
import { useActionState, useRef, useState, startTransition } from "react";
import { startBrand, type StartBrandState } from "@/app/actions";
import { whenSignedIn } from "@/components/auth/anonymous-sign-in";
import { PloyButton } from "@/components/landing/ploy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

// Public Shopify stores, each tagged with what it stress-tests. Five come
// from the 2026-12-06 live stress test; gymshark.com was added for catalog
// scale. /products.json answered for all six on 2026-12-10.
const DEMO_STORES = [
  { domain: "loopycases.com", stress: "Brand voice" }, // playful UGC voice, holiday promos
  { domain: "eatfishwife.com", stress: "Packaging art" }, // illustrated CPG tins, dense palette
  { domain: "allbirds.com", stress: "Product photography" }, // colorway packshots, no alt text
  { domain: "fellowproducts.com", stress: "Dark product shots" }, // matte-black hardware, low-contrast photos
  { domain: "gymshark.com", stress: "Huge catalog" }, // 2,000+ products
  { domain: "dieuxskin.com", stress: "Small catalog" }, // ~24 products, clinical claims, kits
] as const;

// Copy from spec §1.2.
const MESSAGES: Record<Extract<StartBrandState, { status: "error" }>["reason"], string> = {
  invalid_url: "That doesn't look like a web address.",
  unreachable: "We couldn't reach that site. Check the address and try again.",
  not_shopify:
    "Shopify stores only for now. We read the product catalog straight from Shopify, which keeps prices exact.",
  empty_catalog: "This store has no public products to make ads from.",
  no_session: "We're still setting up your workspace. Try again in a moment.",
  save_failed: "Something went wrong saving this brand. Try again.",
};
const RETRYABLE = new Set(["unreachable", "no_session", "save_failed"]);

/**
 * `id` names the input; pages with two forms give the second its own.
 * `size` is the Make ads button's: "lg" in the landing hero, as on ploy.ai.
 */
export function StartBrandForm({
  autoFocus = false,
  id = "store-url",
  size = "default",
}: {
  autoFocus?: boolean;
  id?: string;
  size?: "default" | "lg";
}) {
  const [state, formAction, pending] = useActionState(startBrand, { status: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  // Hide the last error once the user changes the address.
  const [editedSinceError, setEditedSinceError] = useState(false);

  const error = state.status === "error" && !editedSinceError ? state : null;

  function submit(value: string) {
    setEditedSinceError(false);
    const data = new FormData();
    data.set("url", value);
    // On a first visit the anonymous sign-in may still be in flight.
    whenSignedIn().then(() => startTransition(() => formAction(data)));
  }

  return (
    <div className="w-full space-y-3">
      <form
        className="flex flex-col gap-2 rounded-3xl border bg-card p-2 shadow-card focus-within:ring-3 focus-within:ring-ring/20 sm:flex-row sm:rounded-full"
        onSubmit={(e) => {
          e.preventDefault();
          // The button never greys out (as on ploy.ai); an empty submit
          // points at the input instead.
          if (!url.trim()) return inputRef.current?.focus();
          submit(url);
        }}
      >
        <label htmlFor={id} className="sr-only">
          Your Shopify store URL
        </label>
        <Input
          ref={inputRef}
          id={id}
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder="Your Shopify store URL"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setEditedSinceError(true);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={pending}
          className="h-auto min-h-11 border-0 bg-transparent px-4 text-base shadow-none focus-visible:ring-0 md:text-base"
        />
        <PloyButton
          type="submit"
          size={size}
          text={pending ? "Checking store" : "Make ads"}
          leading={pending ? <Spinner /> : undefined}
          disabled={pending}
          className="shrink-0"
        />
      </form>

      {error ? (
        <div
          id={`${id}-error`}
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-destructive"
        >
          <p>{MESSAGES[error.reason]}</p>
          {RETRYABLE.has(error.reason) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => submit(error.url)}
              disabled={pending}
            >
              <RotateCwIcon /> Retry
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>No store handy?</span>
          <Select
            value={DEMO_STORES.some((s) => s.domain === url) ? url : ""}
            onValueChange={(store) => {
              setUrl(store);
              setEditedSinceError(true);
            }}
            disabled={pending}
          >
            <SelectTrigger
              size="sm"
              className="rounded-full border-0 bg-secondary text-secondary-foreground hover:bg-secondary/80"
              aria-label="Pick a demo store"
            >
              {/* Children override the item text, so the trigger shows only the domain. */}
              <SelectValue placeholder="Pick one">{url}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {DEMO_STORES.map(({ domain, stress }) => (
                <SelectItem
                  key={domain}
                  value={domain}
                  textValue={domain}
                  className="whitespace-nowrap *:[span]:last:flex-1"
                >
                  {domain}
                  <span className="sr-only">, stresses {stress.toLowerCase()}</span>
                  <Badge
                    aria-hidden
                    className="ml-auto rounded-full bg-muted text-muted-foreground in-data-highlighted:bg-background"
                  >
                    {stress}
                  </Badge>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

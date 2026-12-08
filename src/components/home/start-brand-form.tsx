"use client";

import { ArrowRightIcon, RotateCwIcon } from "lucide-react";
import { useActionState, useState, startTransition } from "react";
import { startBrand, type StartBrandState } from "@/app/actions";
import { whenSignedIn } from "@/components/auth/anonymous-sign-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

const DEMO_STORE = "loopycases.com";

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

/** `id` names the input; pages with two forms give the second its own. */
export function StartBrandForm({ autoFocus = false, id = "store-url" }: { autoFocus?: boolean; id?: string }) {
  const [state, formAction, pending] = useActionState(startBrand, { status: "idle" });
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
          submit(url);
        }}
      >
        <label htmlFor={id} className="sr-only">
          Your Shopify store URL
        </label>
        <Input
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
          className="h-11 border-0 bg-transparent px-4 text-base shadow-none focus-visible:ring-0 md:text-base"
        />
        <Button type="submit" size="pill" className="h-11 px-5" disabled={pending || !url.trim()}>
          {pending ? (
            <>
              <Spinner /> Checking store
            </>
          ) : (
            <>
              Make ads <ArrowRightIcon />
            </>
          )}
        </Button>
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
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            disabled={pending}
            onClick={() => {
              setUrl(DEMO_STORE);
              setEditedSinceError(true);
            }}
          >
            Try {DEMO_STORE}
          </Button>
        </div>
      )}
    </div>
  );
}

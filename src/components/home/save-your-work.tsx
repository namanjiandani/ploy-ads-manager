"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { startFreshSession } from "@/components/auth/anonymous-sign-in";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export type Account = {
  /** Null while the workspace is anonymous. */
  email: string | null;
  /** This browser's brands, named in the warning before signing in elsewhere. */
  brandNames: string[];
};

const INBOX = "Check your inbox to finish saving your work.";
const SIGN_IN_INBOX = "Check your inbox for a sign-in link.";

/**
 * Home's account line (spec §1.2, §3.5, R7 D10). Anonymous: "Save your work"
 * links an email to this anonymous user, so `auth.uid()` and every row stay
 * the same, and "Get a sign-in link" opens a saved workspace in this browser.
 * Linked: "Signed in as <email>" and Sign out.
 */
export function SaveYourWork({ account }: { account: Account }) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "save" | "signin">("idle");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, startBusy] = useTransition();
  const redirect = () => `${window.location.origin}/auth/confirm`;
  // `/auth/confirm` sends a used or expired link here.
  const linkFailed = useSearchParams().get("auth") === "failed";

  if (account.email) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        Signed in as <span className="font-medium text-foreground">{account.email}</span>
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          disabled={busy}
          onClick={() =>
            startBusy(async () => {
              await createClient().auth.signOut();
              // The next visit is a fresh anonymous workspace (spec §3.5).
              await startFreshSession();
              router.refresh();
            })
          }
        >
          Sign out
        </Button>
      </p>
    );
  }

  const save = () =>
    startBusy(async () => {
      setError(null);
      const { error } = await createClient().auth.updateUser({ email: email.trim() }, { emailRedirectTo: redirect() });
      if (!error) return setSent(INBOX);
      console.error("[auth] link email failed", error.message);
      setError(
        /already|registered|exists/i.test(error.message)
          ? "That email already has a saved workspace. Use “Get a sign-in link” to open it."
          : "We couldn't send the email. Check the address and try again.",
      );
    });

  const signIn = () =>
    startBusy(async () => {
      setError(null);
      setConfirmLeave(false);
      const { error } = await createClient().auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: redirect() },
      });
      // An unknown email gets the same answer, so the form doesn't reveal
      // which emails have a workspace. Only rate limits are worth saying.
      if (error) console.error("[auth] sign-in link failed", error.message);
      if (error && /rate|too many/i.test(error.message)) return setError("Too many emails. Try again in a few minutes.");
      setSent(SIGN_IN_INBOX);
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (mode === "save") save();
    else if (account.brandNames.length) setConfirmLeave(true);
    else signIn();
  };

  if (sent) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {sent}{" "}
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => {
            setSent(null);
            setMode("idle");
          }}
        >
          Use another email
        </Button>
      </p>
    );
  }

  if (mode === "idle") {
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {linkFailed && (
          <p role="alert" className="w-full text-destructive">
            That email link didn&apos;t work. It may have expired or been used already; ask for a new one.
          </p>
        )}
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setMode("save")}>
          Save your work
        </Button>
        <span className="text-muted-foreground">
          Already saved your work?{" "}
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setMode("signin")}>
            Get a sign-in link
          </Button>
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {mode === "save"
          ? "Add your email to keep these brands and ads, and to open them in another browser."
          : "We'll email you a link that opens your saved work in this browser."}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="email"
          required
          autoFocus
          autoComplete="email"
          placeholder="you@example.com"
          aria-label="Email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={() => setMode("idle")} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !email.trim()}>
            {mode === "save" ? "Save" : "Send link"}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave this browser&apos;s brands?</DialogTitle>
            <DialogDescription>
              This browser&apos;s brands ({account.brandNames.join(", ")}) will be left behind. They aren&apos;t merged into
              your saved work. Save them with their own email first if you want to keep them.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmLeave(false)}>
              Cancel
            </Button>
            <Button onClick={signIn} disabled={busy}>
              Send the link anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

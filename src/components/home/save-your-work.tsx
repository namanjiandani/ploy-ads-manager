"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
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

const MIN_PASSWORD = 8;

/**
 * Home's account line (spec §1.2, §3.5, R7 D10, revised to email and password). No email
 * is sent: Supabase's "Confirm email" is off, so an email and password saved
 * on the anonymous user take effect at once.
 * - Anonymous: "Save your work" adds an email and password to this anonymous
 *   user, so `auth.uid()` and every row stay the same. "Sign in" opens a saved
 *   workspace in this browser.
 * - Saved: "Signed in as <email>" and Sign out.
 */
export function SaveYourWork({ account }: { account: Account }) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "save" | "signin">("idle");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, startBusy] = useTransition();
  // `/auth/confirm` (kept for when email links come back) sends a bad link here.
  const linkFailed = useSearchParams().get("auth") === "failed";

  // The landing page's nav links to #sign-in: open the sign-in form.
  useEffect(() => {
    const open = () => {
      if (window.location.hash === "#sign-in") setMode("signin");
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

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
      const { data, error } = await createClient().auth.updateUser({ email: email.trim(), password });
      if (error) {
        console.error("[auth] save email failed", error.message);
        return setError(
          /already|registered|exists/i.test(error.message)
            ? "That email already has a saved workspace. Use Sign in to open it."
            : /password/i.test(error.message)
              ? error.message
              : "We couldn't save that. Check the email and try again.",
        );
      }
      // With "Confirm email" on, Supabase would hold the email until a link
      // is clicked, and no email can be sent. Say so instead of pretending.
      if (data.user?.email?.toLowerCase() !== email.trim().toLowerCase()) {
        return setError("The email is waiting for confirmation, which this demo can't send. Ask the app owner.");
      }
      setPassword("");
      router.refresh();
    });

  const signIn = () =>
    startBusy(async () => {
      setError(null);
      setConfirmLeave(false);
      const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        console.error("[auth] sign in failed", error.message);
        // One message for a wrong password and an unknown email, so the form
        // doesn't reveal which emails have a workspace.
        return setError(
          /rate|too many/i.test(error.message)
            ? "Too many tries. Wait a few minutes."
            : "That email and password don't match a saved workspace. New here? Use Save your work first, in the browser that has your brands.",
        );
      }
      setPassword("");
      router.refresh();
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < MIN_PASSWORD) return;
    if (mode === "save") save();
    else if (account.brandNames.length) setConfirmLeave(true);
    else signIn();
  };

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
            Sign in
          </Button>
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {mode === "save"
          ? "Add an email and password to keep these brands and ads, and to open them in another browser."
          : "Open your saved brands and ads in this browser."}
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
        <Input
          type="password"
          required
          minLength={MIN_PASSWORD}
          autoComplete={mode === "save" ? "new-password" : "current-password"}
          placeholder={mode === "save" ? `Password (${MIN_PASSWORD}+ characters)` : "Password"}
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
        />
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setMode("idle");
              // So the nav's Sign in link opens the form again next time.
              if (window.location.hash === "#sign-in") history.replaceState(null, "", window.location.pathname);
            }}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !email.trim() || password.length < MIN_PASSWORD}>
            {mode === "save" ? "Save" : "Sign in"}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent className="light">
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
              Sign in anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

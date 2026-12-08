"use client";

// A run in review (pause 2, spec §1.5, §2.4): the run's brief editor on the
// left, its session on the right. Generate and Cancel answer the session's
// waiting `generateAds` approval.
import type { UIMessage } from "ai";
import { BookmarkIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveRunAsArtifact, type ProductRun } from "@/app/brands/[brandId]/product-actions";
import { cancelRunFromEditor, discardRun, generateRunFromEditor } from "@/app/brands/[brandId]/run-actions";
import { loadRunSession } from "@/app/brands/[brandId]/session-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ARTIFACT_NAME_MAX } from "@/lib/artifacts/schema";
import type { BrandRun } from "@/lib/brand-live/types";
import { DEFAULT_FIRST_MESSAGE } from "@/lib/chat/first-message";
import { LIMITS } from "@/lib/limits";
import { BriefEditor, type EditorStatus } from "../briefs/brief-editor";
import { GenerateConfirm } from "../briefs/generate-confirm";
import { SessionPanel, useSession, type Session } from "../session/session-panel";

/**
 * First messages of runs started in this tab (the composer, More angles, Make
 * another, also from the Ads tab), sent by the run's panel when it mounts so
 * the turn streams into it.
 */
const firstQueue = new Map<string, string>();

export function queueFirstMessage(runId: string, text: string): void {
  firstQueue.set(runId, text);
}

const POLL_MS = 3000;

/** Quick prompts over "Agent · this run". */
const RUN_PROMPTS = ["Punchier headlines", "Lead with the offer", "More playful", "Shorter copy"];

export function runLabel(run: Pick<ProductRun, "artifactName" | "createdAt"> | undefined, fallbackDate?: string): string {
  const date = new Date(run?.createdAt ?? fallbackDate ?? Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `Run · ${run?.artifactName ?? "Custom"} · ${date}`;
}

export function RunReview({
  brandId,
  productId,
  run,
  runInfo,
  waiting,
  onSwitch,
}: {
  brandId: string;
  productId: string;
  run: BrandRun;
  /** Labels (artifact names) of the product's runs. */
  runInfo: ProductRun[];
  /** Every run of this product still briefing or in review, newest first. */
  waiting: BrandRun[];
  onSwitch: (runId: string) => void;
}) {
  const [loaded, setLoaded] = useState<{ chatId: string; messages: UIMessage[] } | null>(null);
  const [missing, setMissing] = useState(false);
  // The header's spot for the editor's Add angle and Write my own.
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadRunSession(run.id).then((s) => {
      if (cancelled) return;
      if (s) setLoaded(s);
      else setMissing(true);
    });
    return () => {
      cancelled = true;
    };
  }, [run.id]);

  return (
    <section aria-label="Run in review" className="space-y-3">
      <RunHeader run={run} runInfo={runInfo} waiting={waiting} onSwitch={onSwitch} slotRef={setSlot} />
      {missing ? (
        <p className="text-sm text-destructive">This run&apos;s chat wasn&apos;t found.</p>
      ) : !loaded ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : (
        <Loaded
          key={run.id}
          brandId={brandId}
          productId={productId}
          run={run}
          ideasCount={runInfo.find((r) => r.id === run.id)?.ideasCount}
          chatId={loaded.chatId}
          initial={loaded.messages}
          actionsSlot={slot}
        />
      )}
    </section>
  );
}

function RunHeader({
  run,
  runInfo,
  waiting,
  onSwitch,
  slotRef,
}: {
  run: BrandRun;
  runInfo: ProductRun[];
  waiting: BrandRun[];
  onSwitch: (runId: string) => void;
  slotRef: (el: HTMLDivElement | null) => void;
}) {
  const info = runInfo.find((r) => r.id === run.id);
  const [naming, setNaming] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const save = () =>
    start(async () => {
      const res = await saveRunAsArtifact(run.id, naming ?? "");
      if (!res.ok) return void toast.error(res.error);
      setNaming(null);
      toast(`Saved artifact “${res.name}”`, { description: "It's under Brand kit → Saved artifacts." });
    });

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold">{runLabel(info, run.created_at)}</h2>
        {waiting.length > 1 && (
          <Select value={run.id} onValueChange={onSwitch}>
            <SelectTrigger size="sm" className="h-7 text-xs" aria-label="Runs waiting">
              <SelectValue placeholder={`${waiting.length} runs waiting`}>{waiting.length} runs waiting</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {waiting.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {runInfo.find((i) => i.id === r.id)?.artifactName ?? "Custom"} ·{" "}
                  {new Date(r.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  {r.status === "briefing" ? " · writing" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <div ref={slotRef} className="contents" />
        {naming === null ? (
          <Button variant="ghost" size="sm" onClick={() => setNaming("")} disabled={run.status !== "review"}>
            <BookmarkIcon aria-hidden /> Save as artifact
          </Button>
        ) : (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Input
              autoFocus
              aria-label="Artifact name"
              className="h-8 w-44"
              placeholder="Name"
              maxLength={ARTIFACT_NAME_MAX}
              value={naming}
              onChange={(e) => setNaming(e.currentTarget.value)}
              onKeyDown={(e) => e.key === "Escape" && setNaming(null)}
            />
            <Button size="sm" type="submit" disabled={busy || !naming.trim()}>
              Save
            </Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setNaming(null)}>
              Cancel
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

function Loaded({
  brandId,
  productId,
  run,
  ideasCount,
  chatId,
  initial,
  actionsSlot,
}: {
  brandId: string;
  productId: string;
  run: BrandRun;
  /** The run's briefs per product, for the skeletons while they're written. */
  ideasCount?: number;
  chatId: string;
  initial: UIMessage[];
  actionsSlot: HTMLElement | null;
}) {
  const session = useSession(chatId, { chatId }, initial);
  const [discarding, startDiscard] = useTransition();
  // Discard run (spec §2.4): the run's one way out; the page drops it once it's cancelled.
  const discard = () =>
    startDiscard(async () => {
      const res = await discardRun(run.id);
      if (!res.ok) toast.error(res.error);
      else toast("Run discarded", { description: "Its briefs were dropped. Nothing was drawn." });
    });
  const { sendMessage, setMessages, busy } = session;

  // A run started here: its first turn streams into this panel. Sent a tick
  // later: useChat stops its chat on unmount, and StrictMode's simulated
  // unmount would abort a send made straight away (the timer is cleared instead).
  useEffect(() => {
    const text = firstQueue.get(run.id);
    if (text === undefined || initial.length > 0) return;
    const t = setTimeout(() => {
      firstQueue.delete(run.id);
      void sendMessage({ text: text.trim() || DEFAULT_FIRST_MESSAGE });
    }, 0);
    return () => clearTimeout(t);
  }, [initial.length, run.id, sendMessage]);

  // A turn this tab isn't streaming (multi-select, another tab, or a stream
  // cut off) is written by the server alone: the user's message is saved
  // first, so while the newest saved message is the user's, or a run still
  // briefing has none yet, read the saved chat every few seconds.
  const last = session.messages.at(-1)?.role;
  const elsewhere = !busy && (last === "user" || (run.status === "briefing" && session.messages.length === 0 && !firstQueue.has(run.id)));
  useEffect(() => {
    if (!elsewhere) return;
    const t = setInterval(() => void loadRunSession(run.id).then((s) => s && setMessages(s.messages)), POLL_MS);
    return () => clearInterval(t);
  }, [elsewhere, run.id, setMessages]);

  const pause = useRunPauseTwo(session, run.id);
  const { version, failed, written } = briefsState(session.messages);
  // A run that reached review with no brief write (the turn ended without
  // one, or the stale rule moved it, #191) shows the product with Retry.
  const failedIds = failed || (run.status === "review" && !written) ? [productId] : [];

  // The first write (or a retry of it): the briefs side alone shows progress,
  // and the chat stays out until there are briefs to talk about (#209).
  // Its column stays reserved so the cards don't reflow when it slides in.
  const writing = run.status === "briefing" || (version === 0 && busy);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        {writing ? (
          <WritingBriefs count={ideasCount} direction={firstDirection(session.messages, run.id)} />
        ) : (
          <BriefEditor
            // Reloads when the agent writes or rewrites briefs, or the run moves.
            key={`${run.id}:${version}:${run.status}`}
            brandId={brandId}
            subject={{ runId: run.id }}
            failed={{ ids: failedIds }}
            busy={busy || pause.answering}
            error={pause.error}
            flushRef={pause.flushRef}
            onStatus={pause.setStatus}
            onRetried={() => {}}
            onGenerate={pause.generate}
            onDiscard={discard}
            discarding={discarding}
            actionsSlot={actionsSlot}
          />
        )}
        <GenerateConfirm pauseTwo={pause} />
      </div>
      {!writing && (
        <SessionPanel
          session={session}
          title="Agent · this run"
          subtitle="Ask for changes to the briefs, e.g. “make the gift one punchier”."
          placeholder="Tell the agent what to change…"
          suggestions={RUN_PROMPTS}
          className="h-[70vh] duration-300 animate-in fade-in slide-in-from-right-4 lg:sticky lg:top-4"
        />
      )}
    </div>
  );
}

/** What the user asked for in the run's first message, if more than the default. */
function firstDirection(messages: UIMessage[], runId: string): string | undefined {
  const first = messages.find((m) => m.role === "user");
  const text = first ? first.parts.map((p) => (p.type === "text" ? p.text : "")).join("") : firstQueue.get(runId);
  const t = text?.trim();
  return t && t !== DEFAULT_FIRST_MESSAGE ? t : undefined;
}

/** Placeholder brief cards, shaped like the editor's, while the agent writes them. */
function WritingBriefs({ count, direction }: { count?: number; direction?: string }) {
  const { min, max } = LIMITS.briefsPerProduct;
  const n = Math.max(min, Math.min(max, count ?? LIMITS.briefsPerProduct.default));
  return (
    <div className="space-y-3" aria-busy aria-live="polite">
      <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <Spinner className="shrink-0" />
        <span className="min-w-0 truncate">
          Writing {count ? `${n} ` : ""}brief{count === 1 ? "" : "s"}
          {direction ? <> · “{direction}”</> : "…"}
        </span>
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card" aria-hidden>
            <Skeleton className="h-5 w-20 rounded-full" />
            <div className="space-y-2 px-1.5 py-1">
              <Skeleton className="h-5 w-11/12" />
              <Skeleton className="h-5 w-2/3" />
            </div>
            <Skeleton className="h-8 w-28 rounded-full" />
            <Skeleton className="h-9 w-full rounded-md" />
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="size-10 rounded-md" />
              <Skeleton className="h-3 w-10" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type Pending = { toolCallId: string; approvalId: string; inLast: boolean };
type LoosePart = { type: string; state?: string; toolCallId?: string; approval?: { id: string }; output?: { error?: string } };

/** The newest generateAds call, if it still waits for Generate or Cancel. */
function pendingOf(messages: UIMessage[]): Pending | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const parts = messages[i].parts as LoosePart[];
    for (let j = parts.length - 1; j >= 0; j--) {
      const p = parts[j];
      if (p.type !== "tool-generateAds") continue;
      if (p.state !== "approval-requested" || !p.approval || !p.toolCallId) return null;
      return { toolCallId: p.toolCallId, approvalId: p.approval.id, inLast: i === messages.length - 1 && messages[i].role === "assistant" };
    }
  }
  return null;
}

/** How many brief writes or rewrites finished (the editor reloads on each), whether the newest write failed, and whether any write finished. */
function briefsState(messages: UIMessage[]): { version: number; failed: boolean; written: boolean } {
  let version = 0;
  let failed = false;
  let written = false;
  for (const m of messages) {
    for (const p of m.parts as LoosePart[]) {
      if ((p.type === "tool-writeBriefs" || p.type === "tool-reviseBriefs") && p.state === "output-available") {
        version++;
        if (p.type === "tool-writeBriefs") {
          failed = !!p.output?.error;
          written = true;
        }
      }
    }
  }
  return { version, failed, written };
}

/**
 * Pause 2 for a run (spec §2.1, §2.4). The waiting call in the newest
 * message is answered with `addToolApprovalResponse`, which resumes the
 * agent. Otherwise (the user chatted since, only the briefs that fit, or no
 * call waits at all) a server action does the same work and adds a note to
 * the saved chat, which is read back.
 */
function useRunPauseTwo(session: Session, runId: string) {
  const pending = pendingOf(session.messages);
  const [status, setStatus] = useState<EditorStatus | null>(null);
  const [answering, setAnswering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);
  const { addToolApprovalResponse, setMessages } = session;

  const answer = useCallback(
    async (approved: boolean, onlyBriefIds?: string[]) => {
      setAnswering(true);
      setError(null);
      try {
        if (approved && flushRef.current && !(await flushRef.current())) {
          setError("Some edits didn't save. Edit the field again, then Generate.");
          return;
        }
        if (pending?.inLast && !onlyBriefIds) {
          await addToolApprovalResponse({
            id: pending.approvalId,
            approved,
            ...(approved ? {} : { reason: "The user clicked Cancel in the brief editor." }),
          });
          return;
        }
        const res = approved
          ? await generateRunFromEditor(runId, pending?.toolCallId ?? null, { onlyBriefIds })
          : pending
            ? await cancelRunFromEditor(runId, pending.toolCallId)
            : ({ ok: true } as const);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        const saved = await loadRunSession(runId);
        if (saved) setMessages(saved.messages);
      } catch {
        setError("We couldn't reach the server. Try again.");
      } finally {
        setAnswering(false);
      }
    },
    [pending, addToolApprovalResponse, setMessages, runId],
  );

  return {
    pending,
    status,
    setStatus,
    answering,
    error,
    flushRef,
    confirming,
    closeConfirm: () => setConfirming(false),
    generate: () => {
      if (status && (status.count > LIMITS.confirmAdsAbove || status.count > status.left)) setConfirming(true);
      else void answer(true);
    },
    confirmGenerate: (onlyFit: boolean) => {
      setConfirming(false);
      void answer(true, onlyFit ? status?.fitIds : undefined);
    },
  };
}

"use client";

// A session's chat (spec §4.1, R10 D2): the run panel next to the brief
// cards, and the ad drawer's "Agent · this ad". One hook for the state, one
// panel to show it; the parts are drawn by their tool name, so both kinds
// share it.
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  lastAssistantMessageIsCompleteWithToolCalls,
  type UIMessage,
} from "ai";
import { BookmarkIcon, CheckIcon, PencilIcon, RefreshCwIcon, SparklesIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputBody, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, PromptInputTools } from "@/components/ai-elements/prompt-input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ANGLE_LABELS, type Angle } from "@/lib/briefs/rules";
import { DEFAULT_FIRST_MESSAGE } from "@/lib/chat/first-message";
import { cn } from "@/lib/utils";

/**
 * The session's `useChat`. Each send carries only the newest message; the
 * server appends it to the saved chat (`request` says which: `{ chatId }`,
 * or `{ adId }` for an ad whose chat doesn't exist yet). An approval or an
 * `askUser` answer given here resumes the agent by itself.
 */
export function useSession(id: string, request: Record<string, string>, initial: UIMessage[]) {
  const chat = useChat<UIMessage>({
    id,
    messages: initial,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      prepareSendMessagesRequest: ({ messages }) => ({ body: { ...request, message: messages.at(-1) } }),
    }),
    sendAutomaticallyWhen: (o) => lastAssistantMessageIsCompleteWithToolCalls(o) || lastAssistantMessageIsCompleteWithApprovalResponses(o),
  });
  const busy = chat.status === "submitted" || chat.status === "streaming";
  return { ...chat, busy };
}

export type Session = ReturnType<typeof useSession>;

// Tool parts are read loosely here: the run and ad sessions have different tool sets.
type AnyPart = {
  type: string;
  state?: string;
  toolCallId?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  errorText?: string;
  approval?: { id: string; approved?: boolean };
  text?: string;
};

export function SessionPanel({
  session,
  title,
  subtitle,
  placeholder,
  empty,
  className,
  locked,
  paused,
  suggestions,
}: {
  session: Session;
  title: string;
  subtitle?: string;
  placeholder: string;
  empty?: string;
  className?: string;
  /** Shown instead of the input, e.g. "Unapprove to change this ad"; "" hides the input with no text. */
  locked?: string;
  /** Set while a job is running, e.g. "Wait for the ad to finish drawing": the input stays but takes nothing. */
  paused?: string;
  /** Quick prompts over the input: a click puts the text in the box, ready to edit or send. */
  suggestions?: string[];
}) {
  const [input, setInput] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const { messages, status, error, busy } = session;
  const lastId = messages.at(-1)?.id;
  // The agent is answering, or a job it started is still running: nothing new until it ends.
  const blocked = busy || paused !== undefined;

  return (
    <section className={cn("flex min-h-0 flex-col rounded-xl border bg-card", className)} aria-label={title}>
      <header className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </header>
      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="gap-4 p-4">
          {messages.length === 0 && empty && <p className="text-sm text-muted-foreground">{empty}</p>}
          {messages.filter((m, i) => !isAutoFirst(m, i)).map((m) => (
            <Message from={m.role} key={m.id}>
              <MessageContent className="text-sm">
                {(m.parts as AnyPart[]).map((part, i) => (
                  <Part key={`${m.id}-${i}`} part={part} active={m.id === lastId && !busy} session={session} />
                ))}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="size-3.5" /> Thinking…
            </p>
          )}
          {error && <p className="text-sm text-destructive">The agent didn&apos;t answer. Try sending your message again.</p>}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      {locked !== undefined ? (
        locked && <p className="shrink-0 border-t px-4 py-3 text-sm text-muted-foreground">{locked}</p>
      ) : (
      <div className="shrink-0 space-y-2 p-3">
        {!!suggestions?.length && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick prompts">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={blocked}
                onClick={() => {
                  setInput(s);
                  requestAnimationFrame(() => {
                    const t = textRef.current;
                    if (!t) return;
                    t.focus();
                    t.setSelectionRange(s.length, s.length);
                  });
                }}
                className="inline-flex h-7 items-center rounded-full border bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <PromptInput
          onSubmit={({ text }) => {
            if (!text.trim() || blocked) return;
            void session.sendMessage({ text });
            setInput("");
          }}
        >
          <PromptInputBody>
            <PromptInputTextarea ref={textRef} value={input} onChange={(e) => setInput(e.currentTarget.value)} placeholder={paused || placeholder} disabled={blocked} className="min-h-10" />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit status={status} disabled={busy ? false : !input.trim() || paused !== undefined} />
          </PromptInputFooter>
        </PromptInput>
      </div>
      )}
    </section>
  );
}

/** A run's first message when the app sent the default for the user: they never typed it (#209). */
function isAutoFirst(m: UIMessage, i: number): boolean {
  return i === 0 && m.role === "user" && m.parts.length === 1 && m.parts[0].type === "text" && m.parts[0].text.trim() === DEFAULT_FIRST_MESSAGE;
}

function Part({ part, active, session }: { part: AnyPart; active: boolean; session: Session }) {
  if (part.type === "text") return part.text ? <MessageResponse>{part.text}</MessageResponse> : null;
  if (!part.type.startsWith("tool-") || part.state === "input-streaming") return null;
  const tool = part.type.slice(5);
  const out = part.state === "output-available" ? part.output : undefined;
  const failed = part.state === "output-error";

  switch (tool) {
    case "writeBriefs": {
      if (!out) return failed ? <Line bad>Writing the briefs failed.</Line> : <Line busy>Writing briefs…</Line>;
      if (out.error) return <Line bad>{String(out.error)}</Line>;
      const angles = (out.angles as Angle[] | undefined) ?? [];
      return <Line icon={<SparklesIcon />}>Wrote {angles.length} brief{angles.length === 1 ? "" : "s"}: {angles.map((a) => ANGLE_LABELS[a]?.toLowerCase() ?? a).join(", ")}</Line>;
    }
    case "reviseBriefs": {
      if (!out) return failed ? <Line bad>Rewriting failed.</Line> : <Line busy>Rewriting briefs…</Line>;
      const revised = (out.revised as { angle: Angle; headline: string }[] | undefined) ?? [];
      const refused = (out.refused as { error: string }[] | undefined) ?? [];
      return (
        <>
          {revised.length > 0 && <Line icon={<PencilIcon />}>Rewrote {revised.map((r) => `${ANGLE_LABELS[r.angle]?.toLowerCase() ?? r.angle}: “${r.headline}”`).join("; ")}</Line>}
          {refused.map((r, i) => (
            <Line key={i} bad>
              {r.error}
            </Line>
          ))}
        </>
      );
    }
    case "generateAds": {
      if (part.state === "approval-requested") return <Line icon={<SparklesIcon />}>Waiting for you: check the briefs, then Generate.</Line>;
      if (part.state === "approval-responded") return <Line busy>{part.approval?.approved ? "Starting the ads…" : "Cancelling…"}</Line>;
      if (part.state === "output-denied") return <Line icon={<XIcon />}>Cancelled. Nothing was drawn.</Line>;
      // generateAds catches its own failures (out.error below), so an error part is a call the
      // status gate didn't offer in that step: nothing ran, and the forced call follows (#220).
      if (failed) return null;
      if (!out) return <Line busy>Starting the ads…</Line>;
      if (out.error) return <Line bad>{String(out.error)}</Line>;
      const n = (out.adIds as string[] | undefined)?.length ?? 0;
      return <Line icon={<CheckIcon />}>Started {n} ad{n === 1 ? "" : "s"}.</Line>;
    }
    case "editAd":
    case "regenerateAd": {
      const label = tool === "editAd" ? `Edit: ${String(part.input?.instruction ?? "")}` : "New brief";
      if (failed) return <Line bad>{tool === "editAd" ? "The edit didn't start." : "The new image didn't start."}</Line>;
      if (!out) return <Line busy>{tool === "editAd" ? label : "Rewriting the brief…"}</Line>;
      if (!out.ok) return <Line bad>{String(out.error)}</Line>;
      const brief = out.brief as { headline?: string; scene?: string } | undefined;
      return tool === "editAd" ? (
        <Line icon={<PencilIcon />}>{label}</Line>
      ) : (
        <Line icon={<RefreshCwIcon />}>
          <span className="block">New brief: “{brief?.headline}”</span>
          <span className="line-clamp-2 text-muted-foreground">{brief?.scene}</span>
        </Line>
      );
    }
    case "proposeStandingNote":
    case "saveArtifact":
      return <ApprovalCard tool={tool} part={part} active={active} session={session} />;
    case "askUser":
      return <AskCard part={part} active={active} session={session} />;
    default:
      return null;
  }
}

/** The two cards that need the user's OK (spec §2.3, §4.2): a brand note and a saved artifact. */
function ApprovalCard({ tool, part, active, session }: { tool: "proposeStandingNote" | "saveArtifact"; part: AnyPart; active: boolean; session: Session }) {
  const input = part.input ?? {};
  const note = tool === "proposeStandingNote";
  const label = note
    ? input.kind === "avoid"
      ? `Never say “${String(input.text)}”`
      : `“${String(input.text)}”`
    : `“${String(input.name)}”`;
  const out = part.state === "output-available" ? part.output : undefined;
  if (out?.ok) {
    return (
      <Line icon={<CheckIcon className="text-emerald-600" />}>
        <span className="block">{note ? `Saved: ${label} · Brand-wide` : `Saved artifact ${label}. It's under Brand kit → Saved artifacts.`}</span>
        {note && typeof out.appliesTo === "string" && <span className="text-muted-foreground">{out.appliesTo}</span>}
      </Line>
    );
  }
  if (out && !out.ok) return <Line bad>{String(out.error)}</Line>;
  // Both tools catch their own failures (ok false above), so an error part is
  // input the SDK refused (a schema error, or a tool the status gate didn't
  // offer in that step). Nothing ran and the agent retries: show nothing (#220).
  if (part.state === "output-error") return null;
  if (part.state === "output-denied" || (part.state === "approval-responded" && !part.approval?.approved)) {
    return <Line icon={<XIcon />}>Not saved: {label}</Line>;
  }
  const waiting = part.state === "approval-requested";
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
      <p className="flex items-start gap-2">
        <BookmarkIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          {note ? (
            <>
              Save this for all future ads? {label} · <span className="font-medium">Brand-wide</span>
            </>
          ) : (
            <>Save artifact {label} for future products?</>
          )}
        </span>
      </p>
      {waiting && active && part.approval && (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => void session.addToolApprovalResponse({ id: part.approval!.id, approved: true })}>
            Save
          </Button>
          <Button size="sm" variant="outline" onClick={() => void session.addToolApprovalResponse({ id: part.approval!.id, approved: false, reason: "The user clicked Don't save." })}>
            Don&apos;t save
          </Button>
        </div>
      )}
      {waiting && !active && <p className="text-xs text-muted-foreground">Not answered.</p>}
      {part.state === "approval-responded" && part.approval?.approved && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner className="size-3" /> Saving…
        </p>
      )}
    </div>
  );
}

/** `askUser`: quick replies. A click answers the call and resumes the agent; typing instead answers too. */
function AskCard({ part, active, session }: { part: AnyPart; active: boolean; session: Session }) {
  const input = part.input as { question?: string; options?: string[] } | undefined;
  if (!input?.question) return null;
  const answer = part.state === "output-available" ? String(part.output?.answer ?? "") : null;
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
      <p>{input.question}</p>
      <div className="flex flex-wrap gap-2">
        {(input.options ?? []).map((o) => (
          <Button
            key={o}
            size="sm"
            variant={answer === o ? "default" : "outline"}
            disabled={!active || part.state !== "input-available"}
            onClick={() => void session.addToolOutput({ tool: "askUser", toolCallId: part.toolCallId!, output: { answer: o } } as never)}
          >
            {answer === o && <CheckIcon aria-hidden />}
            {o}
          </Button>
        ))}
      </div>
    </div>
  );
}

function Line({ icon, busy, bad, children }: { icon?: React.ReactNode; busy?: boolean; bad?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2">
      <span className={cn("mt-0.5 shrink-0 [&_svg]:size-3.5", bad ? "text-destructive" : "text-muted-foreground")}>
        {busy ? <Spinner className="size-3.5" /> : bad ? <XIcon /> : icon}
      </span>
      <span className="min-w-0">{children}</span>
    </div>
  );
}

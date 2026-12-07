"use client";

import { useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { isResearchPending, RESEARCH_STALE_MS } from "@/lib/research/steps";
import type { PauseTwo } from "./briefs/pause-two";
import { GenerateAdsCard, WriteBriefsCard } from "./briefs/brief-tool-cards";
import { latestNoteMessageId } from "@/lib/notes/note-calls";
import { AdChip, AskUserCard, EditAdCard, NoteCard, RegenerateAdCard } from "./feedback-cards";
import { ResearchToolCard } from "./research-tool-card";
import { AddProductsCard } from "./add-products-card";
import { SetupToolCard } from "./setup-tool-card";
import type { LiveBrand } from "./use-live-brand";
import type { AttachedAd } from "./use-workspace-chat";
import { useNow } from "./use-now";
import type { WorkspaceChat } from "./use-workspace-chat";
import type { NoteApproval } from "./use-note-approval";

/** The chat (spec §1.1, §4.1). Its state lives in `useWorkspaceChat`. */
export function ChatPanel({
  brand,
  chat,
  onShowPanel,
  pauseTwo,
  attached,
  onDetach,
  notes,
  batchDone,
  pauseWaiting,
  kitApproved,
}: {
  brand: LiveBrand;
  chat: WorkspaceChat;
  /** The ad attached to the next message as a chip (spec §2.2). */
  attached: AttachedAd | null;
  onDetach: () => void;
  /** Generate and Cancel for the waiting generateAds call (spec §1.5). */
  pauseTwo: PauseTwo;
  /** Save and Don't save on standing-note cards (spec §2.3). */
  notes: NoteApproval;
  /** Phones: switch to the tab that holds the work panel. */
  onShowPanel: () => void;
  /** The last batch of renders just settled (R6 §3): one line, not a message. */
  batchDone: { ready: number; failed: number } | null;
  /** The work panel waits on the user (setup or briefs): the chat is the other way to answer. */
  pauseWaiting: boolean;
  /** R7 D2: the setup card's copy follows the kit's state. */
  kitApproved: boolean;
}) {
  const { messages, sendMessage, addToolOutput, status, error, busy } = chat;
  const lastId = messages.at(-1)?.id;
  const noteMessageId = latestNoteMessageId(messages);
  const researching = brand.research_status === "researching";
  const [input, setInput] = useState("");
  const now = useNow(researching);
  // A stale run is shown as stopped in the panel, so don't call it running here.
  const researchInBackground =
    researching && !busy && !isResearchPending(brand) && now - Date.parse(brand.updated_at) <= RESEARCH_STALE_MS;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Conversation className="min-h-0 flex-1">
        <ConversationContent>
          {messages.map((message) => (
            <Message from={message.role} key={message.id}>
              <MessageContent>
                {message.role === "user" && message.metadata?.adLabel && <AdChip label={message.metadata.adLabel} className="self-end" />}
                {message.parts.map((part, i) => {
                  const key = `${message.id}-${i}`;
                  switch (part.type) {
                    case "text":
                      return <MessageResponse key={key}>{part.text}</MessageResponse>;
                    case "tool-researchStore":
                      return <ResearchToolCard key={key} part={part} brand={brand} />;
                    case "tool-confirmSetup":
                      return <SetupToolCard key={key} part={part} kitApproved={kitApproved} onShowPanel={onShowPanel} />;
                    case "tool-writeBriefs":
                      return <WriteBriefsCard key={key} part={part} />;
                    case "tool-addProducts":
                      return <AddProductsCard key={key} part={part} onShowPanel={onShowPanel} />;
                    case "tool-generateAds":
                      return (
                        <GenerateAdsCard
                          key={key}
                          part={part}
                          current={part.toolCallId === pauseTwo.currentCallId}
                          status={pauseTwo.status}
                          busy={busy || pauseTwo.answering}
                          onGenerate={pauseTwo.generate}
                          onCancel={pauseTwo.cancel}
                          onShowPanel={onShowPanel}
                        />
                      );
                    case "tool-askUser":
                      return (
                        <AskUserCard
                          key={key}
                          part={part}
                          active={message.id === lastId && !busy}
                          onAnswer={(answer) => void addToolOutput({ tool: "askUser", toolCallId: part.toolCallId, output: { answer } })}
                        />
                      );
                    case "tool-editAd":
                      return <EditAdCard key={key} part={part} />;
                    case "tool-regenerateAd":
                      return <RegenerateAdCard key={key} part={part} />;
                    case "tool-proposeStandingNote":
                      return (
                        <NoteCard
                          key={key}
                          part={part}
                          active={message.id === noteMessageId && !busy}
                          answering={notes.answering === part.toolCallId}
                          error={notes.errors[part.toolCallId]}
                          onAnswer={(approved) => void notes.answer(part, approved)}
                        />
                      );
                    default:
                      return null;
                  }
                })}
              </MessageContent>
            </Message>
          ))}
          {batchDone && !busy && (
            <p role="status" className="rounded-lg border bg-muted/50 px-3 py-2 text-sm">
              {batchLine(batchDone)}{" "}
              <button type="button" onClick={onShowPanel} className="font-medium underline underline-offset-2 md:hidden">
                Show ads
              </button>
            </p>
          )}
          {status === "submitted" && <p className="text-sm text-muted-foreground">Thinking…</p>}
          {researchInBackground && (
            <p className="text-sm text-muted-foreground">
              Research is still running. Progress is in the panel{" "}
              <span className="md:hidden">under Ads</span>
              <span className="hidden md:inline">on the right</span>.
            </p>
          )}
          {error && (
            <p className="text-sm text-destructive">
              The agent didn&apos;t answer. {error.message ? "Try sending your message again." : ""}
            </p>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="shrink-0 p-3">
        <PromptInput
          onSubmit={({ text }) => {
            if (!text.trim() || busy) return;
            void sendMessage({ text, metadata: attached ? { adId: attached.id, adLabel: attached.label } : undefined });
            setInput("");
            onDetach();
          }}
        >
          {attached && (
            <PromptInputHeader className="px-3 pt-2">
              <AdChip label={attached.label} image={attached.image} onRemove={onDetach} />
            </PromptInputHeader>
          )}
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              // Esc takes the attached ad off the next message (R6 §2.4).
              onKeyDown={(e) => {
                if (e.key === "Escape" && attached) {
                  e.preventDefault();
                  onDetach();
                }
              }}
              placeholder={attached ? "What should change on this ad?" : pauseWaiting ? "Or tell the agent what to change…" : "Ask the agent…"}
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit status={status} disabled={!input.trim() && !busy} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}

/** "3 ads ready · 1 failed. Open one to approve it or tell me what to change." */
function batchLine({ ready, failed }: { ready: number; failed: number }): string {
  const parts = [`${ready} ad${ready === 1 ? "" : "s"} ready`];
  if (failed) parts.push(`${failed} failed`);
  const next = ready
    ? "Open one to approve it or tell me what to change."
    : "Open a failed one to retry it or rewrite its brief.";
  return `${parts.join(" · ")}. ${next}`;
}

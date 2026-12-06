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
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { isResearchPending, RESEARCH_STALE_MS } from "@/lib/research/steps";
import type { PauseTwo } from "./briefs/pause-two";
import { GenerateAdsCard, WriteBriefsCard } from "./briefs/brief-tool-cards";
import { ResearchToolCard } from "./research-tool-card";
import { SetupToolCard } from "./setup-tool-card";
import type { LiveBrand } from "./use-live-brand";
import { useNow } from "./use-now";
import type { WorkspaceChat } from "./use-workspace-chat";

/** The chat (spec §1.1, §4.1). Its state lives in `useWorkspaceChat`. */
export function ChatPanel({
  brand,
  chat,
  onShowPanel,
  pauseTwo,
  draft,
}: {
  brand: LiveBrand;
  chat: WorkspaceChat;
  /** Generate and Cancel for the waiting generateAds call (spec §1.5). */
  pauseTwo: PauseTwo;
  /** Phones: switch to the tab that holds the work panel. */
  onShowPanel: () => void;
  /** A suggested message from the work panel, put in the box unsent; `n` changes per suggestion. */
  draft: { text: string; n: number } | null;
}) {
  const { messages, sendMessage, status, error, busy } = chat;
  const researching = brand.research_status === "researching";
  const [input, setInput] = useState("");
  // Adjusted during render when a new suggestion arrives (no effect needed).
  const [draftSeen, setDraftSeen] = useState(draft?.n ?? 0);
  if (draft && draft.n !== draftSeen) {
    setDraftSeen(draft.n);
    setInput(draft.text);
  }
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
                {message.parts.map((part, i) => {
                  const key = `${message.id}-${i}`;
                  switch (part.type) {
                    case "text":
                      return <MessageResponse key={key}>{part.text}</MessageResponse>;
                    case "tool-researchStore":
                      return <ResearchToolCard key={key} part={part} />;
                    case "tool-confirmSetup":
                      return <SetupToolCard key={key} part={part} onShowPanel={onShowPanel} />;
                    case "tool-writeBriefs":
                      return <WriteBriefsCard key={key} part={part} />;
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
                    default:
                      return null;
                  }
                })}
              </MessageContent>
            </Message>
          ))}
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
            void sendMessage({ text });
            setInput("");
          }}
        >
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the agent…"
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

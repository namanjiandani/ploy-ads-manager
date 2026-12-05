"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";
import { loadMessages } from "@/app/brands/[brandId]/actions";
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
import type { ChatUIMessage } from "@/lib/chat/tools";
import { isResearchPending, RESEARCH_STALE_MS } from "@/lib/research/steps";
import { onResearchRestart } from "./research-events";
import { ResearchToolCard } from "./research-tool-card";
import type { LiveBrand } from "./use-live-brand";
import { useNow } from "./use-now";

/**
 * The chat (spec §1.1, §4.1). History comes from the server on load; each
 * send carries only the newest message, and the server appends it to the
 * stored chat.
 */
export function ChatPanel({ brand, initialMessages }: { brand: LiveBrand; initialMessages: ChatUIMessage[] }) {
  const { messages, sendMessage, setMessages, status, error } = useChat<ChatUIMessage>({
    id: brand.id,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      prepareSendMessagesRequest: ({ messages, id }) => ({
        body: { brandId: id, message: messages.at(-1) },
      }),
    }),
  });
  const busy = status === "submitted" || status === "streaming";

  // Research starts by itself on a new brand (spec §1.2): the workspace sends
  // the first message, and the server forces the research tool while the
  // brand is pending. A reload finds the saved message and doesn't resend.
  // A timeout that cleanup cancels, rather than a "started" ref: in Strict
  // Mode a send from the first (discarded) mount never reaches the server.
  useEffect(() => {
    if (initialMessages.length > 0 || !isResearchPending(brand)) return;
    const t = setTimeout(() => void sendMessage({ text: `Research my store, ${brand.domain}.` }), 0);
    return () => clearTimeout(t);
    // Only on mount: later brand changes must not resend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Retry in the panel resets the brand, then asks for a new research turn.
  useEffect(
    () => onResearchRestart(() => void sendMessage({ text: "Please try the research again." })),
    [sendMessage],
  );

  // Research that this tab isn't streaming (the tab was reloaded mid-run)
  // ends on the server, which saves the agent's reply a moment after the
  // brand row changes. Fetch the saved chat until that reply shows up.
  const researching = brand.research_status === "researching";
  const wasResearching = useRef(researching);
  useEffect(() => {
    const ended = wasResearching.current && !researching;
    wasResearching.current = researching;
    if (!ended || busy) return;
    let cancelled = false;
    const known = messages.length;
    void (async () => {
      for (const wait of [1500, 3000, 6000, 12000]) {
        await new Promise((r) => setTimeout(r, wait));
        if (cancelled) return;
        const saved = await loadMessages(brand.id);
        if (saved.length > known) {
          setMessages(saved);
          return;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [researching]);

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
                {message.parts.map((part, i) => {
                  const key = `${message.id}-${i}`;
                  switch (part.type) {
                    case "text":
                      return <MessageResponse key={key}>{part.text}</MessageResponse>;
                    case "tool-researchStore":
                      return <ResearchToolCard key={key} part={part} />;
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

"use client";

import { Chat, useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai";
import { useEffect, useRef, useState } from "react";
import { loadMessages } from "@/app/brands/[brandId]/actions";
import type { ChatUIMessage } from "@/lib/chat/tools";
import { isResearchPending } from "@/lib/research/steps";
import { onResearchRestart } from "./research-events";
import type { LiveBrand } from "./use-live-brand";

/**
 * The workspace's chat state (spec §4.1), shared by the chat and the work
 * panel: the panel needs the open `confirmSetup` call to show the setup
 * screen and to answer it. History comes from the server on load; each send
 * carries only the newest message, and the server appends it to the stored
 * chat. A tool call answered on the client (`addToolOutput`, pause 1) or an
 * approval answered there (`addToolApprovalResponse`, pause 2) resumes the
 * agent by itself (spec §2.1).
 */
export function useWorkspaceChat(brand: LiveBrand, initialMessages: ChatUIMessage[]) {
  // The `Chat` is ours, not one `useChat` makes. With `cacheComponents`,
  // leaving the workspace hides it in React's <Activity> instead of
  // unmounting it, which runs effect cleanups, and `useChat` stops (aborts)
  // a chat it made itself on cleanup. That cut the research stream off
  // mid-run when the user went to All brands and back (#93). `useChat`
  // never stops a chat passed in, so a hidden workspace keeps reading its
  // stream and shows the latest state when it comes back. Another brand is
  // another route, so another mount: one `Chat` per mount is enough.
  const [instance] = useState(
    () =>
      new Chat<ChatUIMessage>({
        id: brand.id,
        messages: initialMessages,
        transport: new DefaultChatTransport({
          api: "/api/chat",
          // The open campaign (the URL's, spec §4.1) tells the agent which
          // campaign "these ads" means. Read at send time, so a switch counts.
          prepareSendMessagesRequest: ({ messages, id }) => ({
            body: {
              brandId: id,
              message: messages.at(-1),
              campaignId: new URLSearchParams(window.location.search).get("campaign"),
            },
          }),
        }),
        sendAutomaticallyWhen: (options) =>
          lastAssistantMessageIsCompleteWithToolCalls(options) || lastAssistantMessageIsCompleteWithApprovalResponses(options),
      }),
  );
  const chat = useChat<ChatUIMessage>({ chat: instance });
  const { messages, sendMessage, setMessages, status } = chat;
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

  // Research that this tab isn't streaming (the tab was reloaded mid-run, or
  // its stream dropped) ends on the server, which saves the agent's reply a moment after the
  // brand row changes. Fetch the saved chat until that reply shows up.
  const researching = brand.research_status === "researching";
  const wasResearching = useRef(researching);
  useEffect(() => {
    const ended = wasResearching.current && !researching;
    wasResearching.current = researching;
    if (!ended || busy) return;
    let cancelled = false;
    // A copy whose stream dropped mid-run (network, sleep) already has the
    // reply, with older parts: compare the last message, not only the count.
    const known = messages.length;
    const knownLast = JSON.stringify(messages.at(-1));
    void (async () => {
      for (const wait of [1500, 3000, 6000, 12000]) {
        await new Promise((r) => setTimeout(r, wait));
        if (cancelled) return;
        const saved = await loadMessages(brand.id);
        if (saved.length > known || (saved.length === known && JSON.stringify(saved.at(-1)) !== knownLast)) {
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

  return { ...chat, busy };
}

export type WorkspaceChat = ReturnType<typeof useWorkspaceChat>;

/** An ad attached to the next chat message (spec §2.2). */
export type AttachedAd = { id: string; label: string; /** The ad's current image, for the chip's thumbnail. */ image?: string | null };

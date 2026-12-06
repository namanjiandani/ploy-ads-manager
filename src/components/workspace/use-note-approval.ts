"use client";

import { useCallback, useState } from "react";
import { answerNoteFromChat } from "@/app/brands/[brandId]/note-actions";
import { closeNoteCall, type NotePart } from "@/lib/notes/note-calls";
import type { WorkspaceChat } from "./use-workspace-chat";

/**
 * Save and Don't save on a standing-note card (spec §2.3). When the call is
 * in the newest message, the answer goes through `addToolApprovalResponse`,
 * which resumes the agent (Save: the tool saves the note; Don't save: the
 * agent asks what to change). When the user chatted since, the SDK can't
 * resume an older approval, so a server action does the same work and a
 * short chat message tells the agent (as Generate does at pause 2).
 */
export function useNoteApproval(chat: WorkspaceChat, brandId: string) {
  const [answering, setAnswering] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const answer = useCallback(
    async (part: NotePart, approved: boolean) => {
      if (part.state !== "approval-requested") return;
      setAnswering(part.toolCallId);
      setErrors((e) => {
        const next = { ...e };
        delete next[part.toolCallId];
        return next;
      });
      try {
        const last = chat.messages.at(-1);
        const inLast = last?.role === "assistant" && last.parts.some((p) => "toolCallId" in p && p.toolCallId === part.toolCallId);
        if (inLast) {
          await chat.addToolApprovalResponse({
            id: part.approval.id,
            approved,
            ...(approved ? {} : { reason: "The user clicked Don't save." }),
          });
          return;
        }
        const campaignId = new URLSearchParams(window.location.search).get("campaign");
        const res = await answerNoteFromChat(brandId, part.toolCallId, approved, campaignId).catch(() => ({
          ok: false as const,
          error: "We couldn't reach the server. Try again.",
        }));
        if (!res.ok) {
          setErrors((e) => ({ ...e, [part.toolCallId]: res.error }));
          return;
        }
        chat.setMessages((ms) => closeNoteCall(ms, part.toolCallId, res.output));
        void chat.sendMessage({ text: approved
            ? `I clicked Save on the "${part.input.text}" note card, so it's saved now.`
            : `I clicked Don't save on the "${part.input.text}" note card.` });
      } finally {
        setAnswering(null);
      }
    },
    [brandId, chat],
  );

  return { answer, answering, errors };
}

export type NoteApproval = ReturnType<typeof useNoteApproval>;

"use client";

import { useCallback, useRef, useState } from "react";
import { LIMITS } from "@/lib/limits";
import { cancelFromEditor, generateFromEditor } from "@/app/brands/[brandId]/brief-actions";
import type { WorkspaceChat } from "../use-workspace-chat";
import { closeGenerateCall, latestGenerateCallId, pendingGenerate, type PendingGenerate } from "./brief-calls";
import type { EditorStatus } from "./brief-editor";

/**
 * Pause 2 (spec §2.1): Generate and Cancel for the waiting `generateAds`
 * approval, shared by the chat card and the editor's totals bar.
 *
 * When the waiting call is in the newest message, the answer goes through
 * `addToolApprovalResponse`, which resumes the agent (approved: the tool
 * runs; denied: the agent asks what to change). When the user chatted since,
 * the SDK can't resume an older approval, so a server action does the same
 * work, and a short chat message tells the agent (as Confirm does at pause 1).
 */
export function usePauseTwo(chat: WorkspaceChat, brandId: string) {
  const pending = pendingGenerate(chat.messages);
  const [status, setStatus] = useState<EditorStatus | null>(null);
  const [answering, setAnswering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // R9 D4: a big batch, or one over today's limit, asks first.
  const [confirming, setConfirming] = useState(false);
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);

  const answer = useCallback(
    async (call: PendingGenerate, approved: boolean, onlyBriefIds?: string[]) => {
      setAnswering(true);
      setError(null);
      try {
        if (approved && flushRef.current && !(await flushRef.current())) {
          setError("Some edits didn't save. Edit the field again, then Generate.");
          return;
        }
        // A subset can't ride on the approval, so it goes through the server
        // action even when the call is in the newest message.
        if (call.inLast && !onlyBriefIds) {
          await chat.addToolApprovalResponse({
            id: call.approvalId,
            approved,
            ...(approved ? {} : { reason: "The user clicked Cancel in the brief editor." }),
          });
          return;
        }
        if (approved) {
          const res = await generateFromEditor(brandId, call.campaignId, call.toolCallId, {
            productIds: call.productIds,
            onlyBriefIds,
          });
          if (!res.ok) {
            setError(res.error);
            return;
          }
          const { adIds, perProduct, summary } = res;
          chat.setMessages(closeGenerateCall(chat.messages, call.toolCallId, { adIds, perProduct, summary }));
          void chat.sendMessage({
            text: onlyBriefIds
              ? `I generated the ${res.adIds.length} ads that fit today's limit; the other briefs are still waiting.`
              : `I clicked Generate: ${res.adIds.length} ads are queued.`,
          });
        } else {
          await cancelFromEditor(brandId, call.toolCallId);
          chat.setMessages(closeGenerateCall(chat.messages, call.toolCallId, null));
          void chat.sendMessage({ text: "I cancelled generating the ads." });
        }
      } finally {
        setAnswering(false);
      }
    },
    [brandId, chat],
  );

  return {
    pending,
    currentCallId: latestGenerateCallId(chat.messages),
    status,
    setStatus,
    answering,
    error,
    flushRef,
    confirming,
    closeConfirm: () => setConfirming(false),
    /** Generate: straight away, or through the confirm when the batch is big or over the limit. */
    generate: () => {
      if (!pending) return;
      if (status && (status.count > LIMITS.confirmAdsAbove || status.count > status.left)) setConfirming(true);
      else void answer(pending, true);
    },
    /** From the confirm: everything, or only the briefs that fit today's limit. */
    confirmGenerate: (onlyFit: boolean) => {
      setConfirming(false);
      if (pending) void answer(pending, true, onlyFit ? status?.fitIds : undefined);
    },
    cancel: () => pending && void answer(pending, false),
  };
}

export type PauseTwo = ReturnType<typeof usePauseTwo>;

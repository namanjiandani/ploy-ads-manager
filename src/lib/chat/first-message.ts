// The browser's first message to a new run session (spec §4.1): the user's
// words, else "Write the briefs." Fire and forget: the server finishes the
// turn and saves it with no reader (R4 §5), so multi-select doesn't wait on
// N streams. Browser only.

export const DEFAULT_FIRST_MESSAGE = "Write the briefs.";

export function sendFirstMessage(chatId: string, text: string = DEFAULT_FIRST_MESSAGE): void {
  const message = { id: `msg-${crypto.randomUUID()}`, role: "user", parts: [{ type: "text", text: text.trim() || DEFAULT_FIRST_MESSAGE }] };
  void fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chatId, message }),
    // Keep the request going if the user navigates away.
    keepalive: true,
  })
    .then((res) => res.body?.cancel())
    .catch((error) => console.error("[run] first message failed", error));
}

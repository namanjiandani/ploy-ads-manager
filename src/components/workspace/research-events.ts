// The panel's Retry button resets the brand on the server, then asks the chat
// to send a message so the agent starts research again. A window event keeps
// the two components apart without a shared context.
const EVENT = "ploy:research-restart";

export function requestResearchRestart() {
  window.dispatchEvent(new Event(EVENT));
}

export function onResearchRestart(handler: () => void): () => void {
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

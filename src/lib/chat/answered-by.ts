/** "anthropic/claude-haiku-5.5" and "claude-haiku-5-5" are the same model. */
const bare = (id: string) => id.replace(/^.*\//, "").replaceAll(".", "-");

/**
 * The full model id that answered a chat turn. The Gateway reports the
 * provider's own name for it ("claude-haiku-5-5": no prefix, dashes for
 * dots), so it is matched against `candidates`: the chat model first, then
 * its fallback. Nothing reported means the chat model; an unknown name is
 * kept as reported.
 */
export function answeredBy(reported: string | undefined, candidates: readonly [string, ...string[]]): string {
  if (!reported) return candidates[0];
  return candidates.find((id) => bare(id) === bare(reported)) ?? reported;
}

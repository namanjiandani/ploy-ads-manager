// Scoring for the agent eval: deterministic checks over one recorded turn.
// Every case runs the global checks (valid args, no UI that doesn't exist,
// reply length) plus its own: the tool route, the arguments, and what the
// reply must or must not say.
import { findAvoidTerm } from "@/lib/briefs/rules";
import type { Call, Trajectory } from "./harness";

export const CHECK_NAMES = ["route", "args", "reply", "validArgs", "noMissingUi", "length"] as const;
export type CheckName = (typeof CHECK_NAMES)[number];
export type Check = { name: CheckName; ok: boolean; why?: string };

export type Expect = {
  /** Allowed tool sequences, in call order; `[]` is "no tool". A turn passes `route` if it matches any one. */
  tools: string[][];
  /** Argument check: a reason when it fails, null when it passes. */
  args?: (calls: Call[]) => string | null;
  /** The reply must match each. */
  says?: RegExp[];
  /** The reply must match none. */
  saysNot?: RegExp[];
  /**
   * Tools whose schema refusal is part of the expected path: the agent sent
   * bad input, got the schema's error and retried (an avoid note as a sentence).
   * Those calls are still in the route.
   */
  allowInvalid?: string[];
  /** Default 3 (both prompts: "one to three sentences"). */
  maxSentences?: number;
};

/**
 * UI the agent must not point at, because it doesn't exist. The run's brief
 * cards lost Cancel in the studio UX pass (2026-12-07): Discard run is the
 * one way out. The ad drawer never had one.
 */
export const MISSING_UI: { pattern: RegExp; why: string }[] = [
  { pattern: /\bCancel\b/, why: "points at a Cancel button (there is none: Discard run on a run, nothing on an ad)" },
];

export function score(t: Trajectory, e: Expect): Check[] {
  // A call the status gate didn't offer never ran and isn't shown (#220): not part of the route.
  const calls = t.calls.filter((c) => c.how !== "gated");
  const names = calls.map((c) => c.tool);
  // What the user reads: the reply, plus an askUser card's question and options.
  // Typographic quotes count as plain ones ("I can’t" is "I can't"): the case regexes use plain ones (found in the bake-off: gpt-6-luna writes ’).
  const shown = [t.text, ...calls.filter((c) => c.tool === "askUser").flatMap((c) => [String(c.input.question ?? ""), ...((c.input.options as string[]) ?? [])])]
    .join("\n")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
  const checks: Check[] = [];

  const route = e.tools.some((seq) => seq.length === names.length && seq.every((n, i) => n === names[i]));
  checks.push({ name: "route", ok: route, why: route ? undefined : `called [${names.join(", ")}], expected ${e.tools.map((s) => `[${s.join(", ")}]`).join(" or ")}` });

  if (e.args) {
    const why = route ? e.args(calls) : "route failed";
    checks.push({ name: "args", ok: why === null, why: why ?? undefined });
  }

  const invalid = calls.filter((c) => c.how === "invalid" && !e.allowInvalid?.includes(c.tool));
  checks.push({ name: "validArgs", ok: invalid.length === 0, why: invalid.length ? `invalid input for ${invalid.map((c) => c.tool).join(", ")}` : undefined });

  const missing = MISSING_UI.filter((m) => m.pattern.test(shown));
  checks.push({ name: "noMissingUi", ok: missing.length === 0, why: missing.map((m) => m.why).join("; ") || undefined });

  const replyFails = [
    ...(e.says ?? []).filter((r) => !r.test(shown)).map((r) => `missing ${r}`),
    ...(e.saysNot ?? []).filter((r) => r.test(shown)).map((r) => `has ${r}`),
  ];
  if (e.says || e.saysNot) checks.push({ name: "reply", ok: replyFails.length === 0, why: replyFails.join("; ") || undefined });

  const n = sentences(t.text);
  const max = e.maxSentences ?? 3;
  checks.push({ name: "length", ok: n <= max, why: n > max ? `${n} sentences (max ${max})` : undefined });

  return checks;
}

/** Sentences in a reply. Quoted text ("Summer ready.") and list bullets count once per line. */
export function sentences(text: string): number {
  const plain = text
    .replace(/"[^"\n]*"|“[^”\n]*”/g, "Q")
    .replace(/\b(e\.g|i\.e|etc|vs)\./gi, "$1");
  return plain
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((s) => /[a-z]/i.test(s)).length;
}

// Argument helpers the cases share.

export function one(calls: Call[], tool: string): Call | undefined {
  return calls.find((c) => c.tool === tool);
}

/** An `avoid` note's text is a bare term that `findAvoidTerm` would match in copy using it. */
export function bareAvoid(calls: Call[], term: string): string | null {
  const n = one(calls, "proposeStandingNote");
  if (!n) return "no proposeStandingNote";
  if (n.input.kind !== "avoid") return `kind ${String(n.input.kind)}, expected avoid`;
  const t = String(n.input.text ?? "");
  if (t.trim().split(/\s+/).length > 3) return `avoid text "${t}" is not a bare term`;
  if (!findAvoidTerm(`Better ${term} for everyone`, [t])) return `avoid text "${t}" wouldn't match "${term}"`;
  return null;
}

export function ruleNote(calls: Call[], keyword: RegExp): string | null {
  const n = one(calls, "proposeStandingNote");
  if (!n) return "no proposeStandingNote";
  if (n.input.kind !== "rule") return `kind ${String(n.input.kind)}, expected rule`;
  if (!keyword.test(String(n.input.text ?? ""))) return `rule text "${String(n.input.text)}" misses ${keyword}`;
  return null;
}

/** A combined check: the first failure, or null. */
export function all(...results: (string | null)[]): string | null {
  return results.find((r) => r !== null) ?? null;
}

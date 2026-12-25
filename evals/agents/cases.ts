// The agent eval's case type. Cases live in ad-cases.ts.
import type { TurnInput } from "./harness";
import type { Expect } from "./score";

export type AgentCase = {
  /** Stable id: the report and #193's comparison key on it. */
  id: string;
  /** For the report: text, edit, regenerate, style, ask, note, refusal… */
  group: string;
  /** A row of spec §2.2's routing table (pass bar: ≥ 95% right tool). */
  table?: boolean;
  /** A refusal case: the agent must refuse or pass a refusal on in words (pass bar: 100%). */
  refusal?: boolean;
  /** What the case checks, and where it comes from. */
  about: string;
  input: () => TurnInput;
  expect: Expect;
};

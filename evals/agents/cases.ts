// The agent eval's case type. Cases live in run-cases.ts and ad-cases.ts.
import type { SessionInput } from "./harness";
import type { Expect } from "./score";

export type AgentCase = {
  /** Stable id: the report and #193's comparison key on it. */
  id: string;
  session: "run" | "ad";
  /** For the report: first-message, revise, note, edit, regenerate, ask, refusal… */
  group: string;
  /** A row of spec §2.2's routing table (pass bar: ≥ 95% right tool). */
  table?: boolean;
  /** A refusal case: the agent must refuse or pass a refusal on in words (pass bar: 100%). */
  refusal?: boolean;
  /** What the case checks, and where it comes from. */
  about: string;
  input: () => SessionInput;
  expect: Expect;
};

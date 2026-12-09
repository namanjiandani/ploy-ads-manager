// One prompt version per skill (spec §3.2 `ai_calls.prompt_version`, #194).
// Every `ai_calls` row stores the version of the prompt that made it, so the
// stored-rows report and evals can compare before and after a change.
//
// Bump a skill's number in the same PR that changes what its model is told:
// the instructions, the prompt builder, the tool descriptions or the schema
// the model fills. Kept in one file, not next to each prompt, so the change
// is easy to see in review and the files below stay as they are.
export const PROMPT_VERSIONS = {
  /** src/lib/research/prompt.ts */
  research: "research@3",
  /** src/lib/briefs/prompt.ts (BRIEF_INSTRUCTIONS, briefPrompt, rewritePrompt) and the lint findProblems sends back */
  briefs: "briefs@3",
  /** src/lib/briefs/draft.ts rewrite task per mode (revise, regenerate, fresh), on top of briefs */
  brief_rewrite: "brief_rewrite@3",
  /** src/lib/briefs/art-direction.ts ART_DIRECTION_INSTRUCTIONS, artDirectionPrompt and the plan schema (Track 5) */
  art_direction: "art_direction@1",
  /** src/lib/jobs/ocr.ts PROMPT and OcrSchema */
  ocr: "ocr@1",
  /** src/lib/jobs/prompt.ts imagePrompt, retryNote (@2: placement layouts, #231; @3: website lower zone 70-84%, button ends above 86%, #232) */
  image_generate: "image_generate@3",
  /** src/lib/jobs/prompt.ts editPrompt (@2: placement band, keep-everything wording, #231; @3: website button ends above 86%, #232; @4: "Fix text" names the price line and extra text, #83) */
  image_edit: "image_edit@4",
  /** src/lib/chat/run-session.ts instructions, state and tools */
  run_agent: "run_agent@2",
  /** src/lib/chat/ad-session.ts instructions, state and tools */
  ad_agent: "ad_agent@3",
} as const;

/**
 * imagePrompt with an art-direction plan (Track 5): the plan's archetype,
 * camera, light and composition replace the generic style line; the text
 * zones are @3's. Without a plan imagePrompt is exactly image_generate@3, so
 * a call records this version only when a plan was used.
 */
export const IMAGE_GENERATE_WITH_PLAN = "image_generate@4";

export type Skill = keyof typeof PROMPT_VERSIONS;

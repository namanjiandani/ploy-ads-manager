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
  /** src/lib/briefs/prompt.ts (BRIEF_INSTRUCTIONS, briefPrompt, rewritePrompt) and the lint findProblems sends back (@4: the reference photo is attached and the scene must match it, #255) */
  briefs: "briefs@4",
  /** src/lib/briefs/draft.ts rewrite task per mode (revise, regenerate, fresh), on top of briefs (@4: briefs@4's photo, #255) */
  brief_rewrite: "brief_rewrite@4",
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

export type Skill = keyof typeof PROMPT_VERSIONS;

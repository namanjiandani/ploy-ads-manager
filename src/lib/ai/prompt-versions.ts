// One prompt version per skill (spec §3.2 `ai_calls.prompt_version`, #194).
// Every `ai_calls` row stores the version of the prompt that made it, so the
// stored-rows report and evals can compare before and after a change.
//
// Bump a skill's number in the same PR that changes what its model is told:
// the instructions, the prompt builder, the tool descriptions or the schema
// the model fills. Kept in one file, not next to each prompt, so the change
// is easy to see in review and the files below stay as they are.
export const PROMPT_VERSIONS = {
  /** src/lib/research/prompt.ts (@4: a title and sentence per pick, no default CTA, R11) */
  research: "research@4",
  /** src/lib/briefs/prompt.ts (BRIEF_INSTRUCTIONS, briefPrompt, rewritePrompt) and the lint findProblems sends back (@5: text set in code, a campaign instead of a run, R11; @6: the offer is set on every ad, #311; @7: one brief for the store's own photo) */
  briefs: "briefs@7",
  /** src/lib/briefs/lint.ts rewrite task per mode, on top of briefs (@5: only the scene changes, R11) */
  brief_rewrite: "brief_rewrite@5",
  /** src/lib/campaigns/brief.ts: the campaign brief, and first ideas for a hand-filled brand (@2: the whole catalog, a typed offer, a note to the owner, #311) */
  campaign_brief: "campaign_brief@2",
  /** src/lib/campaigns/retext.ts: headlines and buttons after a brand edit */
  retext: "retext@1",
  /** src/lib/jobs/ocr.ts PROMPT and OcrSchema: edits of ads from before R11 */
  ocr: "ocr@1",
  /** src/lib/jobs/picture-check.ts */
  picture_check: "picture_check@1",
  /** src/lib/product-ads/styles.ts: a reference picture's style in words (#325) */
  style_read: "style_read@1",
  /** src/lib/product-ads/choose-photo.ts: what each of a product's photos shows, for a Store photo ad */
  photo_pick: "photo_pick@1",
  /** src/lib/ads/font.ts: the closest Google font to a brand's own (#333) */
  font_match: "font_match@1",
  /** src/lib/jobs/picture-prompt.ts picturePrompt (@4: a text-free picture, R11; before that jobs/prompt.ts: @2: placement layouts, #231; @3: website lower zone 70-84%, button ends above 86%, #232) */
  image_generate: "image_generate@4",
  /** Layered ads: src/lib/jobs/picture-prompt.ts pictureEditPrompt (@5). Older ads: src/lib/jobs/prompt.ts editPrompt (@2: placement band, keep-everything wording, #231; @3: website button ends above 86%, #232; @4: "Fix text" names the price line and extra text, #83) */
  image_edit: "image_edit@5",
  /** src/lib/chat/ad-session.ts instructions, state and tools (@5: the offer is on the ad, #311; @6: an ad that is the store's own photo) */
  ad_agent: "ad_agent@6",
} as const;

export type Skill = keyof typeof PROMPT_VERSIONS;

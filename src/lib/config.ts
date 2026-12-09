// Models, image settings and limits from docs/spec.md §6. Server-only: change a
// model here, not at the call site. Client Components import LIMITS from
// "@/lib/limits" instead.
import "server-only";
import { SAFE_BANDS } from "./placement";

export { LIMITS } from "./limits";

// §6.1 Model roles (one constant each) [D1.2, D1.8, D2.6, D2.7]
export const MODELS = {
  research:      'anthropic/claude-fable-5.2',
  briefs:        'anthropic/claude-sonnet-5.5',
  chat:          'anthropic/claude-haiku-5.5',
  // Haiku since #245: matched Sonnet on 30/30 text, 29/30 verdicts (as Sonnet matched itself), 12x cheaper (decisions.md, 2026-12-09):
  ocr:           'anthropic/claude-haiku-5.5',
  textFallback:  'openai/gpt-6-luna',
  // Art direction (art_direction@1, Track 5): Haiku unless it failed >5% of the code checks in the bake-off (decisions.md, 2026-12-09). Falls back to textFallback:
  artDirection:  'anthropic/claude-haiku-5.5',
  // Research's own fallback: another provider, and the best non-Anthropic kit in the bake-off (decisions.md, 2026-12-08):
  researchFallback: 'openai/gpt-6.2-astra',
  // Briefs' own fallback: the other finalist of the brief bake-off, another provider (decisions.md, 2026-12-08, #226):
  briefsFallback: 'openai/gpt-6.2-astra',
  imageGenerate: 'openai/gpt-image-2.6-sunburst',
  imageFallback: 'google/gemini-nano-banana-2.1',
  // Off in v1. Switches on only if #22's cross-model edit test passes [D1.5]:
  imageEditCrossModel: null as string | null, // candidate: 'google/gemini-nano-banana-2.1'
  // Configured, no v1 flow uses it [D1.2, open part]:
  imageDraft:    'bfl/flux-3.1-image',
} as const;

// Art direction before image jobs (Track 5, spec §4.4). Off until the owner's
// blind labels pick image_generate@4 over @3: set ART_DIRECTION_ENABLED=true.
export const ART_DIRECTION_ENABLED = process.env.ART_DIRECTION_ENABLED === "true";

// §6.2 Per-model image settings [S2]
export const IMAGE_MODELS = {
  'openai/gpt-image-2.6-sunburst': {
    call: 'generateImage', size: '1088x1920',
    providerOptions: { openai: { quality: 'high' } },
    output: { width: 1088, height: 1920 }, pricePerImage: 0.049,
  },
  'google/gemini-nano-banana-2.1': {
    call: 'generateText', // Gemini image models return result.files
    providerOptions: { google: { imageConfig: { aspectRatio: '9:16', imageSize: '2K' } } },
    output: { width: 1536, height: 2752 }, pricePerImage: 0.062,
  },
  'bfl/flux-3.1-image': {
    call: 'generateImage', size: '1088x1920', // never aspectRatio: 750x1333 at 7x the price
    output: { width: 1088, height: 1920 }, pricePerImage: 0.021,
  },
} as const;
export const COST_BUFFER = 1.2; // concurrent runs billed ~20% above per-image price [S2]

// §6.3 Safe bands per placement (#231): website (clean 6% margins, the
// default) and instagram (Meta Stories and Reels) [D1.1, S2]. Defined in
// ./placement so the browser can draw them too.
export { SAFE_BANDS, type AdPlacement } from "./placement";
/** The Instagram band, kept for callers from before placements existed. */
export const SAFE_BAND = SAFE_BANDS.instagram;
// Instagram on 1080x1920: text allowed in y 269..1248, x 65..1015, and below
// y 1152 only left of x 853: Reels' like/comment/share rail sits there [R6, Adkit].

// Limits from docs/spec.md §6.4. Kept apart from config.ts because the UI
// shows some of them (headline length, variations), and config.ts
// is server-only. Import from "@/lib/config" on the server, from here in
// Client Components.
export const LIMITS = {
  starterCampaigns: 3, adsPerCampaign: 4, addAds: 2,       // [R11 D2]
  productTemplatesMax: 6,                                  // one ad per template [R13]
  storePhotosConsidered: 12,                               // photos looked at for a Store photo ad
  stylesPerBrand: 12, styleNameMaxChars: 30, styleDescriptionMaxChars: 600, // the brand's own styles [#325]
  campaignProductsMax: 4,                                  // one product per ad [R11 D9]
  campaignPromptMaxChars: 1000,
  briefProductsMax: 150,                                   // products the campaign brief may pick from [#311]
  offerMaxChars: 60, offerCodeMaxChars: 20,                // it is set on the ad, so it has to fit [#311]
  campaignTitleMaxChars: 60, campaignDescriptionMaxChars: 300, goalMaxChars: 120, // [R11]
  textSaveDelayMs: 600,                                    // typing → save (§1.7) [R11 D7]
  smallPhotoPx: 800,     // product photos narrower than this get a warning [R9 D3]
  headlineMaxChars: 40, ctaMaxChars: 20, ctaMaxWords: 4, sceneMaxChars: 700, // [S3]
  oneLinerMaxChars: 120, proofPointsMax: 5,                // [R3]
  ocrAttempts: 2,                                          // [D1.1]
  job: { maxDurationS: 300, deadlineMs: 280_000, minMsForImageCall: 125_000,
         imageCallTimeoutMs: 120_000, staleAfterMs: 330_000 },  // [D2.5]
  campaign: { writingStaleMs: 330_000 },                   // stuck `writing` → failed (§2.4) [#191]
  firecrawlTimeoutMs: 30_000, storeDetectTimeoutMs: 5_000,
  imagesPerOwnerPerDay: 60, // spend guard for anonymous visitors [D2.4]
} as const;

// Limits from docs/spec.md §6.4. Kept apart from config.ts because the UI
// shows some of them (headline length, products per campaign), and config.ts
// is server-only. Import from "@/lib/config" on the server, from here in
// Client Components.
export const LIMITS = {
  briefsPerProduct: { default: 3, min: 1, max: 6 },        // [D1.7]
  productsPerCampaign: { suggested: 3, min: 1, max: 10 },  // [D2.1, R9 D4]
  runsAtOnce: 10,        // multi-select Create ads [R10 D4]
  confirmAdsAbove: 12,   // Generate asks first above this many ads [R9 D4]
  smallPhotoPx: 800,     // product photos narrower than this get a warning [R9 D3]
  headlineMaxChars: 40, ctaMaxChars: 20, ctaMaxWords: 4, sceneMaxChars: 700, // [S3]
  oneLinerMaxChars: 120, proofPointsMax: 5,                // [R3]
  ocrAttempts: 2,                                          // [D1.1]
  job: { maxDurationS: 300, deadlineMs: 280_000, minMsForImageCall: 125_000,
         imageCallTimeoutMs: 120_000, staleAfterMs: 330_000 },  // [D2.5]
  firecrawlTimeoutMs: 30_000, storeDetectTimeoutMs: 5_000,
  imagesPerOwnerPerDay: 60, // spend guard for anonymous visitors [D2.4]
} as const;

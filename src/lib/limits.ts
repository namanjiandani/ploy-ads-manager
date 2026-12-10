// Limits from docs/spec.md §6.4. Kept apart from config.ts because the UI
// shows some of them (headline length, variations), and config.ts
// is server-only. Import from "@/lib/config" on the server, from here in
// Client Components.
export const LIMITS = {
  briefsPerProduct: { default: 3, min: 1, max: 6 },        // [D1.7]
  suggestedProducts: 3,  // research's picks [D2.1]
  confirmAdsAbove: 12,   // Generate asks first above this many ads [R9 D4]
  smallPhotoPx: 800,     // product photos narrower than this get a warning [R9 D3]
  headlineMaxChars: 40, ctaMaxChars: 20, ctaMaxWords: 4, sceneMaxChars: 700, // [S3]
  oneLinerMaxChars: 120, proofPointsMax: 5,                // [R3]
  ocrAttempts: 2,                                          // [D1.1]
  job: { maxDurationS: 300, deadlineMs: 280_000, minMsForImageCall: 125_000,
         imageCallTimeoutMs: 120_000, staleAfterMs: 330_000 },  // [D2.5]
  // A run still `briefing` with no chat message this long is stuck: a chat
  // turn can't outlive /api/chat's 300 s maxDuration [#191].
  // A run still `briefing` whose chat has no message at all this long is a
  // phantom: its first message never went out (a double submit, a closed
  // tab). It's cancelled silently [#273]. A run being made waits ~10 s.
  run: { briefingStaleMs: 330_000, phantomMs: 60_000, duplicateWindowMs: 10_000 },
  firecrawlTimeoutMs: 30_000, storeDetectTimeoutMs: 5_000,
  imagesPerOwnerPerDay: 60, // spend guard for anonymous visitors [D2.4]
} as const;

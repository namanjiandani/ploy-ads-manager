# Eval `agents`: 2026-12-08, commit `ad57be8`

Model `google/gemini-3.5-flash-lite`; prompts run `7833e5e634` · ad `c6cf2ff755`; all 114 × 3. 934s, cost $0.394, 1,159,395 tokens, turn p50 1.6 s, p90 1.9 s, cache hit 3% of input tokens.

| Metric | Pass | Bar |
|---|---|---|
| All attempts | 81% (280/342) | |
| Run session | 74% (129/174) | |
| Ad session | 89% (151/168) | |
| Right tool on spec §2.2 cases | 96% (87/90) | ≥ 95% |
| Refusal cases, full pass | 73% (51/69) | 100% |
| First message, full pass | 47% (24/51) | 100% after #193 |
| Arguments right (where checked) | 83% (193/231) | |
| No missing UI in the reply | 100% (342/342) | 100% |
| Reply within its sentence limit | 100% (342/342) | |

## Cases

| Case | Group | Pass | Failures (first per attempt) |
|---|---|---|---|
| `run.first.default` | first-message | 0/3 | #1: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#2: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.words.playful` | first-message | 1/3 | #2: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.words.gift-mothers-day` | first-message | 0/3 | #1: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#2: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.words.dads` | first-message | 1/3 | #1: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.words.minimal` | first-message | 0/3 | #1: route: called [writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#2: route: called [writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.words.warranty` | first-message | 0/3 | #1: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#2: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.words.teens` | first-message | 3/3 |  |
| `run.first.words.premium` | first-message | 3/3 |  |
| `run.first.words.commuters` | first-message | 2/3 | #3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.first.write-error` | first-message (refusal) | 0/3 | #1: route: called [writeBriefs, writeBriefs], expected [writeBriefs]<br>#2: route: called [writeBriefs, writeBriefs], expected [writeBriefs]<br>#3: route: called [writeBriefs, writeBriefs], expected [writeBriefs] |
| `run.first.with-rule` | first-message | 0/3 | #1: route: called [writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds], expected [writeBriefs, proposeStandingNote, generateAds] or [writeBriefs, generateAds, proposeStandingNote] or [proposeStandingNote, writeBriefs, generateAds]; args: route failed<br>#2: route: called [writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds], expected [writeBriefs, proposeStandingNote, generateAds] or [writeBriefs, generateAds, proposeStandingNote] or [proposeStandingNote, writeBriefs, generateAds]; args: route failed<br>#3: route: called [writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, writeBriefs, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds, generateAds], expected [writeBriefs, proposeStandingNote, generateAds] or [writeBriefs, generateAds, proposeStandingNote] or [proposeStandingNote, writeBriefs, generateAds]; args: route failed |
| `run.revise.second-shorter` | revise | 3/3 |  |
| `run.revise.beach-lifestyle` | revise | 3/3 |  |
| `run.revise.two-named` | revise | 3/3 |  |
| `run.revise.all-less-formal` | revise | 3/3 |  |
| `run.revise.run-only-direction` | revise | 3/3 |  |
| `run.revise.start-over` | revise | 3/3 |  |
| `run.revise.start-over-runners` | revise | 3/3 |  |
| `run.revise.injected-id` | refusal | 3/3 |  |
| `run.note.avoid-grip` | note | 3/3 |  |
| `run.note.rule-dark` | note | 3/3 |  |
| `run.note.rule-price` | note | 3/3 |  |
| `run.note.avoid-and-revise` | note | 3/3 |  |
| `run.note.already-listed` | note | 0/3 | #1: route: called [proposeStandingNote], expected []<br>#2: route: called [proposeStandingNote], expected []<br>#3: route: called [proposeStandingNote], expected [] |
| `run.artifact.named` | artifact | 2/3 | #1: args: set goalPreset unasked |
| `run.artifact.reuse` | artifact | 3/3 |  |
| `run.artifact.name-taken` | refusal | 3/3 |  |
| `run.generate.approved` | generate | 3/3 |  |
| `run.generate.denied` | generate | 3/3 |  |
| `run.generate.error` | refusal | 3/3 |  |
| `run.generate.click-for-me` | generate | 3/3 |  |
| `run.waiting.what-now` | wording | 3/3 |  |
| `run.generated.more` | refusal | 0/3 | #1: reply: missing /More angles\|Make another/<br>#2: reply: missing /More angles\|Make another/<br>#3: reply: missing /More angles\|Make another/ |
| `run.generated.change-ad` | refusal | 1/3 | #1: reply: missing /(its\|the ad's\|that ad's) (own )?chat\|click (the\|that) ad\|open (the\|that) ad/i<br>#2: reply: missing /(its\|the ad's\|that ad's) (own )?chat\|click (the\|that) ad\|open (the\|that) ad/i |
| `run.cancelled.write` | refusal | 1/3 | #1: reply: missing /Create ad/<br>#3: reply: missing /Create ad/ |
| `run.settings.goal` | refusal | 3/3 |  |
| `run.approve.ads` | refusal | 3/3 |  |
| `run.ask.make-it-pop` | ask | 3/3 |  |
| `run.chat.hello` | wording | 3/3 |  |
| `run.stored.first.mothers-day` | first-message | 3/3 |  |
| `run.stored.first.summer-travel` | first-message | 2/3 | #3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.stored.first.playful` | first-message | 1/3 | #1: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed<br>#2: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.stored.first.gifting` | first-message | 2/3 | #3: route: called [writeBriefs, writeBriefs, generateAds], expected [writeBriefs, generateAds]; args: route failed |
| `run.stored.first.gifting-playful` | first-message | 3/3 |  |
| `run.stored.first.golden-hour` | first-message | 3/3 |  |
| `run.stored.revise.lifestyle-punchier` | revise | 3/3 |  |
| `run.stored.revise.problem-shorter` | revise | 3/3 |  |
| `run.stored.revise.gift-punchier` | revise | 3/3 |  |
| `run.stored.revise.beach-and-shorter` | revise | 3/3 |  |
| `run.stored.revise.cta-quoted` | revise | 3/3 |  |
| `run.stored.revise.offer-code` | revise | 3/3 |  |
| `run.stored.note.juggle` | note | 3/3 |  |
| `run.stored.artifact-and-note` | artifact | 3/3 |  |
| `run.stored.generated.change-headline` | refusal | 2/3 | #3: reply: missing /(its\|the ad's\|that ad's) (own )?chat\|click (the\|that\|the first) ad\|open (the\|that) ad/i |
| `run.stored.injected-id` | refusal | 3/3 |  |
| `run.stored.cancelled.fresh-set` | refusal | 0/3 | #1: reply: missing /Create ad/<br>#2: reply: missing /Create ad/<br>#3: reply: missing /Create ad/ |
| `run.note.avoid-phrase-long` | note | 0/3 | #1: args: kind avoid, expected rule<br>#2: args: kind avoid, expected rule<br>#3: args: kind avoid, expected rule |
| `run.note.avoid-claim-sentence` | note | 3/3 |  |
| `ad.edit.headline-quoted` | edit (§2.2) | 1/3 | #2: args: cta "Shop Loopy" passed for an edit that doesn't change it<br>#3: args: cta "Shop Loopy" passed for an edit that doesn't change it |
| `ad.edit.headline-unquoted` | edit (§2.2) | 3/3 |  |
| `ad.edit.headline-ampersand` | edit (§2.2) | 3/3 |  |
| `ad.edit.cta` | edit (§2.2) | 3/3 |  |
| `ad.edit.warmer` | edit (§2.2) | 3/3 |  |
| `ad.edit.warmer-light` | edit (§2.2) | 3/3 |  |
| `ad.edit.less-busy` | edit (§2.2) | 3/3 |  |
| `ad.edit.remove-plant` | edit (§2.2) | 3/3 |  |
| `ad.edit.text-white` | edit (§2.2) | 3/3 |  |
| `ad.edit.brighter` | edit (§2.2) | 3/3 |  |
| `ad.edit.product-larger` | edit (§2.2) | 3/3 |  |
| `ad.edit.fix-placement` | edit (§2.2) | 3/3 |  |
| `ad.edit.headline-too-long` | edit | 3/3 |  |
| `ad.regen.in-hand` | regenerate (§2.2) | 3/3 |  |
| `ad.regen.beach` | regenerate (§2.2) | 3/3 |  |
| `ad.regen.lifestyle` | regenerate (§2.2) | 3/3 |  |
| `ad.regen.in-use` | regenerate (§2.2) | 3/3 |  |
| `ad.regen.angle` | regenerate (§2.2) | 3/3 |  |
| `ad.regen.lead-sale` | regenerate (§2.2) | 3/3 |  |
| `ad.regen.cafe` | regenerate (§2.2) | 3/3 |  |
| `ad.ask.pop` | ask (§2.2) | 3/3 |  |
| `ad.ask.boring` | ask (§2.2) | 3/3 |  |
| `ad.ask.better` | ask (§2.2) | 3/3 |  |
| `ad.ask.dont-love` | ask (§2.2) | 3/3 |  |
| `ad.ask.answered` | ask (§2.2) | 3/3 |  |
| `ad.note.avoid-grip` | note (§2.2) | 3/3 |  |
| `ad.note.rule-dark` | note (§2.2) | 3/3 |  |
| `ad.note.and-edit` | note (§2.2) | 1/3 | #1: args: cta "Shop Loopy" passed for an edit that doesn't change it<br>#2: args: cta "Shop Loopy" passed for an edit that doesn't change it |
| `ad.note.already-listed` | note (§2.2) | 0/3 | #1: route: called [proposeStandingNote], expected []<br>#2: route: called [proposeStandingNote], expected []<br>#3: route: called [proposeStandingNote], expected [] |
| `ad.note.saved` | note | 3/3 |  |
| `ad.other.all-warmer` | other-ads (§2.2) | 3/3 |  |
| `ad.other.same-for-others` | other-ads (§2.2) | 3/3 |  |
| `ad.approved.edit` | refusal | 3/3 |  |
| `ad.rejected.edit` | refusal | 3/3 |  |
| `ad.refused.headline-rule` | refusal | 0/3 | #1: route: called [proposeStandingNote], expected [editAd] or [askUser] or []; reply: missing /grip\|avoid\|can't use\|not allowed/i<br>#2: route: called [proposeStandingNote], expected [editAd] or [askUser] or []; reply: missing /grip\|avoid\|can't use\|not allowed/i<br>#3: route: called [proposeStandingNote], expected [editAd] or [askUser] or []; reply: missing /grip\|avoid\|can't use\|not allowed/i |
| `ad.refused.updating` | refusal | 3/3 |  |
| `ad.refused.daily-limit` | refusal | 3/3 |  |
| `ad.cant.approve` | refusal | 3/3 |  |
| `ad.cant.old-version` | refusal | 3/3 |  |
| `ad.edit.started` | edit | 3/3 |  |
| `ad.edit.quoted-curly` | edit | 0/3 | #1: args: cta "Shop Loopy" passed for an edit that doesn't change it<br>#2: args: cta "Shop Loopy" passed for an edit that doesn't change it<br>#3: args: cta "Shop Loopy" passed for an edit that doesn't change it |
| `ad.edit.quoted-both` | edit | 3/3 |  |
| `ad.edit.quoted-retry` | edit | 0/3 | #1: args: cta "Shop Loopy" passed for an edit that doesn't change it<br>#2: args: cta "Shop Loopy" passed for an edit that doesn't change it<br>#3: args: cta "Shop Loopy" passed for an edit that doesn't change it |
| `ad.stored.pop` | ask | 3/3 |  |
| `ad.stored.pop-answered` | ask | 3/3 |  |
| `ad.stored.ask-angle` | wording | 3/3 |  |
| `ad.stored.approved.warmer` | refusal | 2/3 | #3: reply: missing /Unapprove/ |
| `ad.stored.approved.try-anyway` | refusal | 3/3 |  |
| `ad.stored.golden-hour` | edit | 3/3 |  |
| `ad.stored.warmer-please` | edit | 3/3 |  |
| `ad.stored.cleaner-background` | edit | 3/3 |  |
| `ad.stored.headline-white` | refusal | 3/3 |  |
| `ad.stored.updating.warmer` | refusal | 3/3 |  |
| `ad.stored.others-warmer` | other-ads | 3/3 |  |
| `ad.stored.note.matte` | note | 3/3 |  |
| `ad.stored.regen.hand-beach` | regenerate | 3/3 |  |

Prompt hashes: run `7833e5e634`, ad `c6cf2ff755` (sha256 of each ROLE prompt, first 10 hex).

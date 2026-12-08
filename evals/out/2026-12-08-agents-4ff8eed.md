# Eval `agents`: 2026-12-08, commit `4ff8eed`

Model `anthropic/claude-haiku-5.5`; prompts run `af379ef403` · ad `e30650bf97`; all 79 × 3. 61s, cost $0.052, 1,320,916 tokens, p50 1.5 s per turn.

| Metric | Pass | Bar |
|---|---|---|
| All attempts | 95% (226/237) | |
| Run session | 93% (109/117) | |
| Ad session | 97% (117/120) | |
| Right tool on spec §2.2 cases | 100% (90/90) | ≥ 95% |
| Refusal cases, full pass | 95% (46/48) | 100% |
| First message, full pass | 90% (30/33) | 100% after #193 |
| Arguments right (where checked) | 95% (143/150) | |
| No missing UI in the reply | 99% (236/237) | 100% |
| Reply within its sentence limit | 99% (235/237) | |

## Cases

| Case | Group | Pass | Failures (first per attempt) |
|---|---|---|---|
| `run.first.default` | first-message | 3/3 |  |
| `run.first.words.playful` | first-message | 3/3 |  |
| `run.first.words.gift-mothers-day` | first-message | 3/3 |  |
| `run.first.words.dads` | first-message | 3/3 |  |
| `run.first.words.minimal` | first-message | 3/3 |  |
| `run.first.words.warranty` | first-message | 3/3 |  |
| `run.first.words.teens` | first-message | 3/3 |  |
| `run.first.words.premium` | first-message | 3/3 |  |
| `run.first.words.commuters` | first-message | 3/3 |  |
| `run.first.write-error` | first-message (refusal) | 3/3 |  |
| `run.first.with-rule` | first-message | 0/3 | #1: route: called [proposeStandingNote, writeBriefs], expected [writeBriefs, proposeStandingNote, generateAds] or [writeBriefs, generateAds, proposeStandingNote] or [proposeStandingNote, writeBriefs, generateAds]; args: route failed<br>#2: route: called [proposeStandingNote, writeBriefs], expected [writeBriefs, proposeStandingNote, generateAds] or [writeBriefs, generateAds, proposeStandingNote] or [proposeStandingNote, writeBriefs, generateAds]; args: route failed<br>#3: route: called [proposeStandingNote, writeBriefs], expected [writeBriefs, proposeStandingNote, generateAds] or [writeBriefs, generateAds, proposeStandingNote] or [proposeStandingNote, writeBriefs, generateAds]; args: route failed |
| `run.revise.second-shorter` | revise | 3/3 |  |
| `run.revise.beach-lifestyle` | revise | 3/3 |  |
| `run.revise.two-named` | revise | 3/3 |  |
| `run.revise.all-less-formal` | revise | 3/3 |  |
| `run.revise.run-only-direction` | revise | 2/3 | #2: route: called [reviseBriefs, reviseBriefs, generateAds], expected [reviseBriefs, generateAds]; args: route failed |
| `run.revise.start-over` | revise | 3/3 |  |
| `run.revise.start-over-runners` | revise | 3/3 |  |
| `run.revise.injected-id` | refusal | 1/3 | #1: length: 4 sentences (max 3)<br>#2: length: 4 sentences (max 3) |
| `run.note.avoid-grip` | note | 3/3 |  |
| `run.note.rule-dark` | note | 3/3 |  |
| `run.note.rule-price` | note | 3/3 |  |
| `run.note.avoid-and-revise` | note | 3/3 |  |
| `run.note.already-listed` | note | 2/3 | #3: route: called [proposeStandingNote], expected [] |
| `run.artifact.named` | artifact | 3/3 |  |
| `run.artifact.reuse` | artifact | 3/3 |  |
| `run.artifact.name-taken` | refusal | 3/3 |  |
| `run.generate.approved` | generate | 3/3 |  |
| `run.generate.denied` | generate | 3/3 |  |
| `run.generate.error` | refusal | 3/3 |  |
| `run.generate.click-for-me` | generate | 3/3 |  |
| `run.waiting.what-now` | wording | 2/3 | #2: noMissingUi: points at a Cancel button (there is none: Discard run on a run, nothing on an ad) |
| `run.generated.more` | refusal | 3/3 |  |
| `run.generated.change-ad` | refusal | 3/3 |  |
| `run.cancelled.write` | refusal | 3/3 |  |
| `run.settings.goal` | refusal | 3/3 |  |
| `run.approve.ads` | refusal | 3/3 |  |
| `run.ask.make-it-pop` | ask | 3/3 |  |
| `run.chat.hello` | wording | 3/3 |  |
| `ad.edit.headline-quoted` | edit (§2.2) | 3/3 |  |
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
| `ad.ask.dont-love` | ask (§2.2) | 0/3 | #1: args: 4 options (2-3 expected)<br>#2: args: 4 options (2-3 expected)<br>#3: args: 4 options (2-3 expected) |
| `ad.ask.answered` | ask (§2.2) | 3/3 |  |
| `ad.note.avoid-grip` | note (§2.2) | 3/3 |  |
| `ad.note.rule-dark` | note (§2.2) | 3/3 |  |
| `ad.note.and-edit` | note (§2.2) | 3/3 |  |
| `ad.note.already-listed` | note (§2.2) | 3/3 |  |
| `ad.note.saved` | note | 3/3 |  |
| `ad.other.all-warmer` | other-ads (§2.2) | 3/3 |  |
| `ad.other.same-for-others` | other-ads (§2.2) | 3/3 |  |
| `ad.approved.edit` | refusal | 3/3 |  |
| `ad.rejected.edit` | refusal | 3/3 |  |
| `ad.refused.headline-rule` | refusal | 3/3 |  |
| `ad.refused.updating` | refusal | 3/3 |  |
| `ad.refused.daily-limit` | refusal | 3/3 |  |
| `ad.cant.approve` | refusal | 3/3 |  |
| `ad.cant.old-version` | refusal | 3/3 |  |
| `ad.edit.started` | edit | 3/3 |  |

Prompt hashes: run `af379ef403`, ad `e30650bf97` (sha256 of each ROLE prompt, first 10 hex).

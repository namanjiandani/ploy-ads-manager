# art_direction@1 bake-off: 2026-12-09, commit `656b208`

8 products (Track 5's frozen briefs@3 set, website placement) x 3 runs per model, no fallback. A run passes when the plans it ships (after at most one repair) pass every code check: 3 plans in the briefs' order, at least 2 archetypes, a kit colour or "natural", props with no text or brands, a frame share and position that keep the website text zones clear.

| Model | Pass (shipped plans) | First pass | Fails code checks | Archetypes per product (of 3) | All 3 different | Latency p50 / p90 (incl. repair) | Cost per product | Errors |
|---|---|---|---|---|---|---|---|---|
| `anthropic/claude-haiku-5.5` | 100% (24/24) | 88% (21/24) | 0.0% | 2.67 | 67% (16/24) | 9.7 / 14.7 s | $0.0014 | 0 |
| `anthropic/claude-sonnet-5.5` | 100% (24/24) | 96% (23/24) | 0.0% | 2.71 | 71% (17/24) | 5.5 / 12.5 s | $0.0153 | 0 |

## Archetype use

- claude-haiku-5.5 color_block: 6
- claude-haiku-5.5 flat_lay: 6
- claude-haiku-5.5 gift_moment: 9
- claude-haiku-5.5 hero_still_life: 4
- claude-haiku-5.5 lifestyle_in_use: 32
- claude-haiku-5.5 texture_macro: 15
- claude-sonnet-5.5 color_block: 9
- claude-sonnet-5.5 flat_lay: 5
- claude-sonnet-5.5 gift_moment: 5
- claude-sonnet-5.5 hero_still_life: 11
- claude-sonnet-5.5 lifestyle_in_use: 29
- claude-sonnet-5.5 texture_macro: 13

## First-answer problems

- `claude-haiku-5.5` loopy.java-dots #2 (fixed by the repair): The lifestyle plan's product position "lower_center" would overlap the text; use center or center_left or center_right. · The social-proof plan's product position "lower_center" would overlap the text; use center or center_left or center_right.
- `claude-haiku-5.5` fishwife.the-spicy-trio #1 (fixed by the repair): The feature plan's product position "lower_center" would overlap the text; use center or center_left or center_right.
- `claude-haiku-5.5` fishwife.the-spicy-trio #2 (fixed by the repair): The problem-solution plan's product position "lower_center" would overlap the text; use center or center_left or center_right. · The feature plan's product position "lower_center" would overlap the text; use center or center_left or center_right.
- `claude-sonnet-5.5` fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp #3 (fixed by the repair): The problem-solution plan's product position "lower_center" would overlap the text; use center or center_left or center_right.

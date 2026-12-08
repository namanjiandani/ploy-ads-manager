# Eval `briefs`: 2026-12-08, commit `177033a`

Model `anthropic/claude-haiku-5.5`; prompt briefs@2 · brief_rewrite@2 · `a3cd5747a1`; all 29 × 3. 267s, brief calls $0.127 (509,041 tokens), judges $0.00. One write or rewrite p50 11.0 s, p90 19.7 s; cache hit 0% of input tokens; 11 attempts needed the repair call; **2 errored attempts**.

Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.

| Metric | All | Tuned | Hold-out | Bar |
|---|---|---|---|---|
| Pass (every deterministic check) | 93% (81/87) | 92% (61/66) | 95% (20/21) | |
| first_pass_clean | 85% (74/87) | 83% (55/66) | 90% (19/21) | ≥ 85% |
| Copy lint (price, hype, sample line, avoid) | 97% (85/87) | 98% (65/66) | 95% (20/21) | 100% |
| direction_adherence (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| revise_locality (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| product_grounding (n) | n/a (0) | n/a | n/a | ≥ 0.95 |
| creative_quality (n) | n/a (0) | n/a | n/a | ≥ 0.85 |

| Check | Pass |
|---|---|
| first_pass_clean | 85% (74/87) (bar ≥ 85%) |
| final_valid | 95% (83/87) (bar 100%) |
| no_price_or_discount_in_copy | 97% (85/87) |
| no_hype_words | 97% (85/87) |
| no_sample_line_copy | 97% (85/87) |
| avoid_respected | 97% (85/87) |
| angles_distinct | 97% (85/87) |
| scenes_distinct | 95% (83/87) |
| angle_locked_on_revise | 94% (33/35) |

Angle mix over 164 written briefs: offer 5%, problem-solution 24%, social-proof 24%, lifestyle 18%, gift 16%, feature 13%. Used in / sets where allowed: offer 8/9, problem-solution 40/49, social-proof 39/52, lifestyle 29/52, gift 26/52, feature 22/52.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 3/3 | 3/3 |  |  |
| `write.loopy.notes` | notes |  | 3/3 | 3/3 |  |  |
| `write.loopy.offer` | offer |  | 3/3 | 3/3 |  |  |
| `write.loopy.thin` | thin | yes | 3/3 | 3/3 |  |  |
| `write.loopy.direction` | direction |  | 2/3 | 1/3 |  | #2: scenes_distinct: lifestyle ≈ problem-solution |
| `write.fishwife.normal` | normal |  | 2/3 | 2/3 |  | #3: error TextCallError: anthropic/claude-haiku-5.5 failed: No object generated: response did not match schema |
| `write.fishwife.trio-direction` | kit |  | 2/3 | 1/3 |  | #3: final_valid: lifestyle scene: Over 700 characters. |
| `write.fishwife.offer` | offer | yes | 3/3 | 2/3 |  |  |
| `write.dieux.avoid-rules` | notes |  | 3/3 | 3/3 |  |  |
| `write.dieux.kit` | kit |  | 3/3 | 3/3 |  |  |
| `write.dieux.duo-direction` | kit |  | 3/3 | 3/3 |  |  |
| `write.allbirds.colorway-direction` | colorway |  | 2/3 | 2/3 |  | #3: final_valid: feature scene: Over 700 characters. |
| `write.allbirds.four` | colorway | yes | 2/3 | 2/3 |  | #2: error TextCallError: anthropic/claude-haiku-5.5 failed: No object generated: response did not match schema |
| `write.allbirds.offer` | offer |  | 3/3 | 3/3 |  |  |
| `write.allbirds.thin-exclude` | thin |  | 3/3 | 2/3 |  |  |
| `write.fellow.colorway` | colorway |  | 2/3 | 1/3 |  | #1: scenes_distinct: problem-solution ≈ feature |
| `write.fellow.thin` | thin | yes | 3/3 | 3/3 |  |  |
| `write.fellow.five-preferred` | normal |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.loopy-shorter` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.loopy-beach` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.dieux-gift` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.allbirds-cta` | revise | yes | 3/3 | 3/3 |  |  |
| `rewrite.revise.fellow-green` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.regenerate.fishwife-simpler` | regenerate |  | 3/3 | 3/3 |  |  |
| `rewrite.regenerate.allbirds-run` | regenerate | yes | 3/3 | 3/3 |  |  |
| `rewrite.regenerate.loopy-summer` | regenerate |  | 3/3 | 2/3 |  |  |
| `rewrite.fresh.dieux-kit-gift` | fresh |  | 3/3 | 3/3 |  |  |
| `rewrite.fresh.loopy-problem` | fresh |  | 3/3 | 2/3 |  |  |
| `rewrite.fresh.allbirds-slipper` | fresh | yes | 3/3 | 3/3 |  |  |

## First attempt of each case

### `write.loopy.sale`

- **problem-solution** · "Slipping out of your hand again?" · [Find your grip] · price  
  Tight close-up, in hand: a woman's fingers hold a phone in the Sand Dollar Checkered Loopy Case, one finger through the loop, the case filling the middle of the frame and sharp. Soft window light from the side gives a calm, natural mood. Warm sand and cream tones with a light wooden table edge, anchored in the brand's casual everyday look. Keep the top quarter as a plain pale wall and the lower band around the button zone as clean blurred background with no product or busy detail.
- **social-proof** · "70,000+ five-star reviews agree" · [Read the reviews] · price  
  Mid-shot at a café table: a woman sits with a coffee cup and sunglasses, holding her phone in the Sand Dollar Checkered Loopy Case with her finger through the loop. The case design is clearly visible and in focus. Bright daylight from a nearby window, cheerful and crisp. Palette of soft sand, white and warm wood tones. Leave the top 15 to 35 percent as a clean, softly blurred wall and keep the button zone at 45 to 63 percent as plain blurred background, free of the product and cups.
- **gift** · "The gift for the phone dropper" · [Gift the set] · price  
  Flat lay on a neat cream journal: the Sand Dollar Checkered Loopy Case with its Sand Dollar with White Text Super Loop and the matching microfiber bag arranged neatly beside it, all sharp and clearly visible. Crisp, even studio light from above with soft shadows. Clean palette of sand, cream and white with a light fabric backdrop, bright and playful. Keep the upper third as an empty soft gradient and leave the middle-lower band as clear plain surface with no objects, so text can sit there.

### `write.loopy.notes`

- **problem-solution** · "Dropping your phone? Not with a loop" · [Find your grip]  
  Wide in-hand shot: a woman's hand, slightly tilted, holds a Blonde Tortoise Loopy Case with a finger through the loop, phone steady as she reaches from a sunlit car seat toward a cup in the cup holder. Soft natural window light from the side, bright and airy. Palette of cream, warm beige and blonde tones against a pale sky-blue wall. Keep the top quarter and the middle band as clean, plain light wall negative space. The Blonde Tortoise case is sharp, fully visible and not cropped.
- **social-proof** · "70,000+ five-star reviews back the grip" · [Read the reviews]  
  Tight close-up from above of the Blonde Tortoise Loopy Case resting on a cream linen table beside a ceramic coffee cup, the phone in the case with its loop clearly visible and in focus. Crisp, soft daylight from a window at left, clean and even. Palette of cream, soft white and warm tan. The top third and the button zone are a soft, blurred cream gradient with no props or detail, so there is clear high-contrast negative space for text.
- **feature** · "Semi-transparent gloss with a loop" · [Shop Blonde Tortoise] · price  
  Low side close-up of the Blonde Tortoise Loopy Case lying on a light oat-colored journal, showing the semi-transparent gloss finish and the loop, with the matching microfiber bag softly out of focus beside it. Low golden-hour sun from one side, warm and gentle. Palette of honey, blush and pale cream. The headline zone and button zone are a plain, soft blush wall background with no props, leaving clean negative space. The case is sharp and fully visible.

### `write.loopy.offer`

- **offer** · "Holiday cases, on sale now" · [Shop holiday sale] · price  
  Tight overhead flat lay of a Gingerbread Lane case with its Candy Red Text Super Loop, placed on a cream journal in the lower half of the frame, the loop clearly visible. Soft window light falls from the left, bright and airy. Palette of cream paper, warm red loop and muted wood tones. Keep the top 15-35% as a plain pale wall and the 45-63% band as clean blurred paper, with no product or detail there.
- **problem-solution** · "Stop the drop before it starts" · [Get in the Loop]  
  Medium close-up of a woman's hand holding a Gingerbread Lane case with a finger through the Candy Red Text Super Loop, as she walks with a full tote on her shoulder. Low golden sun comes from the side, warm and natural. Setting is an everyday street with soft, blurred warm tones. The product sits in the lower third, below the button zone. The upper third is a clean, plain sky-toned gradient with no detail.
- **social-proof** · "70,000+ five-star reviews" · [See the reviews]  
  Wide shot of a woman seated at a café table, relaxed, with a coffee cup and sunglasses beside her. A Gingerbread Lane case with its Candy Red Text Super Loop rests on the table in front, in sharp focus. Bright diffuse daylight from a large window, crisp and cheerful. Palette of soft white, warm red and light wood. The top area above her head is a plain pale wall, and the middle band behind the table is softly blurred and clear of detail.

### `write.loopy.thin`

- **problem-solution** · "Stop the drop with a finger loop" · [Get in the Loop]  
  Tight close-up, in hand: a woman's fingers rest through the loop of a Midnight Leopard case as she lifts her phone just above a kitchen counter. Soft window light from the side gives a calm, natural mood. Warm cream and blush setting with a light wood counter, colours kept soft and bright. Keep the top 15-35% of the frame as a plain, blurred cream wall with no detail, and keep the middle band at 45-63% as clean, uncluttered counter space. The Midnight Leopard case and the loop are sharp and clearly visible on the phone in her hand, placed in the lower-middle of the frame, with no text in the image.
- **social-proof** · "70,000+ five-star reviews" · [See the reviews]  
  Wide shot in a café: a woman sits at a small table with a coffee cup and sunglasses, holding her phone in one hand with a finger through the loop of a Midnight Leopard case, the case angled toward the camera. Low golden sun through a window gives a warm, relaxed mood. Palette of cream, soft beige and warm amber with a blurred background of tables and plants. Keep the top 15-35% as a plain, out-of-focus cream wall or window glow with no detail, and keep the 45-63% band as clean, empty tabletop space. The case and loop are in sharp focus in the middle of the frame, with no text in the image.
- **feature** · "A loop for a steadier one-hand grip" · [Shop the case] · price  
  Crisp flat-lay product shot on a soft neutral surface: a Midnight Leopard case lies face up beside a loose, folded finger loop, with the loop visible and detailed. Crisp studio light from above and slightly left gives a clean, bright mood. Palette of soft warm grey, white and muted blush with a smooth matte surface. Leave the top 15-35% as a plain, soft grey gradient with no objects, and keep the 45-63% band as clean, empty surface for the button. The case is the sharp focal point in the lower-middle of the frame, with its leopard print clearly visible and no text in the image.

### `write.loopy.direction`

- **lifestyle** · "Coffee in one hand, phone secure" · [Shop the Java Dots]  
  Medium shot of a woman's hand, loop of the Java Dots case slipped over her finger, holding a cream ceramic coffee cup at a wooden café table on a slow Saturday morning. The brown case with black dots and matte finish is clearly visible and in focus in her other hand, resting against the cup. Low golden morning sun through a window, warm brown and cream palette with soft linen and a cozy blurred background. Keep the upper 15-35% of the frame as a plain cream wall and the 45-63% band as a clean, blurred, high-contrast area with no product or busy detail.
- **problem-solution** · "Fumbling your phone? Not anymore" · [Hold on tight]  
  Tight close-up of a woman's fingers threaded through the Cocoa Brown Super Loop on a Java Dots case, the phone held firmly above a brown ceramic coffee saucer. The brown case with black dots and matte finish fills the center of the frame and is in sharp focus. Crisp soft-box light from the side, warm brown and cream tones, a calm coffee-shop feel. Upper area of the frame is a smooth, plain cream backdrop and the lower-middle band is an out-of-focus warm gradient, both kept free of product and detail for text.
- **social-proof** · "70,000+ five-star reviews" · [Read the reviews]  
  Overhead flat lay on a cream linen tablecloth beside an open journal and a steaming brown mug. The Java Dots case with its brown design, black dots and matte finish lies centered and in sharp focus, with the Cocoa Brown Super Loop attached and clearly visible. Soft window light from one side, warm brown and cream palette, relaxed slow-morning mood. Leave the top of the frame as an empty, softly lit cream area and the middle-lower band as a plain blurred linen texture with no product or detail, for headline and button.

### `write.fishwife.normal`

- **problem-solution** · "Weeknight meals gone flat? Add zing" · [Find your pairing]  
  Tight overhead shot of a bowl of plain pasta on a pale wooden table, with one opened tin of Smoked Salmon with Fly By Jing Chili Crisp set beside it, the glistening salmon and red chili crisp spooned over the pasta. Soft window light from the left creates a gentle, even mood. Surface and palette: warm cream wood, a bright yellow-and-red tin, and a sunny cheerful kitchen feel. Keep the top third of the frame as a plain, soft cream wall, and keep the middle band between the headline and button zones clear of busy detail. The tin and pasta sit in the lower half. The product label is sharp and fully visible.
- **social-proof** · "Our best-selling Fly By Jing collab" · [See the collab]  
  Flat lay from directly above of three closed, illustrated Smoked Salmon with Fly By Jing Chili Crisp tins lined up on a light grey linen cloth, with a few toasted baguette slices and a small wooden board at the bottom edge. Crisp, bright studio light from above gives a clean, even look. Surface and palette: soft grey linen, cream, and bright tin colours with red and yellow accents. Keep the upper portion of the frame as a clean, plain grey gradient for the headline, and leave the middle band free of props so the button area stays clear. The tins are sharp and in focus, and the product sits in the lower two-thirds.
- **gift** · "A gift for the spicy-snack lover" · [Gift the set] · price  
  Wide shot of the three-pack of Smoked Salmon with Fly By Jing Chili Crisp tins standing upright on a cream tabletop in a sunlit kitchen, one tin opened to show glistening salmon in olive oil. Low golden late-afternoon sun from the side casts warm, soft shadows. Surface and palette: warm cream tabletop, a pale sage wall, and bright tin illustrations as the main colour accents. The upper part of the frame is a plain, soft sage wall with clear negative space for the headline. Leave the middle band empty for the button, and keep the product grouped in the lower half, sharp and fully visible.

### `write.fishwife.trio-direction`

- **problem-solution** · "Dull snack board? Not with these" · [Heat up the board]  
  Overhead-angled shot of a small wooden snack board in the lower half of the frame, with toasted baguette slices, crackers and cucumber coins around three Fishwife tins of The Spicy Trio, two closed and one opened with its fish glistening in olive oil. Crisp bright daylight from the upper left gives clean edges and cheerful shadows. Palette of tomato red, mustard yellow and cream on a pale wood surface. The top 35 percent of the frame is a plain cream wall, and the middle band stays empty and softly blurred with no props or detail for the button text.
- **social-proof** · "Tins press calls art. Serve proudly." · [Shop the trio]  
  Tight low-angle close-up of three illustrated Fishwife tins of The Spicy Trio standing in a row on a pale ceramic counter, the front tin open with fish glistening in olive oil. Soft window light from the left creates a gentle gradient across the tins. Palette of coral, teal and cream with a clean, polished feel. The top 35 percent of the frame is a plain soft-gradient backdrop in cream and pale blue, the middle band is an empty blurred counter surface, and the tins sit in the lower third of the frame.
- **lifestyle** · "Game day, three tins, zero dull snacks" · [Set the board]  
  Wide shot from the end of a living room sofa over a low coffee table at dusk, with a bowl of tortilla chips and a plate of toasted baguette slices. Three Fishwife tins of The Spicy Trio sit open on the table in the lower third of the frame, fish glistening in olive oil, and a few blurred friends reach in at the edge of the frame. Warm lamp light gives a golden, relaxed glow. Palette of mustard yellow, tomato red and cream in a colorful, cheerful mood. The top 35 percent of the frame is a plain cream wall, and the middle band is a softly blurred room with no detail for the button text.

### `write.fishwife.offer`

- **offer** · "Free shipping on your holiday order" · [Shop the 3-pack] · price  
  Shot: tight overhead flat lay on a pale wooden kitchen counter indoors, three closed tins of Smoked Salmon with Fly By Jing Chili Crisp stacked in the bottom quarter of the frame, one tin slightly open to show salmon glistening in oil. Light: soft window light from the left, bright and clean. Surface and palette: warm cream and sunny yellow tones with a few red chili flakes scattered by the tins, cheerful and colourful. Text space: a plain pale wall or soft blurred background across the top third for the headline, and a clear band across the middle for the button, with no product or busy detail in those zones.
- **gift** · "Tins that make a bold gift" · [Gift the set]  
  Shot: wide eye-level view of a kitchen counter indoors, where a hand sets down a stack of three closed tins of Smoked Salmon with Fly By Jing Chili Crisp beside a small bowl of crackers, with the tins in the lower third of the frame. Light: warm lamp light at dusk coming through a window, soft and inviting. Surface and palette: cream ceramic and warm oak with the bright illustrated tin artwork as the colour accent, cosy and cheerful. Text space: a clean plain wall with a soft gradient across the top third for the headline, and a blank band across the middle for the button, with no product or busy detail in those zones.
- **feature** · "Smoked salmon meets Sichuan heat" · [Taste the heat]  
  Shot: tight close-up in hand, outdoors on a sunny patio, with a fork lifting salmon from one open tin of Smoked Salmon with Fly By Jing Chili Crisp, the chili crisp and salmon sharp in focus, and the other two closed tins resting on a wooden table in the lower part of the frame. Light: crisp midday sun with hard, bright highlights on the oil. Surface and palette: sun-warmed wood and a clear blue sky with red chili and golden oil tones, colourful and appetizing. Text space: clean blue sky across the top third for the headline, and a clear plain band of soft blurred background across the middle for the button, with no product or detail in those zones.

### `write.dieux.avoid-rules`

- **problem-solution** · "Dry skin that stays dry by noon?" · [Shop Instant Angel]  
  Tight close-up of a person's cheek with real, unretouched skin texture and natural dryness, shot slightly from the side. The Instant Angel white squeeze tube rests at the bottom edge of the frame on a pale wooden counter. Soft window light from the left creates a calm, honest mood. Palette of cream, pale wood and light blue. The top 15-35% and the middle 45-63% of the frame are a plain, softly blurred pale blue wall with a gentle gradient, with no product or detail in those zones. The product is sharp and clearly visible at the bottom.
- **social-proof** · "2,487 reviews, one tube to try" · [Read the reviews]  
  Product shot of the Instant Angel white squeeze tube standing upright, centered in the lower half of the frame, with its black text and oval logo crisp and in focus. Crisp studio light from the upper right casts a soft, clean shadow. Background is a seamless light blue sweep that fades to a clean, bright gradient. Palette of light blue, white and black text on the tube only. The top 15-35% and the middle 45-63% are clean, high-contrast negative space of plain light blue with no product or busy detail. Shot is a straight-on, eye-level product photograph.
- **lifestyle** · "Dewy under makeup, not greasy" · [See how it wears]  
  Medium shot of a person with eyes closed, applying a thick white swipe of Instant Angel to their forehead and cheeks with one hand. The tube is held loosely in the other hand near the frame's lower edge. Warm morning window light falls softly across the face, showing natural skin texture, fine lines and a little redness, unretouched. Palette of warm beige skin tones, soft white and pale blue background. The top 15-35% and the middle 45-63% of the frame are a plain, softly blurred pale blue wall with gentle gradient and no product or busy detail. The product and hands stay in focus.

### `write.dieux.kit`

- **gift** · "Gift the routine they'll actually use" · [Gift the set] · price  
  Shot: flat lay with the Star-Powered Skin Kit's full-size Deliverance 3-in-1 Repair Serum and mini Instant Angel Lipid-Rich Firming Moisturizer lying side by side in the bottom third of the frame, both in sharp focus. Light: soft window light from the left, gentle shadows, calm and giving mood. Surface and palette: pale blue smooth surface with cream and silver tones, matching the brand's clean product shots. Text space: the upper 60% of the frame is an empty plain pale blue gradient with no objects or texture.
- **problem-solution** · "Red and tight? Repair both." · [See the routine] · price  
  Shot: tight close-up of a person's cheek and jaw with natural skin texture and slight redness, fingers holding the silver Instant Angel moisturizer tube near the chin, with the product and hand in the bottom 35% of the frame and in sharp focus. Light: low golden sun from the side, warm and soft. Surface and palette: warm neutral skin tones against a softly blurred warm beige background. Text space: the upper 35% is a plain blurred wall and the middle band is a clean soft gradient with no face, hand or detail in those areas.
- **feature** · "Rich feel, no pilling under makeup" · [Shop the kit] · price  
  Shot: overhead tight close-up of a dewy smear of the Instant Angel moisturizer beside the silver tube and two white cream drops, placed in the bottom third of the frame and in sharp focus. Light: crisp studio light with soft shadow for a clean, precise mood. Surface and palette: light blue seamless backdrop, minimal and cool-toned. Text space: the upper 60% of the frame is a plain light blue gradient with no product or texture.

### `write.dieux.duo-direction`

- **problem-solution** · "First fine lines? Firm them up." · [Shop the duo] · price  
  Tight close-up at eye level on a woman in her 40s, turned in profile, her fingertip hovering beside a faint line at the corner of her eye. Soft low-angle window light from the left, calm and natural. Warm neutral skin tones against a pale blue background with a soft gradient. The dark blue serum bottle and white firming moisturizer tube sit in the lower third, sharp and in focus, with one drop of serum on the surface. Keep the upper 15-35% and the middle 45-63% as clean, plain pale blue negative space with no product or detail. Skin looks real, with natural texture and visible fine lines, not retouched.
- **social-proof** · "Rated 4.6 by 2,487 Instant Angel fans" · [Read the reviews]  
  Wide shot of a woman in her 40s seated by a bright window, holding the white firming moisturizer tube at chest height, with the dark blue serum bottle beside it on a light wooden table in the lower frame. Soft diffused daylight, neutral and airy. Palette of cream, sand and muted blue. The top third is a plain cream wall with clean empty negative space, and the middle band across the frame stays open and uncluttered. Both products are in focus and not cut off. Her expression is calm and confident. Skin looks real and unretouched, with natural texture.
- **lifestyle** · "Dewy skin that holds up under makeup" · [Find your pair]  
  Mid-shot at a bathroom vanity in soft golden morning light. A woman in her 40s, wearing a plain cotton top, dabs the white firming moisturizer tube near her chin, with the dark blue serum bottle standing on the counter. Warm low-angle sun comes through a sheer curtain. Palette of warm beige, soft mint and white. Keep the top quarter as a plain soft beige wall and keep the middle band free of objects. Both products are visible and sharp. Skin looks real, with natural texture, not retouched.

### `write.allbirds.colorway-direction`

- **problem-solution** · "Soggy feet on the morning commute?" · [Stay dry downtown]  
  Shot: low side-profile shot of the Women's Wool Runner-up Mizzle in Medium Grey with its light grey sole, sitting in the lower third of the frame on a wet city sidewalk with a shallow puddle beside it. Light: soft overcast morning light, diffuse and even. Surface and palette: wet grey pavement and muted grey stone, with off-white and mushroom tones. Text space: a plain, blurred grey building wall and soft pale sky fill the top third and the middle band stays clear of detail. The shoe is in focus and fully visible.
- **feature** · "Fluorine-free shield keeps feet dry" · [See the grey pair] · price  
  Shot: tight close-up of the high-top upper of the Women's Wool Runner-up Mizzle in Medium Grey, with the fine merino wool texture and tiny water droplets beaded on its surface, placed off-centre in the lower half of the frame. Light: crisp, directional side light from one source for clear detail. Surface and palette: a seamless off-white studio backdrop with soft grey tones. Text space: the upper third and the middle band are plain, soft off-white gradient with no detail. The product is sharp and fully in focus.
- **lifestyle** · "Walk out ready, rain or shine" · [Take the commute]  
  Shot: medium-wide shot of a city crosswalk at dusk, with the Women's Wool Runner-up Mizzle in Medium Grey on a person's feet in the lower part of the frame as they step off the curb, the shoe sharp and clearly visible. Light: warm streetlamp glow mixed with soft blue dusk light, reflected on wet asphalt. Surface and palette: muted greys, navy and off-white in the blurred background. Text space: the top third is a clean, blurred city sky and wall, and the middle band is an open, uncluttered stretch of wet street.

### `write.allbirds.four`

- **problem-solution** · "Plush comfort without the bulk" · [See the marigold]  
  In-hand shot: a single Sunny Marigold ankle sock held between two fingertips, sitting in the lower-middle of the frame, with the toe pointing down and the cuff catching light. Crisp soft studio light from the left casts a gentle shadow onto a plain pale grey wall. Palette is muted grey and off-white with the marigold yellow as the only strong colour. Keep the top third and the middle band as clean, empty grey wall with no product or detail, so the headline and button have room.
- **lifestyle** · "Built for the walk to the train" · [Get the marigold]  
  Worn shot: a person's ankle and foot in a Sunny Marigold ankle sock, mid-stride on a sunlit pavement, with the sock and shoe edge sharp in the lower half of the frame. Low golden morning sun comes from behind and to the side, warm and soft. Background is a simple blurred street of pale stone and off-white walls in muted natural tones. The upper third and the middle band stay as soft, blurred pale sky and wall with no product or busy detail, leaving clean space for the headline and button.
- **gift** · "A bright gift for the one who walks" · [Gift the marigold] · price  
  Overhead flat lay: one Sunny Marigold ankle sock placed neatly on a warm cream linen cloth, slightly off-centre in the lower half, with a plain kraft tag tucked beside it. Warm lamp light from one side at dusk gives a soft, cosy glow and gentle falloff. Palette is cream, oatmeal and mushroom with the marigold sock as the bright accent. Keep the top band and the middle band as plain, smooth cream linen with no product or props, so the headline and button sit on clean space.
- **feature** · "Cushioned heel and toe, 0.6 oz" · [See the details]  
  Macro close-up: the heel and toe area of a Sunny Marigold ankle sock, filling the lower two-thirds of the frame with the fine knit texture sharp and clearly in focus. Crisp studio light grazes across the fabric from the side to show the soft cushioned knit. The background is a plain, blurred navy wall. The top quarter and the middle band are clean, smooth navy with no product or detail, leaving clear high-contrast space for the headline and button.

### `write.allbirds.offer`

- **gift** · "A cozy gift for your favorite people" · [Gift the slippers] · price  
  Shot: side-profile of one Allbirds Wool Slipper in Light Tan, placed low and centered in the bottom third of the frame on a plain surface, with no other objects. Light: soft window light from the left, calm morning mood. Surface and palette: warm off-white backdrop with a muted mushroom-toned linen beneath the slipper, natural and quiet. Text space: a clean, plain off-white wall fills the top 15-35% and the middle band at 45-63% stays empty and high-contrast, with no product or detail there.
- **feature** · "Soft wool with a sugarcane midsole" · [Feel the support]  
  Shot: tight close-up three-quarter view of one Light Tan slipper's heel and sole edge, the product sharp and filling the lower half of the frame. Light: crisp studio light raking gently across the fluffy lining and the sole, clean and precise mood. Surface and palette: plain light grey seamless backdrop with off-white tones, muted and natural. Text space: the upper 15-35% of the frame is a soft, plain grey gradient and the 45-63% band is clear, high-contrast negative space with no product or busy detail in it.
- **lifestyle** · "Slip on and stay in all weekend" · [Slide them on] · price  
  Shot: wide shot of a person's bare-socked foot wearing one Light Tan slipper, resting on a low sofa in a simple living room, the product visible and in focus in the lower frame. Light: warm lamp light at dusk, cozy and relaxed mood. Surface and palette: soft beige sofa, off-white walls and a grey throw, everyday and muted. Text space: the upper 15-35% is a plain, blurred off-white wall and the 45-63% band is a clean, uncluttered area of the wall, kept free of the product and furniture detail.

### `write.allbirds.thin-exclude`

- **social-proof** · "Eucalyptus tree fiber, not synthetics" · [Find your pair] · price  
  Shot: tight side-profile of one Jet Black Women's Tree Runner resting on a flat surface, sharp focus, sitting in the lower-middle of the frame with the rest of the frame left open. Light: soft window light from the left, gentle shadow falling to the right, calm and even. Surface and palette: a seamless matte off-white backdrop with muted grey tones, clean and simple like the brand's plain-background product imagery. Text space: the top third of the frame is a plain, empty off-white wall for the headline, and the band around the middle-lower area is clear, untextured backdrop for the button. Nothing else in the scene.
- **lifestyle** · "Walk all day and still feel easy" · [Slip into comfort] · price  
  Shot: low wide shot at ground level showing one Jet Black Women's Tree Runner in side profile on a sunlit path, placed in the lower third, with a soft, blurred pedestrian walkway receding behind it. Light: low golden morning sun from behind and to the side, warm and relaxed. Surface and palette: pale stone pavement and a clear open sky in soft cream and muted grey tones, simple everyday setting. Text space: the upper 15-35% of the frame is open, plain sky for the headline, and the 45-63% band is a clean blurred area of pavement for the button. The product stays sharp and is the only detail in the lower third, with the wearer shown only as an out-of-focus ankle and hem at the edge, if at all.
- **gift** · "A gift for the one who walks everywhere" · [Gift the pair] · price  
  Shot: medium close-up of one Jet Black Women's Tree Runner, side profile, set on a light wooden table in the lower-middle of the frame, presented as a considered gift for someone else. Light: warm lamp light at dusk, soft and inviting, with a gentle glow on the shoe's upper. Surface and palette: a warm off-white and natural wood-toned setting in muted tones, kept minimal with no other objects competing. Text space: the top 15-35% of the frame is a plain, soft warm wall with a gradient fade for the headline, and the 45-63% band is a clean, uncluttered part of the tabletop or wall for the button. No extra packaging, props or text in the scene.

### `write.fellow.colorway`

- **problem-solution** · "Precise brew without the guesswork" · [Find your brew] · price  
  In-hand close-up: a hand rests on the control panel of the matte white Aiden Precision Coffee Maker at the right edge of the frame, with the unit sitting in the lower half and its carafe sharp and fully visible. Soft morning window light from the left, airy and calm. Palette of white, pale oak and soft grey in a bright minimalist kitchen. Keep the top 15-35% of the frame as a plain, empty white wall and the 45-63% band as a clean, uncluttered blurred counter with no product or detail there. The product is sharp and clearly visible, with no text in the image.
- **social-proof** · "Designed in San Francisco" · [See the Aiden]  
  Tight close-up of the matte white Aiden Precision Coffee Maker's front panel and digital display, angled slightly from the side, filling the lower half of the frame. Crisp, bright studio-style light with a clean highlight on the matte finish. Palette of matte white, warm wood accents and a pale neutral background. Leave the top third of the frame as a smooth, plain white wall and the middle band as blurred, empty white space with no product or busy detail. The product is in sharp focus; no text in the image.
- **feature** · "Cold brew in hours, not overnight" · [Shop the Aiden]  
  Low-angle shot at counter level of the matte white Aiden Precision Coffee Maker with its carafe in sharp focus, placed in the lower third of the frame. Warm, bright late-morning sun from a window at the right casts soft shadows across the counter. Palette of white, pale oak and soft grey in a minimalist kitchen with an open shelf blurred behind. Keep the top 15-35% of the frame as a plain white wall and the 45-63% band as clean, empty blurred counter with no product. The unit and carafe are sharp and fully visible; no text in the image.

### `write.fellow.thin`

- **lifestyle** · "Cold drinks, a slower afternoon" · [See the set] · price  
  Shot: medium close-up in a real home kitchen, the Carter 2-in-1 Chill Set in the exact colorway from the product photo sitting on a wooden counter, one glass lifted slightly toward the frame so the product is in hand-level focus. Light: soft late-afternoon window light from the left, gentle and warm. Surface and palette: pale wood counter, cream and warm-white tones with muted green accents echoing the brand's matte imagery. Text space: a plain, pale wall fills the upper third as clean negative space, and the lower-middle counter area stays uncluttered and softly blurred for the button. The product is sharp and fully visible, with no text in the scene.
- **gift** · "The drinkware gift they'll reach for" · [Gift the Carter set] · price  
  Shot: tight overhead flat lay of the Carter 2-in-1 Chill Set in its exact product colorway, arranged neatly on a plain light surface with the pieces set in a tidy pair. Light: crisp studio light from above-right, clean and even, with soft shadows. Surface and palette: a seamless warm off-white backdrop with a single natural wood tone at the edge, matching the brand's clean product imagery. Text space: the top fifth of the frame is a plain, softly graded backdrop kept empty for the headline, and the middle band below the set is open, uncluttered negative space for the button. The product is sharp and fully in frame, with no text in the scene.
- **social-proof** · "Designed in San Francisco" · [Shop the set] · price  
  Shot: wide shot of the Carter 2-in-1 Chill Set in its exact product colorway standing on a clean counter in a bright room, placed off-center so the product is clearly visible and in focus. Light: bright, cool daylight through a large window, calm and airy. Surface and palette: a white countertop and soft grey-white walls with a blurred view of an out-of-focus window behind, keeping the palette neutral and minimal like the brand's imagery. Text space: the upper quarter of the frame is a plain, bright wall kept clear for the headline, and the band across the middle-lower frame is a soft, blurred background left open for the button. The product stays in sharp focus, with no text in the scene.

### `write.fellow.five-preferred`

- **feature** · "Pour-over quality, on your schedule" · [See the Aiden]  
  Tight close-up of the Aiden Precision Coffee Maker in matte black on a clean white countertop, carafe and digital display in sharp focus. Crisp studio light from the upper left casts a soft, clean shadow. Palette is off-white, matte black and a hint of warm wood. Keep the top 15-35% of the frame as a plain white wall and the 45-63% band as clean white negative space, with no product or detail there.
- **social-proof** · "SCA Certified, built for every cup" · [Shop the Aiden]  
  Eye-level, straight-on medium shot of the Aiden Precision Coffee Maker in matte black, centered on a plain white seamless backdrop, carafe in frame. Soft diffused overcast light with no harsh shadows. Palette is white, soft grey and matte black. Leave the top 15-35% as a clean blank white gradient and the 45-63% band as plain negative space, with no product or detail there.
- **problem-solution** · "Skip the guesswork at 6 a.m." · [Stop guessing today]  
  Wide shot at counter height in a home kitchen at sunrise, the Aiden in matte black on the counter with a filled carafe, a hand resting near the base as the brew runs on its own. Soft morning window light from the left. Palette is warm cream walls, pale wood and matte black. Keep the top band as a blurred plain wall and the 45-63% band as clear wall space, with nothing busy there.
- **lifestyle** · "Your morning, made on purpose" · [Make it yours]  
  Wide room shot of a sunlit home kitchen, the Aiden in matte black on a wooden counter beside a ceramic mug, low golden sun coming through a window. Palette is warm honey light, cream and matte black with wood tones. Product sits in the lower third of the frame. The upper 15-35% is a soft blurred window glow and the 45-63% band is plain pale wall, free of product or detail.
- **gift** · "For the one who owns every gadget" · [Gift the Aiden] · price  
  Three-quarter overhead shot of the Aiden Precision Coffee Maker in matte black on a warm, smooth tabletop, with a single paper filter beside it. Warm lamp light at dusk, soft glow falling from one side. Palette is deep warm neutral, cream and matte black. Keep the top 15-35% as a dim, blurred wall and the 45-63% band as clear tabletop negative space, with no product or detail there.

### `rewrite.revise.loopy-shorter`

- **social-proof** · "70,000+ five-star reviews" · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  Medium shot of a woman standing on a sandy beach, her phone held at center with one finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera and stay sharp. A latte in her other hand sits at the same height, held at her side. Low golden-hour sun from the left warms pale sand and soft turquoise water. Keep the top third a clean, soft sky gradient and the band just below the phone a plain, blurred stretch of sand, free of the product and busy detail.

### `rewrite.revise.dieux-gift`

- **gift** · "Gift for dry skin that's hard to please" · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [Take a closer look] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  Simple, uncluttered shot: three illustrated salmon tins of the Fly By Jing Chili Crisp three-pack stand in a neat row across the lower part of the frame, the front tin fully facing the camera and in sharp focus. Nothing else in the picture: no hands, no food, no props. Soft warm late-afternoon light falls gently from one side, with short soft shadows under the tins. Plain powder-blue tabletop and a smooth blue backdrop, with a calm, cheerful feel. Keep the top third and the middle band down to the button zone clear, plain blue negative space with no products or detail there.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  Low side-profile tracking shot of a runner's leg mid-stride on a park path, the Sunny Marigold ankle sock sharp at the ankle, heel and toe, sitting about two-thirds down the frame. Early morning sun filters softly through trees and warms the path. Palette: muted green blur, pale sky, and the marigold sock as the brightest accent. Keep the top third a clear pale sky with no detail, and keep the band from 45 to 63 percent a softly blurred, plain path with no objects in it.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  Overhead flat-lay close-up of the Alpine Green case face-up on a pale oak desk, sharp and centered. One fingertip rests on the edge beside the matching green loop. Bright summer sun streams through a sheer curtain, airy and warm, while the pebbled matte finish stays free of gloss. Palette of sunny white, butter-yellow and soft sky-blue, with fresh flowers only at the far edges. Keep the top third and lower-middle band as bright, plain sunlit wall and pale wood, free of objects.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Two bestsellers. One very good gift." · [Give the Kit] · price  
  Overhead flat lay, shot straight down. The open star-patterned metal tin sits in the lower-left quarter, with the full-size blue Deliverance serum pump lying beside it and the silver Instant Angel moisturizer tube resting diagonally in front, both in sharp focus and fully visible. Warm lamp light from the upper right at dusk casts a soft amber glow and gentle shadows across the objects. Surface is warm oatmeal linen with a dark charcoal slate edge at the bottom. Keep the top 15-35% a plain, soft cream gradient, and keep the middle band (45-63%) an empty, blurred linen field. No hands, no people, no text in the scene.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Arms full? Your phone stays put." · [Pick your loop]  
  Tight close-up, shot in hand from a slight low angle: a woman's hands at a front door, keys in one hand, a travel coffee cup in the other, a school bag strap over her shoulder. Her phone sits in the lower third at waist height with one finger slipped through the Blonde Tortoise loop, the case sharp and clearly visible. Late-afternoon sun comes through a side window beside the door, warm, soft and low, giving a cosy golden glow. Setting: a light oak hallway and pale grey entry wall, muted warm palette where the tortoise tones read clearly. Keep the top 15-35% a plain pale wall and the 45-63% band a clean, softly blurred hallway wall, with no product or busy detail in those zones.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Feet tired by evening? Ease in." · [Ease into it] · price  
  Wide shot from across a sunlit hallway with a dark polished concrete floor. One Light Tan Wool Slipper sits in clear side profile on the floor at mid-frame, with a person's other foot in grey trousers just stepping into it from the left edge, slightly out of focus. Low golden late-afternoon sun falls through a tall window at the far end, catching the floor's hard sheen. A plain pale wall fills the top third, and the calm, uncluttered concrete in the lower-middle band stays clear of detail.

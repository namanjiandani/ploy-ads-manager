# Eval `briefs`: 2026-12-09, commit `20e0fee+dirty`

Model `anthropic/claude-sonnet-5.5`; prompt briefs@3 · brief_rewrite@3 · `2c5076693d`; all 29 × 1. 41s, brief calls $0.355 (140,183 tokens), judges $0.00. One write or rewrite p50 5.3 s, p90 16.8 s; cache hit 56% of input tokens; 4 attempts needed the repair call.

Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.

| Metric | All | Tuned | Hold-out | Bar |
|---|---|---|---|---|
| Pass (every deterministic check) | 100% (29/29) | 100% (22/22) | 100% (7/7) | |
| first_pass_clean | 89% (26/29) | 90% (20/22) | 85% (6/7) | ≥ 85% |
| Copy lint (price, hype, sample line, avoid) | 100% (29/29) | 100% (22/22) | 100% (7/7) | 100% |
| direction_adherence (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| revise_locality (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| product_grounding (n) | n/a (0) | n/a | n/a | ≥ 0.95 |
| creative_quality (n) | n/a (0) | n/a | n/a | ≥ 0.85 |

| Check | Pass |
|---|---|
| first_pass_clean | 89% (26/29) (bar ≥ 85%) |
| final_valid | 100% (29/29) (bar 100%) |
| no_price_or_discount_in_copy | 100% (29/29) |
| no_hype_words | 100% (29/29) |
| no_sample_line_copy | 100% (29/29) |
| avoid_respected | 100% (29/29) |
| angles_distinct | 100% (29/29) |
| scenes_distinct | 100% (29/29) |
| angle_locked_on_revise | 100% (11/11) |

Angle mix over 57 written briefs: offer 5%, problem-solution 25%, social-proof 23%, lifestyle 14%, gift 14%, feature 19%. Used in / sets where allowed: offer 3/3, problem-solution 14/17, social-proof 13/18, lifestyle 8/18, gift 8/18, feature 11/18.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 1/1 | 1/1 |  |  |
| `write.loopy.notes` | notes |  | 1/1 | 0/1 |  |  |
| `write.loopy.offer` | offer |  | 1/1 | 0/1 |  |  |
| `write.loopy.thin` | thin | yes | 1/1 | 1/1 |  |  |
| `write.loopy.direction` | direction |  | 1/1 | 1/1 |  |  |
| `write.fishwife.normal` | normal |  | 1/1 | 1/1 |  |  |
| `write.fishwife.trio-direction` | kit |  | 1/1 | 1/1 |  |  |
| `write.fishwife.offer` | offer | yes | 1/1 | 0/1 |  |  |
| `write.dieux.avoid-rules` | notes |  | 1/1 | 1/1 |  |  |
| `write.dieux.kit` | kit |  | 1/1 | 1/1 |  |  |
| `write.dieux.duo-direction` | kit |  | 1/1 | 1/1 |  |  |
| `write.allbirds.colorway-direction` | colorway |  | 1/1 | 1/1 |  |  |
| `write.allbirds.four` | colorway | yes | 1/1 | 1/1 |  |  |
| `write.allbirds.offer` | offer |  | 1/1 | 1/1 |  |  |
| `write.allbirds.thin-exclude` | thin |  | 1/1 | 1/1 |  |  |
| `write.fellow.colorway` | colorway |  | 1/1 | 1/1 |  |  |
| `write.fellow.thin` | thin | yes | 1/1 | 1/1 |  |  |
| `write.fellow.five-preferred` | normal |  | 1/1 | 1/1 |  |  |
| `rewrite.revise.loopy-shorter` | revise |  | 1/1 | 1/1 |  |  |
| `rewrite.revise.loopy-beach` | revise |  | 1/1 | 1/1 |  |  |
| `rewrite.revise.dieux-gift` | revise |  | 1/1 | 1/1 |  |  |
| `rewrite.revise.allbirds-cta` | revise | yes | 1/1 | 1/1 |  |  |
| `rewrite.revise.fellow-green` | revise |  | 1/1 | 1/1 |  |  |
| `rewrite.regenerate.fishwife-simpler` | regenerate |  | 1/1 | 1/1 |  |  |
| `rewrite.regenerate.allbirds-run` | regenerate | yes | 1/1 | 1/1 |  |  |
| `rewrite.regenerate.loopy-summer` | regenerate |  | 1/1 | 1/1 |  |  |
| `rewrite.fresh.dieux-kit-gift` | fresh |  | 1/1 | 1/1 |  |  |
| `rewrite.fresh.loopy-problem` | fresh |  | 1/1 | 1/1 |  |  |
| `rewrite.fresh.allbirds-slipper` | fresh | yes | 1/1 | 1/1 |  |  |

## First attempt of each case

### `write.loopy.sale`

- **problem-solution** · "Dropped it again? Not with a loop." · [Stop the drop]  
  A woman in a bright kitchen carries a coffee cup and a tote bag in one hand while her other hand scrolls her phone, her finger through the loop of the Sand Dollar Checkered Loopy case, clearly visible and in focus. The phone stays secure as she walks. Natural morning window light, casual unposed feel, waist-up shot at eye level. Keep the upper and middle of the frame a calm, plain light wall.
- **social-proof** · "70,000+ five-star reviews. Loop in." · [See why] · price  
  Close-up of a woman seated at a cafe table with a coffee cup and sunglasses nearby, holding the Sand Dollar Checkered Loopy case with one finger through the loop, checkered pattern and matte finish sharp and in focus. Soft warm afternoon light, shallow depth of field, slightly high angle. Keep the upper and middle of the frame a calm, blurred neutral background.
- **feature** · "Dropped from 8 ft. Still in one piece." · [Find your case] · price  
  The Sand Dollar Checkered Loopy case lies on a light wooden surface next to its matching microfiber bag, with the Sand Dollar loop clearly visible against the checkered matte back. Bright, clean daylight from the side, tight overhead-angled product shot with crisp detail. Keep the upper and middle of the frame a plain, soft, uncluttered pale background.

### `write.loopy.notes`

- **problem-solution** · "Dropped it again? Loop it. Stop it." · [Find your fit]  
  A woman in a bright sunlit kitchen carries a grocery tote on one arm and a coffee in the other hand, her index finger through the loop of the Blonde Tortoise Loopy Case, phone held securely and clearly visible and in focus. Natural, unposed, airy daylight with soft white tones. Keep the upper and middle of the frame calm with a plain pale wall; the product sits in the lower half.
- **social-proof** · "70,000+ five-star reviews. Loop in." · [See why] · price  
  Close-up of a woman's hand at a sunny cafe table, finger through the loop of the Blonde Tortoise Loopy Case, sunglasses and a coffee cup softly blurred nearby. The semi-transparent tortoise pattern and glossy finish are sharp and clearly visible. Warm bright morning light, soft cream background. Upper and middle of the frame stay clean and uncluttered, with the product in the lower half.
- **feature** · "8 ft. drop tested. Still gorgeous." · [See the finish] · price  
  The Blonde Tortoise Loopy Case lies on an open journal on a light wooden desk by a window, semi-transparent tortoise design and gloss finish catching crisp daylight, with the matching microfiber bag folded beside it. Fresh, bright, natural styling. Shot from slightly above, the product in focus in the lower half of the frame. Upper area is a calm, plain pale wall with no clutter.

### `write.loopy.offer`

- **offer** · "Holiday cases, dressed for the season" · [Shop holiday cases] · price  
  Bright holiday-morning flat lay on a white marble counter: the Gingerbread Lane Loopy Case with its Candy Red Super Loop, clearly visible and in focus, beside a mug of cocoa and a few cookies. Shot from above at a slight angle with soft window light. Keep the upper and middle of the frame as clean, plain marble. Product in the lower third.
- **problem-solution** · "Butterfingers? Loop it. Drop-proof." · [Stop the drop]  
  Casual candid shot of a woman in a cozy knit sweater juggling a coffee cup and shopping bags on a sunny sidewalk, her finger through the Candy Red loop of the Gingerbread Lane case, phone held securely and clearly visible. Natural daylight, eye-level framing, soft blurred neutral building wall behind. Keep upper and middle frame calm, with the action in the lower half.
- **social-proof** · "70,000+ five-star reviews. Wow." · [See why]  
  Mirror-selfie style shot in a bright, tidy hallway: a woman in a cream sweater holds up the Gingerbread Lane Loopy Case, finger through the Candy Red loop, design and loop clearly visible. Warm indoor lamp light, a small festive garland low in the frame. Keep the upper and middle of the frame a plain, soft light wall.

### `write.loopy.thin`

- **problem-solution** · "Butterfingers? Loop a finger through." · [Stop the drop]  
  A woman in a sunny kitchen carries a tote bag and a coffee cup in one hand while her other hand holds a phone in the Midnight Leopard Loopy Case, finger through the loop, phone steady. The leopard pattern and loop are clearly visible and in focus. Natural bright window light, shot at a casual waist-up angle. Keep the upper and middle of the frame a calm, plain light wall with no clutter.
- **social-proof** · "70,000+ five-star reviews. Wow." · [See why] · price  
  Close-up mirror selfie of a smiling woman in a bright hallway holding the Midnight Leopard Loopy Case with her finger through the loop. The leopard design and loop are sharp and clear. Soft, even daylight and a relaxed, unposed feel. Keep the upper and middle of the frame a calm blank wall, with the subject low in the frame.
- **lifestyle** · "Leopard print. Zero fumbling." · [Find your fit]  
  A woman sits at an outdoor cafe table with an iced coffee and sunglasses. She holds a phone in the Midnight Leopard Loopy Case with her finger through the loop, relaxed and scrolling. The case pattern and loop are clearly visible and in focus. Warm golden afternoon light, a shot from slightly above. Keep the top and middle of the frame a soft, blurred sky or plain background.

### `write.loopy.direction`

- **lifestyle** · "Latte in one hand. Phone in the other." · [See Java Dots]  
  Medium shot of a woman at a window seat in a cozy cafe on a slow Saturday morning, holding a latte in one hand and the Java Dots case from the photo in the other, a finger through the Cocoa Brown loop. Soft warm morning window light, cream and brown tones. The case's brown design with black dots and its loop are clearly visible and in focus. Upper half of the frame is a calm plain cream wall.
- **problem-solution** · "Phone slipping? Slip a finger in." · [Find your grip]  
  Over-the-shoulder shot of a woman at a cafe counter, balancing a paper cup and a pastry bag while one finger sits securely through the Cocoa Brown loop of the Java Dots case from the photo, phone held steady and one-handed. Warm golden indoor light, brown and cream palette. The dotted case and loop are sharp and clear. Keep the upper frame a soft, blurred cream wall.
- **social-proof** · "70,000+ five-star reviews. Your turn." · [Try it 30 days] · price  
  Flat-lay close-up from above of the Java Dots case from the photo on a cream linen tablecloth beside a ceramic coffee cup, a small journal and sunglasses, with the matching microfiber bag tucked beside it. Soft diffused daylight, warm brown and cream tones. The brown case with black dots and the Cocoa Brown loop are crisp and fully visible. Place the items in the lower half and leave the top half empty cream surface.

### `write.fishwife.normal`

- **problem-solution** · "Plain rice again? Spoon this on." · [Fix dinner]  
  Overhead-leaning tabletop shot in bright morning window light. The real 3-pack of Smoked Salmon with Fly By Jing Chili Crisp tins sits on a pale counter, one tin opened with glistening salmon and chili crisp being spooned over a plain white rice bowl. Sunny, colorful, casual kitchen feel. Keep the upper and middle of the frame a calm, plain pale wall or soft background.
- **gift** · "For the friend who loves heat." · [Gift the 3-pack] · price  
  Eye-level hero shot in warm late-afternoon light on a simple wooden table. The real 3-pack of Smoked Salmon with Fly By Jing Chili Crisp tins is lined up together, their illustrated art facing the camera, with a toasted baguette and a small board beside them. Cheerful, no holiday props. Keep the upper and middle of the frame calm with a plain soft-toned wall.
- **feature** · "Smoked salmon. Sichuan chili crisp." · [Taste the combo]  
  Close macro-style shot with bright, crisp side light. One opened tin of the real Smoked Salmon with Fly By Jing Chili Crisp shows glistening salmon topped with chili crisp, a fork lifting a flake, with the other tins closed behind it. Set on a clean pantry shelf or counter. Keep the upper and middle of the frame soft, plain and uncluttered.

### `write.fishwife.trio-direction`

- **problem-solution** · "Chips again? Put out something hot." · [Heat up the snacks] · price  
  Casual game-day coffee table, shot from a slightly high three-quarter angle in warm late-afternoon window light. The three opened tins from The Spicy Trio (Sichuan Chili Crisp Smoked Salmon, Slow Smoked Mackerel with Chili Flakes, Sardines with Hot Pepper) sit on a wooden board beside toasted baguette slices, a half-empty bowl of plain chips pushed aside. Friends' hands reach in for the fish. Upper and middle of frame calm: plain light wall and soft blurred sofa.
- **social-proof** · "Tins so pretty they're art. Then spicy." · [Grab the trio]  
  Bright, eye-level straight-on shot in cheerful midday light. The three illustrated tins from The Spicy Trio stand closed in a row on a kitchen counter, one opened with fish glistening in oil, next to baguette toasts and a snack board. Friends' blurred hands and a muted game on a TV far in the background. Upper and middle of the frame stay a plain pale wall, uncluttered.
- **lifestyle** · "Fourth quarter. Fingers a little spicy." · [Build your board] · price  
  Cozy evening living room, low close-up angle in warm lamp light with a faint glow of a TV. The Spicy Trio's three tins, opened, sit on a grazing board with toasted baguette and crackers on the coffee table. Friends in the soft-focus background lean in, laughing, grabbing bites. Keep the top and middle of the frame a calm, softly blurred wall.

### `write.fishwife.offer`

- **offer** · "Free shipping. Salmon, sorted." · [Shop the 3-pack] · price  
  Top-down shot of three brightly illustrated Fishwife smoked salmon chili crisp tins lined up on a sunlit pale kitchen counter, one tin opened with glistening salmon and red chili crisp beside a bowl of steamed rice. Soft morning window light, cheerful and colorful. Keep the upper and middle of the frame calm with a plain soft-toned wall or blank counter space. No holiday props.
- **gift** · "For the friend who has it all. Almost." · [Gift the 3-pack] · price  
  Eye-level shot of three illustrated Fishwife smoked salmon chili crisp tins stacked and fanned on a clean light wooden table, with a small snack board of toasted baguette slices blurred in the foreground. One tin is opened, salmon glistening in chili oil. Warm late-afternoon side light, playful and inviting. Upper and middle of the frame kept as a calm plain wall. No holiday props.
- **feature** · "Smoked salmon with a Sichuan kick." · [Taste the Sichuan]  
  Close-up, slightly low angle of an opened Fishwife smoked salmon with Fly By Jing chili crisp tin, salmon flakes glistening with red chili crisp, a fork lifting a piece over a rice bowl. Two closed tins sit softly behind. Bright, punchy daylight with a colorful tabletop feel. Top and middle of the frame stay a calm, plain pastel background.

### `write.dieux.avoid-rules`

- **problem-solution** · "Dry by noon? Meet the 2.5% peptide fix." · [Find your fix]  
  A person in their 30s by a bright bathroom window, dabbing the white Instant Angel tube's cream onto a dry cheek, tube held in the other hand, label clearly visible. Skin shows real texture, fine lines and slight dryness, unretouched, with a soft dewy finish where the cream is applied. Soft morning daylight, pale tile. Upper and middle of frame are a calm plain pale wall, subject sits in the lower half.
- **social-proof** · "4.6 stars. 2,487 reviews. One tube." · [See why] · price  
  Close-up product shot of the white Instant Angel Lipid-Rich Firming Moisturizer tube standing upright on a pale blue surface, label sharp and in focus, with a thick white swipe of cream beside it. Crisp, clean studio light with soft shadows. A person's hand with natural, unretouched skin texture rests near the tube. Top and middle of the frame are a smooth, uncluttered light blue backdrop.
- **feature** · "Rich, never heavy. Fragrance-free too." · [Shop the texture]  
  Macro shot of a fingertip lifting a thick, creamy scoop of Instant Angel moisturizer beside the white tube, which stands upright and in focus with its label visible. The cream looks rich yet soft and smooth. A bit of real, unretouched skin texture shows on the finger. Warm side light on a soft pale blue background. Keep the upper and middle of the frame a calm, empty blue, with the product in the lower third.

### `write.dieux.kit`

- **gift** · "Two award winners. One gift tin." · [Gift the kit] · price  
  The Star-Powered Skin Kit from the photo: the blue Deliverance serum pump bottle and the silver Instant Angel moisturizer tube, standing in front of the star-patterned metal tin, all sharp and in focus. They sit on a pale wooden table in soft late-afternoon window light, with a loose ribbon and a blank paper tag beside them. Close, slightly low angle. Keep the upper and middle of the frame a calm, plain warm-cream wall with plenty of empty space.
- **problem-solution** · "Redness, dark spots? Serum, then cream." · [See the kit]  
  A person with natural, unretouched skin, showing a little real redness on the cheeks, stands at a bright bathroom sink and smooths the blue Deliverance serum from the kit onto one cheek. The serum bottle and the moisturizer tube sit clearly in focus on the counter at the bottom of the frame. Cool, soft morning daylight, honest close-up framing. Keep the upper and middle of the frame a calm, plain pale-blue tiled wall with no clutter.
- **social-proof** · "Rated 4.6 by 2,487 Angel fans." · [Try the mini]  
  A customer with short hair and silver earrings holds the Instant Angel moisturizer tube from the kit next to their face, fingers resting near the chin. Their skin shows real texture and is not retouched. The tube is in sharp focus in the lower half of the frame. The setting is a clean, light-blue studio backdrop with soft diffused light. Keep the upper and middle of the frame an empty, smooth, plain light-blue area.

### `write.dieux.duo-direction`

- **problem-solution** · "New lines at 40? Meet your duo." · [Smooth the look] · price  
  A woman in her 40s with natural, unretouched skin stands by a bright bathroom window, lightly touching her cheek near the eye. The Repair & Firm Duo, a dark blue serum bottle and a white moisturizer tube, sits clearly in focus on a pale counter in the lower third. Soft morning daylight, clean and modern. Keep the upper and middle of the frame a calm, plain pale wall.
- **social-proof** · "4.6 stars. 2,487 reviews. One barrier." · [See why]  
  Close product shot of the white Instant Angel firming moisturizer tube and the dark blue repair serum bottle standing together on a light blue surface, a drop of moisturizer beside them. Crisp, even studio light with soft shadows. Camera slightly low and straight on. Keep the upper and middle of the frame a smooth, empty light blue backdrop.
- **feature** · "Redness, lines, dark spots. One serum." · [Meet the duo] · price  
  The dark blue serum bottle with a single drop on its pump cap, beside the white firming moisturizer tube, both sharp and in focus. They stand on a clean pale stone shelf in front of a translucent sphere. Cool, diffused daylight with gentle reflections. Product group sits in the lower half. Keep the top and middle of the frame a calm, soft neutral background.

### `write.allbirds.colorway-direction`

- **problem-solution** · "Soggy socks by 9am? Not today." · [Beat the rain] · price  
  A woman's feet in the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, mid-stride across a wet city crosswalk, puddle splashing off the toe while the shoe stays clean and in sharp focus. Low three-quarter angle, soft overcast morning light, muted grey street tones. Keep the upper and middle of the frame a calm, blurred grey building wall and rainy sky with no signs or clutter.
- **feature** · "Merino wool with a rain shield." · [See how it works]  
  Close side-profile of the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole resting on a wet stone step, water beads rolling off the wool upper. Crisp macro detail, cool diffused rain light, shoe sharp and centered in the lower half. Upper and middle of frame a soft, plain, out-of-focus pale grey wall with no text or objects.
- **lifestyle** · "Rainy commute. Light, bouncy steps." · [Find your pair]  
  A woman walking toward a tram stop on a rainy city morning, wearing the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, shown at knee height with the shoes clearly visible and in focus. Soft window-like gray daylight, wet pavement reflections, an umbrella edge at the side. Keep the top and middle of the frame a calm, misty, uncluttered sky and building backdrop.

### `write.allbirds.four`

- **problem-solution** · "Bulky socks? These weigh 0.6oz." · [Feel the difference]  
  Close, low-angle shot of a person's feet in Sunny Marigold yellow ankle socks, sliding into plain off-white sneakers on a pale wood floor. The socks are in focus and look light and smooth, not bunched. Soft morning window light, calm plain pale wall filling the upper and middle of the frame.
- **social-proof** · "Free shipping when you stock up." · [Shop socks] · price  
  Flat-lay of one pair of Sunny Marigold ankle socks, neatly folded, on a light oat-colored linen surface, shot from slightly above in clean soft daylight. The socks sit in the lower third, sharp and clearly visible. Upper and middle of the frame stay a plain, uncluttered neutral surface.
- **lifestyle** · "Gray Monday. Marigold ankles." · [Find your pair]  
  A commuter walking past a muted grey concrete wall, shot at ankle level, with rolled jeans showing Sunny Marigold yellow ankle socks and simple navy sneakers. The yellow pops against the muted tones. Overcast soft light, calm plain wall in the upper and middle of the frame.
- **gift** · "Small gift. Limited-edition sunshine." · [Gift a pair] · price  
  One pair of Sunny Marigold ankle socks tied loosely with plain kraft paper ribbon, resting on a soft mushroom-colored blanket. Warm side light, shallow depth of field, socks sharp in the lower half. Upper and middle of the frame are a smooth, plain, uncluttered backdrop.

### `write.allbirds.offer`

- **offer** · "Cozy just got cheaper. Gift it." · [Shop slippers] · price  
  Eye-level side-profile shot of a single Light Tan Allbirds wool slipper on a pale oak floor, crisp and in focus. A small wrapped gift box in kraft paper sits softly blurred beside it. Warm, low winter afternoon light from the side. Keep the upper and middle of the frame a calm, plain off-white wall.
- **gift** · "Cold toes on their list? Wrap these." · [Gift the slippers]  
  Top-down three-quarter shot of the Light Tan wool slipper resting on a folded cream blanket next to an open gift box with simple twine. The slipper is the clear hero, sharp and in focus. Soft, even daylight in muted natural tones. Leave the upper two-thirds of the frame a plain, uncluttered soft background.
- **feature** · "Plush fluff lining. Sugarcane cushion." · [See the details]  
  Close low-angle shot of the Light Tan wool slipper on a soft grey rug, its plush lining and thick midsole clearly visible and in focus. Gentle morning window light with a slight glow on the wool texture. Background is a plain, softly blurred neutral wall. Keep the top and middle of the frame calm and empty.

### `write.allbirds.thin-exclude`

- **feature** · "Eucalyptus fiber. Cool on your feet." · [See the Tree Runner]  
  Clean side-profile shot of the black Women's Tree Runner from the photo, sharp and in focus, resting on a pale stone step. Soft diffused morning daylight with gentle shadows. A few green eucalyptus leaves lie beside the shoe. Keep the upper and middle of the frame a calm, plain off-white wall with nothing in it. The shoe sits in the lower third.
- **lifestyle** · "Warm day. Long walk. Cool feet." · [Start walking]  
  A woman walks along a sunny city sidewalk, framed low so the black Tree Runner sneakers from the photo are clearly visible and in focus mid-step. Bright, warm late-morning light and muted natural tones. Her legs are in relaxed light trousers. Keep the upper and middle of the frame a soft, blurred pale wall and sky with no clutter. Simple, everyday mood.
- **gift** · "Easy on her feet. Easy to gift." · [Find her pair]  
  The black Women's Tree Runner from the photo, sharp and in focus, sits on a light oak table beside a plain kraft paper wrap and a loose linen ribbon. Do not show a shoebox or extra pairs. Soft warm window light from the side. Keep the upper and middle of the frame a calm, plain cream wall with nothing on it. Shot from a slightly elevated three-quarter angle.

### `write.fellow.colorway`

- **problem-solution** · "Pour-over taste. Without the standing." · [Meet Aiden]  
  The matte white Fellow Aiden Precision Coffee Maker from the photo, in focus, mid-brew with fresh coffee dripping into the carafe on a pale countertop. A bright minimalist kitchen with white walls and soft morning window light. Medium-close shot from slightly above counter height, a lone mug set beside it. Keep the upper and middle of the frame a calm, plain white wall.
- **feature** · "Cold brew in hours, not overnight." · [See how it works] · price  
  The matte white Fellow Aiden Precision Coffee Maker from the photo, sharp and centered low in the frame, with a glass of iced coffee beside it on a light stone counter. Cool, bright daylight in a clean minimalist kitchen with pale surfaces. Straight-on eye-level shot. Keep the upper and middle of the frame empty soft white wall.
- **social-proof** · "SCA Certified. Made by the Stagg team." · [Shop the Aiden] · price  
  The matte white Fellow Aiden Precision Coffee Maker from the photo, clearly visible and in focus, on a tidy white counter with a single ceramic mug beside it and a full carafe of coffee. Warm late-afternoon sun slants across a bright minimalist kitchen. Three-quarter angle, slightly low camera. Keep the upper and middle of the frame calm, a plain pale wall with no clutter.

### `write.fellow.thin`

- **social-proof** · "Stagg EKG makers. Now, drinkware." · [Meet the set]  
  The Carter 2-in-1 Chill Set from the product photo, exactly as pictured, sits in sharp focus on a pale stone countertop. Soft, even studio-style daylight and a clean minimal look, with a single matte kettle blurred far behind it. Shot at eye level, slightly off-center. The upper and middle of the frame are a plain, calm white wall with nothing on it.
- **gift** · "A gift for the design nerd." · [Gift the set] · price  
  The Carter 2-in-1 Chill Set from the product photo, exactly as pictured, rests on a light wooden table beside a simple kraft ribbon and a small blank card. Overhead three-quarter angle with warm, soft window light. The set is crisp and clearly the hero. The upper and middle of the frame are a smooth, uncluttered pale backdrop.
- **lifestyle** · "Pour one. Admire the design." · [Find your set]  
  The Carter 2-in-1 Chill Set from the product photo, exactly as pictured, sits on a tidy kitchen counter in a bright modern home, in focus. Late-afternoon golden light grazes it from the side, and a hand reaches in to enjoy it. Low, close angle with a softly blurred plant at the bottom edge. The upper and middle of the frame are a calm, plain light wall.

### `write.fellow.five-preferred`

- **feature** · "Cold brew in hours. Not overnight." · [See how it brews]  
  The Fellow Aiden Precision Coffee Maker from the product photo, in focus, with a glass carafe of dark cold brew and ice cubes beside it on a pale wood kitchen counter. Soft, bright daylight from a window at the side, with a clean minimal feel. Shot at a slight three-quarter angle at counter height. Keep the upper and middle of the frame a calm, plain light wall with nothing on it.
- **social-proof** · "From the makers of the Stagg EKG" · [Meet Aiden] · price  
  The Fellow Aiden Precision Coffee Maker from the product photo, centered and sharply lit, on a clean white seamless surface in a minimal studio-style product shot. Crisp, even light with a soft shadow below. Straight-on, eye-level view that shows off the design. Leave the top and middle of the frame as plain, uncluttered white space.
- **problem-solution** · "Too early to pour? Schedule it." · [Schedule your brew]  
  The Fellow Aiden Precision Coffee Maker from the product photo, in focus, brewing a fresh pot in a quiet home kitchen at dawn. A phone rests on the counter next to it, screen turned away. Cool blue-gray early light with a warm glow near the machine. Low, close angle on the counter. Keep the upper and middle of the frame a calm plain wall.
- **lifestyle** · "Just you, or the whole brunch." · [See the colors]  
  The Fellow Aiden Precision Coffee Maker from the product photo, in focus, with a full carafe on a bright home kitchen island. Two ceramic mugs sit nearby, with soft blurred brunch plates and a plant in the background. Warm late-morning sunlight, relaxed and lived-in. Wide, slightly elevated angle. Keep the upper and middle of the frame a calm plain wall or soft background.
- **gift** · "For the coffee nerd who has taste." · [Gift the Aiden] · price  
  The Fellow Aiden Precision Coffee Maker from the product photo, in focus, on a tidy counter in a creative home studio, with a plain kraft ribbon and unmarked wrapping paper folded beside it. Soft, warm evening light from a lamp, cozy and design-minded. Shot from a slightly raised front angle. Keep the upper and middle of the frame a calm, uncluttered soft-toned wall.

### `rewrite.revise.loopy-shorter`

- **social-proof** · "70,000+ five-star reviews. Wow." · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  A woman stands on a sunny beach in soft morning light. At the center of the frame, she holds her phone with a finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera. A latte in her other hand peeks in from the side at the same height. A clear pale sky fills the top third; the sand and calm sea fall softly out of focus across the lower-middle band.

### `rewrite.revise.dieux-gift`

- **gift** · "A gift for dry skin. Never greasy." · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [See the details] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  Three illustrated salmon packs stand side by side on a clean powder-blue table, front faces fully visible and in sharp focus. Nothing else is in the shot: no hands, no food, no props. Warm late-afternoon light falls softly from one side and casts a gentle shadow on the table. Shoot at a slight low angle, with the packs in the lower-middle of the frame. The top half is a plain, uncluttered powder-blue wall and tabletop.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  A runner mid-stride on a paved park path, caught from a low side angle so the Sunny Marigold ankle sock on the lead foot is sharp and fully visible above a simple grey sneaker. Soft early morning light with long gentle shadows and muted green trees blurred behind. Keep the upper and middle of the frame calm: a pale hazy sky and softly blurred lawn, with the runner's feet in the lower-middle band.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  An overhead detail photo of the Alpine Green case resting back-up on a cream journal in the center of a pale oak desk, with a sprig of lemon slices and a pair of sunglasses at the edge. One fingertip grazes the case beside the matching green loop. Bright, sunny midday light streams in with warm summery glow, catching the fine pebble texture without adding gloss to the matte finish. Frame the whole case sharply, leaving the top third and lower-middle band as bright, airy, uncluttered wood.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Skip the candle. Gift a glow-up." · [Find their gift] · price  
  Overhead flat lay on a warm blush-pink linen surface. The star-patterned metal tin sits open at center, with the full-size blue Deliverance serum pump and the mini Instant Angel tube nestled beside it, both sharp and clearly visible. A loose satin ribbon and a small blank kraft tag lie nearby. Soft, diffused morning light gives gentle shadows. Keep the top and middle of the frame as calm, empty blush linen.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Kids, coffee, keys. Phone stays put." · [Find your Loopy]  
  Candid 9:16 shot in a bright home entryway at the morning rush. A parent in a casual sweater balances a travel mug and a set of keys in one hand, while the other hand grips the phone with one finger through the loop of the Blonde Tortoise case, back toward camera, pattern and loop clearly in focus. A small child's backpack is softly blurred at the edge. Cool daylight from a front door, a plain pale grey wall filling the top and middle of the frame, and a blurred bench in the lower band.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Cold toes at 7am? Slip these on." · [Find your pair] · price  
  Bedside view on a pale oak floor at dawn, with cool blue-grey light from a window. One Light Tan Wool Slipper stands in clear side profile at mid-frame beside a rumpled linen bedsheet edge, the plush lining visible at the opening. A bare foot is stepping toward it from the side. The top third is a plain soft white wall, and the smooth floor keeps the lower-middle calm.

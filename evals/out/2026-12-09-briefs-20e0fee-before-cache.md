# Eval `briefs`: 2026-12-09, commit `20e0fee+dirty`

Model `anthropic/claude-sonnet-5.5`; prompt briefs@3 · brief_rewrite@3 · `2c5076693d`; all 29 × 1. 40s, brief calls $0.489 (141,301 tokens), judges $0.00. One write or rewrite p50 5.5 s, p90 17.1 s; cache hit 0% of input tokens; 4 attempts needed the repair call.

Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.

| Metric | All | Tuned | Hold-out | Bar |
|---|---|---|---|---|
| Pass (every deterministic check) | 100% (29/29) | 100% (22/22) | 100% (7/7) | |
| first_pass_clean | 86% (25/29) | 86% (19/22) | 85% (6/7) | ≥ 85% |
| Copy lint (price, hype, sample line, avoid) | 100% (29/29) | 100% (22/22) | 100% (7/7) | 100% |
| direction_adherence (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| revise_locality (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| product_grounding (n) | n/a (0) | n/a | n/a | ≥ 0.95 |
| creative_quality (n) | n/a (0) | n/a | n/a | ≥ 0.85 |

| Check | Pass |
|---|---|
| first_pass_clean | 86% (25/29) (bar ≥ 85%) |
| final_valid | 100% (29/29) (bar 100%) |
| no_price_or_discount_in_copy | 100% (29/29) |
| no_hype_words | 100% (29/29) |
| no_sample_line_copy | 100% (29/29) |
| avoid_respected | 100% (29/29) |
| angles_distinct | 100% (29/29) |
| scenes_distinct | 100% (29/29) |
| angle_locked_on_revise | 100% (11/11) |

Angle mix over 57 written briefs: offer 5%, problem-solution 25%, social-proof 19%, lifestyle 14%, gift 14%, feature 23%. Used in / sets where allowed: offer 3/3, problem-solution 14/17, social-proof 11/18, lifestyle 8/18, gift 8/18, feature 13/18.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 1/1 | 1/1 |  |  |
| `write.loopy.notes` | notes |  | 1/1 | 1/1 |  |  |
| `write.loopy.offer` | offer |  | 1/1 | 0/1 |  |  |
| `write.loopy.thin` | thin | yes | 1/1 | 1/1 |  |  |
| `write.loopy.direction` | direction |  | 1/1 | 1/1 |  |  |
| `write.fishwife.normal` | normal |  | 1/1 | 0/1 |  |  |
| `write.fishwife.trio-direction` | kit |  | 1/1 | 1/1 |  |  |
| `write.fishwife.offer` | offer | yes | 1/1 | 0/1 |  |  |
| `write.dieux.avoid-rules` | notes |  | 1/1 | 1/1 |  |  |
| `write.dieux.kit` | kit |  | 1/1 | 1/1 |  |  |
| `write.dieux.duo-direction` | kit |  | 1/1 | 0/1 |  |  |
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

- **problem-solution** · "Phone slipping again? Loop it on." · [Stop the drop]  
  A woman in a bright kitchen carries a coffee cup and a tote bag in one hand while her other hand holds her phone steady, finger through the loop of the Sand Dollar Checkered Loopy case, checkered pattern and loop clearly visible and in focus. Soft morning window light, eye-level candid shot. The upper and middle of the frame stay calm: a plain light wall with soft blur, nothing busy.
- **social-proof** · "70,000+ five-star reviews. Hello, grip." · [See why] · price  
  Close mirror-selfie style shot in a sunny hallway: a woman holds up her phone in the Sand Dollar Checkered Loopy case with her finger through the loop, case design sharp and clear. Warm natural daylight, slightly low angle, casual and unposed. The upper and middle of the frame show a plain softly lit wall with plenty of clean space.
- **feature** · "Dropped from 8 ft. Still smiling." · [Shop the case]  
  Top-down flat lay on a pale linen surface: the matte Sand Dollar Checkered Loopy case with its Sand Dollar with White Text Super Loop sits next to the matching microfiber bag, plus sunglasses at the edge. Crisp bright daylight with soft shadows, product sharp and centered in the lower half. The upper part of the frame is a calm, plain, empty surface.

### `write.loopy.notes`

- **problem-solution** · "Dropped it again? Not with a loop." · [Stop the drop]  
  A woman in a bright, sunny kitchen carries a coffee cup in one hand while her other hand holds her phone securely, index finger through the loop of the Blonde Tortoise Loopy case, glossy semi-transparent case clearly visible and in focus. Soft natural window light, casual unposed feel. Keep the upper and middle of the frame calm with a plain light wall, with the phone in the lower half.
- **social-proof** · "70,000+ five-star reviews. Loop in." · [See why] · price  
  Close-up of a woman's hand at a bright cafe table, finger through the loop of the Blonde Tortoise Loopy case, with sunglasses and a coffee cup nearby. The glossy semi-transparent tortoise design is sharp and clearly visible. Airy daylight, creamy neutral background, with the upper part of the frame calm and uncluttered and the subject in the lower half.
- **feature** · "Dropped from 8 ft. Still fine." · [Shop the case] · price  
  The Blonde Tortoise Loopy case lies on an open journal on a light wooden desk, with its matching microfiber bag folded beside it. The semi-transparent gloss finish catches soft daylight, and the loop is clearly visible. Bright, clean overhead-angle shot, with a plain pale wall or surface filling the upper and middle of the frame and the product in the lower third.

### `write.loopy.offer`

- **offer** · "Holiday cute. Holiday savings." · [Shop holiday cases] · price  
  Close-up of the Gingerbread Lane case with its Candy Red loop, held by a woman's finger through the loop, in a cozy bright kitchen with a mug of cocoa and festive baking blurred behind her. Warm natural window light, shot slightly from above at a casual angle. Case design and red loop sharp and fully visible. Upper and middle of the frame stay a calm, soft cream wall.
- **problem-solution** · "Dropped it again? Loop it. Keep it." · [Stop the drop]  
  A woman in a parked car on a bright morning, hands full with a coffee cup and a tote bag, phone in the Gingerbread Lane case dangling securely from her finger through the red loop. Case pattern and loop clearly visible and in focus. Side-window daylight, medium shot from the passenger seat. Upper frame kept calm with a soft blurred sky and plain background.
- **gift** · "For the friend who drops everything." · [Gift the case] · price  
  Flat-lay of the Gingerbread Lane case with its Candy Red loop beside its matching microfiber bag on a soft neutral linen surface, with a sprig of pine and a plain ribbon at the edges. Overhead shot in soft diffused daylight, product centered low in the frame and sharp. Upper and middle of the frame remain a clean, empty linen backdrop.

### `write.loopy.thin`

- **problem-solution** · "Butterfingers? Slip a finger through." · [Try the loop]  
  A woman in a bright, sunlit kitchen walks past the counter with a grocery bag in one arm, her phone in the other hand. The real Midnight Leopard Loopy Case is clearly visible and in focus, with her finger through the loop so the phone stays secure. Medium shot at a slight angle, soft natural morning light. Keep the upper and middle of the frame calm: a plain light wall, minimal clutter.
- **social-proof** · "70,000+ five-star reviews. Purr-fect." · [See the reviews] · price  
  Close-up of the Midnight Leopard Loopy Case held in a hand, finger through the loop, in front of a soft, plain pastel wall. The leopard pattern and loop are sharp and clearly visible. Warm, even daylight with a gentle shadow. Keep the top two-thirds of the frame uncluttered and calm, with the phone and hand in the lower portion.
- **lifestyle** · "Coffee in one hand. Phone in the other." · [Find your loop]  
  A woman at a cafe table outdoors, a coffee cup and sunglasses beside her, holding her phone in the Midnight Leopard Loopy Case with her finger through the loop. The case design and loop are clearly visible and in focus. Casual, unposed, golden late-afternoon light, shot from slightly above. Keep the upper frame a soft blurred background or plain sky.

### `write.loopy.direction`

- **lifestyle** · "Saturday slow. Phone stays put." · [See Java Dots]  
  A woman's hand rests on a cream marble café table, one finger through the Cocoa Brown loop of the brown Java Dots case with black dots and a matte finish. The phone sits in sharp focus in the lower half of the frame beside a ceramic latte cup and a croissant. Soft warm morning window light, brown and cream tones. The upper and middle of the frame stay a calm, plain cream wall with soft blur.
- **problem-solution** · "Latte in hand. Phone still safe." · [Find your grip] · price  
  Candid shot of a woman walking out of a café door. She holds a takeaway coffee cup and a small paper bag in one hand. Her other hand holds the brown Java Dots case with black dots, a finger through its Cocoa Brown loop, phone held securely and clearly visible in the lower half of the frame. Warm golden light, cream and brown palette. The upper frame is a plain, softly blurred cream building wall.
- **social-proof** · "70,000+ five-star reviews. Your turn." · [Try it 30 days] · price  
  Close-up of the brown Java Dots case with black dots and matte finish, with its Cocoa Brown Super Loop, lying on an open journal. Beside it are a cappuccino in a cream cup and the matching microfiber bag. Soft side light on a light wooden table, warm brown and cream tones, slow weekend feel. The product is sharp in the lower third. The top of the frame is a smooth, uncluttered cream backdrop.

### `write.fishwife.normal`

- **problem-solution** · "Rice bowl boring? Add a tin of heat." · [Spice up dinner]  
  Overhead-angled tabletop shot in bright morning light: an opened tin of smoked salmon with chili crisp, fish glistening, resting beside a rice bowl topped with flaked salmon. Two more closed illustrated tins sit nearby, exactly three tins in total. Warm kitchen counter, casual and colorful. Keep the upper and middle of the frame a calm, plain pale wall with soft light.
- **gift** · "The gift for friends who love to snack." · [Gift the 3-pack] · price  
  Eye-level shot in soft afternoon window light: the three illustrated tins of smoked salmon with chili crisp lined up on a light wooden table, one opened with fish glistening, beside a toasted baguette and a small board. A friend's hand reaches in for a bite. Cheerful, no holiday props. Keep the upper and middle of the frame a calm, uncluttered pale background.
- **feature** · "Smoked salmon, packed with chili crisp." · [Try the trio]  
  Close macro-style shot in warm side light: an open tin of smoked salmon packed with glistening red Sichuan chili crisp, a fork lifting a flake of fish. Two more closed illustrated tins stand behind, three tins total. Pantry shelf setting with a blurred, plain, soft-colored wall. Keep the upper and middle of the frame calm and uncluttered, with the product in the lower half.

### `write.fishwife.trio-direction`

- **problem-solution** · "Game day snacks? Skip the chip bag." · [Build your board] · price  
  Three closed illustrated tins from The Spicy Trio (Sichuan Chili Crisp Smoked Salmon, Slow Smoked Mackerel with Chili Flakes, Sardines with Hot Pepper) sit on a wooden board, one tin opened with glistening fish in oil, beside toasted baguette slices and crackers. Hands of friends reach in from the edges. Bright, warm late-afternoon light, shot at a slight overhead angle on a casual coffee table. Keep the upper and middle of the frame a calm plain wall.
- **feature** · "Three tins. Three kinds of heat." · [Get the trio] · price  
  Close, eye-level tabletop shot of the three tins from The Spicy Trio lined up in a row, one opened to show smoked salmon with chili crisp glistening in oil. Simple props: a baguette and a bowl of crackers. Bright, cheerful daylight on a kitchen counter with a soft blurred pale wall behind. Upper two-thirds of the frame stay clean and uncluttered.
- **lifestyle** · "Kickoff's in five. Snacks are set." · [Grab the trio]  
  A cozy living room coffee table at dusk with the three Spicy Trio tins, two opened with fish glistening in olive oil, a snack board of baguette toasts and crackers, and friends' hands mid-grab, laughing. Warm lamp light with a soft glow, low three-quarter angle. A plain softly lit wall fills the upper and middle of the frame, with no TV or text visible.

### `write.fishwife.offer`

- **offer** · "Free shipping, tins included." · [Stock up now] · price  
  Three illustrated tins of smoked salmon with chili crisp stacked and fanned on a sunny kitchen counter, one tin open with glistening salmon and red chili crisp in oil. A toasted baguette and a small bowl of rice sit beside them. Bright, cheerful morning light from the side, shot at a slight overhead angle. Upper and middle of the frame is a calm, plain pale wall with soft shadows. No holiday props.
- **gift** · "For the friend who has everything." · [Gift the 3-pack] · price  
  Close three-quarter shot of three colorful illustrated tins lined up like little art objects on a light wooden table, one opened to show smoked salmon glistening in chili crisp. A hand reaches in to take a piece of toasted baguette. Warm, soft window light, cozy and cheerful. Keep the top and middle of the frame a clean, soft cream background. No holiday props.
- **feature** · "Smoky salmon. Sichuan chili crunch." · [Taste the heat]  
  Macro-style close-up of an opened tin of smoked salmon packed with Sichuan chili crisp, the flaky fish glistening with red oil, a fork lifting one bite. The closed illustrated tin stands beside it, in focus. A simple rice bowl sits softly blurred behind. Bright natural side light with vivid colors. Upper frame is a calm, plain pastel backdrop, uncluttered.

### `write.dieux.avoid-rules`

- **social-proof** · "4.6 stars. 2,487 reviews. Still humble." · [Read why] · price  
  Close-up of a person with real, unretouched skin texture and faint fine lines holding the white Instant Angel tube beside their cheek, tube in sharp focus. Soft morning window light in a bright bathroom with a light blue tile feel. Vertical shot with the upper and middle of the frame a calm, plain pale wall, subject and tube in the lower half. No text anywhere.
- **problem-solution** · "Dry by noon? Try 2.5% peptides." · [Find your fix]  
  A person with visibly dry, natural, unretouched skin gently smooths a thick white swipe of Instant Angel moisturizer onto their cheek, eyes closed, the white tube resting in focus on a vanity. Warm soft side light, modern bedroom mirror setting. Keep the top and middle of the frame a calm, plain soft-toned wall. No text anywhere.
- **feature** · "Rich texture. Zero greasy feel." · [Meet the cream] · price  
  Macro product shot of the upright white Instant Angel Lipid-Rich Firming Moisturizer tube on a light blue surface, with a thick white swipe of the cream beside it showing its rich, creamy texture. Crisp, clean studio light with soft shadows. The upper and middle of the frame stay as a plain, uncluttered light blue backdrop, product in the lower third. No text anywhere.

### `write.dieux.kit`

- **gift** · "Two award winners. One gift set." · [Gift the kit] · price  
  The Star-Powered Skin Kit from the product photo: the blue Deliverance serum pump bottle and the silver Instant Angel moisturizer tube, standing side by side and in sharp focus. They sit on a pale wooden table in soft, warm window light, with a folded linen napkin and a sprig of dried flowers at the edge. Shot at a slight three-quarter angle from just above the table. Keep the top and middle of the frame a calm, plain pale wall so text reads cleanly.
- **social-proof** · "2,487 reviews. 4.6 stars. One Angel." · [See the kit]  
  Close-up of a person with natural, unretouched skin holding the silver Instant Angel moisturizer tube from the kit beside their cheek, with the blue Deliverance serum bottle next to it. The product is in focus, and the skin shows real texture. Soft overcast daylight in a bright bathroom, with a muted light blue tile wall behind. Frame the shot at chin level, with the product and face in the lower half. Keep the upper half a calm, uncluttered soft blue background.
- **problem-solution** · "Redness showing up? Serum, then cream." · [Calm my skin]  
  A person with short hair and silver earrings, with natural redness visible on their cheeks, smooths cream from the kit onto their face with their fingers. The blue Deliverance serum bottle and the silver Instant Angel tube stand clearly in focus on a bathroom shelf in the lower foreground. Gentle morning side light, honest skin texture, no retouching. The upper and middle of the frame stay a plain, soft warm-white wall with nothing on it.

### `write.dieux.duo-direction`

- **problem-solution** · "Fine lines showed up. Now what?" · [Meet the duo] · price  
  A woman in her 40s stands by a bright bathroom window, leaning toward a mirror and gently touching her cheek, natural skin texture and faint fine lines visible. The Repair & Firm Duo, a dark blue serum bottle beside a white moisturizer tube, sits clearly in focus on the counter in the lower third. Soft morning daylight, clean pale tones. Keep the upper and middle of the frame a calm plain wall with no clutter.
- **social-proof** · "Expert-founded. Formulated in-house." · [See why]  
  Close, honest portrait of a woman in her 40s holding the white firming moisturizer tube from the Duo near her chin, dark blue serum bottle in her other hand, both in sharp focus. Skin looks real and unretouched, soft overcast light, light blue backdrop. Frame her low so the upper half stays a smooth, calm blue wall.
- **feature** · "Redness, lines, dark spots. One serum." · [Build my routine] · price  
  Studio product shot of the dark blue repair serum bottle and white firming moisturizer tube standing side by side in front of a translucent sphere. A single drop of serum falls onto a smear of moisturizer in the foreground. Cool light blue seamless background, crisp directional light with soft shadows. Keep the top and middle of the frame empty and clean.

### `write.allbirds.colorway-direction`

- **problem-solution** · "Soggy socks by 9am? Not today." · [Beat the rain] · price  
  Low-angle shot of the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, in sharp focus, stepping through a shallow puddle on a wet city crosswalk, water beading and rolling off the wool upper. Soft overcast morning light, muted grey tones. Blurred commuters with umbrellas far in the background. Upper and middle of the frame stay a calm, plain, soft grey wall and sky.
- **feature** · "Merino wool that shrugs off rain." · [See the Mizzle]  
  Close side-profile of the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, in focus, on a rain-damp stone step by a city building. Fine water droplets bead on the Merino wool upper, showing the water-repellent finish. Cool diffused daylight, shallow depth of field. Keep the top and middle of the frame a smooth, uncluttered pale grey wall.
- **lifestyle** · "Rain on the commute. Cozy all day." · [Find your pair]  
  Eye-level shot of a woman's legs in dark trousers wearing the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, in focus, walking off a city train platform on a drizzly evening. Warm window glow reflects on wet pavement, relaxed everyday mood. Shoes are the clear subject. Keep the upper and middle of the frame a calm, soft, blurred wall or sky.

### `write.allbirds.four`

- **problem-solution** · "Hot, bulky socks? Try 0.6oz instead." · [Find your pair]  
  A person sits on a gym bench lacing up a sneaker, one Sunny Marigold yellow ankle sock clearly visible and in focus on the foot, showing its cushioned heel. Soft morning daylight, muted grey gym interior. Low three-quarter angle on the feet. Keep the upper and middle of the frame a calm plain wall with open space.
- **feature** · "Cushioned heel and toe. Nothing bulky." · [See the details] · price  
  Clean close-up product shot of a single Anytime Ankle Sock in Sunny Marigold yellow, laid flat with the heel and toe in sharp focus. Plain off-white background, soft even studio light with gentle shadow. Product sits in the lower third. Upper and middle of the frame stay empty and uncluttered.
- **lifestyle** · "Gym, errands, couch: one sunny sock." · [Shop the color]  
  A relaxed weekend moment: bare ankles in Sunny Marigold yellow ankle socks, feet up on a light wooden coffee table beside a pair of muted grey sneakers. Warm window light, simple modern living room. Shot at table height, socks in focus in the lower half. Upper frame is a calm plain wall.
- **gift** · "Limited-edition sunshine for anyone." · [Gift the color] · price  
  A pair of Sunny Marigold yellow ankle socks neatly folded on a plain natural kraft paper wrapped surface with a simple twine tie beside them. Bright soft overhead daylight, muted neutral tones. The socks are the clear focus in the lower half. Keep the upper and middle of the frame plain and uncluttered.

### `write.allbirds.offer`

- **offer** · "Cozy gifts just got cheaper." · [Shop the markdown] · price  
  Low-angle shot of the Light Tan Allbirds Wool Slipper pair, clearly in focus, on a soft rug in front of a sofa in a modern living room. Warm evening lamplight with a soft glow. The upper two thirds of the frame is a calm, plain neutral wall with gentle shadows. The slippers sit in the lower third, toes angled toward the viewer.
- **gift** · "Gift them cloudlike mornings." · [Gift the slippers]  
  The Light Tan Allbirds Wool Slipper pair rests on a plain kraft gift box tied with simple twine, in sharp focus. Soft cool morning window light falls across a pale wooden floor. Shot from a slightly raised three-quarter angle, with the gift in the lower third. The upper and middle of the frame is a plain, uncluttered off-white wall.
- **feature** · "Sugarcane underfoot. Fluff all around." · [See the details]  
  Close side-profile of a single Light Tan Allbirds Wool Slipper, with the plush fluff lining and the midsole clearly visible and in focus. It sits on a plain oatmeal-coloured surface in soft, even daylight. The shoe fills the lower half of the frame. Above it is a smooth, empty background with a gentle gradient.

### `write.allbirds.thin-exclude`

- **social-proof** · "Tree fiber first. Synthetics second." · [Shop natural comfort]  
  Close side-profile of the Women's Tree Runner in Jet Black with black sole, sharp and in focus, resting on a pale sunlit wooden step. A single eucalyptus branch lies softly blurred beside it. Soft morning window light, muted natural tones. Keep the upper and middle of the frame as a calm, plain off-white wall with plenty of empty space.
- **lifestyle** · "Errands, walks, warm days. Done." · [Find your pair]  
  Low-angle street-level shot of a woman mid-stride on a clean city sidewalk, wearing the Women's Tree Runner in Jet Black with black sole, the shoes sharp and clearly visible. Warm late-afternoon sun, relaxed everyday feel, light linen trousers. Background is a plain, softly blurred pale wall. Keep the upper and middle of the frame calm and uncluttered.
- **feature** · "Silky and cool. Made from trees." · [See the details]  
  Three-quarter product shot of the Women's Tree Runner in Jet Black with black sole, the breathable fabric upper in crisp focus, on a light grey seamless surface. Bright, soft diffused daylight with gentle shadows to show the smooth texture. Minimal and clean. Keep the upper and middle of the frame a plain, empty soft grey background.

### `write.fellow.colorway`

- **problem-solution** · "Pour-over taste. Without the standing." · [Meet Aiden]  
  The matte white Fellow Aiden Precision Coffee Maker from the photo, in focus, mid-brew with fresh coffee dripping into the carafe on a pale countertop. A mug waits beside it, and a person's hand reaches in from the side, relaxed, not hovering over the machine. Bright minimalist kitchen with soft morning window light, white walls, light wood accents. Keep the upper and middle of the frame calm, plain white wall, product in the lower half.
- **feature** · "Cold brew in hours, not overnight." · [See how it works] · price  
  Close three-quarter shot of the matte white Fellow Aiden Precision Coffee Maker from the photo, sharp and centered low in the frame, with a glass of iced coffee beside it on a clean light countertop. Bright, airy minimalist kitchen with crisp daylight and soft shadows. Keep the upper two-thirds a plain, uncluttered white wall with generous empty space.
- **social-proof** · "SCA Certified. Brewed on your counter." · [Find your Aiden] · price  
  The matte white Fellow Aiden Precision Coffee Maker from the photo, in focus, standing tidy on a pale stone counter with a single ceramic mug and a small stack of white cups. Bright minimalist kitchen with soft, even daylight from the left and a clean, serene feel. Wide, straight-on framing with the upper and middle of the frame left as a calm blank white wall.

### `write.fellow.thin`

- **social-proof** · "Stagg EKG makers. Now, something cold." · [See the set]  
  The Carter 2-in-1 Chill Set exactly as in the product photo, sharp and centered in the lower half, on a pale oak kitchen counter. Soft, even daylight from a window to the side, with a subtle shadow under the set. Eye-level close shot with a shallow depth of field. The upper and middle of the frame stay a calm, plain, light wall with no clutter.
- **lifestyle** · "Cold drink. Warm kitchen. Good design." · [Start chilling]  
  The Carter 2-in-1 Chill Set exactly as in the product photo, clearly in focus on a tidy home kitchen island in the lower third. Warm late-afternoon light, with a blurred creative-space kitchen behind it. Slightly high three-quarter angle. The upper and middle of the frame stay a soft, uncluttered, blurred wall so the text reads cleanly.
- **gift** · "For the friend who has every mug." · [Gift the set] · price  
  The Carter 2-in-1 Chill Set exactly as in the product photo, centered and in focus on a clean white surface in the lower half. A sprig of greenery and a plain kraft gift tag sit beside it, with no writing on the tag. Bright, soft studio light on a minimal white background. Straight-on, flat-lay-like composition. The upper and middle of the frame stay plain white and empty.

### `write.fellow.five-preferred`

- **feature** · "Cold brew in hours, not overnight." · [See how it brews]  
  Close three-quarter shot of the Aiden Precision Coffee Maker from the photo, in focus, with a glass of iced cold brew beside it on a pale stone counter. Bright, clean morning daylight from the side, minimal white-wall kitchen. Keep the upper and middle of the frame a calm, plain wall with lots of empty space. Product sits in the lower half.
- **social-proof** · "Made by the Stagg EKG award winners" · [Meet Aiden] · price  
  Straight-on studio hero shot of the Aiden Precision Coffee Maker from the photo, centered low in the frame on a seamless plain white surface, with a single matching mug next to it. Soft even studio light with a gentle shadow, clean minimal Fellow look. Upper and middle of the frame stay empty white and uncluttered.
- **problem-solution** · "Pour-over taste. No babysitting." · [Brew it hands-free]  
  The Aiden Precision Coffee Maker from the photo mid-brew in a real home kitchen, coffee dripping into the carafe while a person's blurred figure walks away carrying a bag in the background. Warm, slightly golden late-morning light. Camera at counter height, product in the lower third. Upper half is a soft, plain light wall with no clutter.
- **lifestyle** · "Schedule it tonight. Sip it tomorrow." · [Start your mornings]  
  The Aiden Precision Coffee Maker from the photo on a tidy kitchen counter in soft blue early-morning light, a ceramic mug waiting beside it and a phone resting nearby. Calm, quiet home atmosphere, slightly elevated angle. Product and props stay in the lower half. Upper and middle of the frame is a smooth, plain wall.
- **gift** · "For the pour-over perfectionist." · [Gift the Aiden] · price  
  The Aiden Precision Coffee Maker from the photo on a light wooden table, with a plain kraft ribbon and a folded linen napkin beside it, and two mugs set for sharing. Warm, cozy afternoon window light from the left, shot slightly above at a gentle angle. Product in the lower half. Upper and middle frame is a calm, uncluttered neutral wall.

### `rewrite.revise.loopy-shorter`

- **social-proof** · "70,000+ five-star reviews. Wow." · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  A woman pauses on a sunny beach in soft morning light. At the center of the frame, she holds her phone with a finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera. A takeaway latte in her other hand peeks in from the side at the same height. A clear pale sky fills the top third; soft sand and a blurred shoreline fall out of focus across the lower-middle band.

### `rewrite.revise.dieux-gift`

- **gift** · "A gift for dry skin. Never greasy." · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [Take a look] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  One hand holds out exactly three closed, illustrated salmon packs, fanned slightly so each design shows, with the front pack fully visible and in focus. Nothing else is on the powder-blue table: no baguette, no extra props, no second pair of hands. Warm late-afternoon light falls softly across the packs. Keep the top half of the frame as a plain, smooth powder-blue wall and tabletop, with the packs and hand sitting low and centered.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  A runner mid-stride on a park path, photographed from a low side angle so the Sunny Marigold ankle sock on the leading foot is sharp and clearly visible above a plain grey running shoe. Soft early morning light, fresh green trees and grass gently blurred behind. Keep the upper and middle of the frame calm: pale hazy sky and soft out-of-focus foliage. The sock sits in the lower-middle band, full side profile in focus.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  A bright overhead detail photo of the Alpine Green case resting back-up on a cream journal, centered on a sunlit white-washed wooden patio table. One fingertip grazes the edge of the case beside the matching green loop. Warm, high summer sunshine lights the scene evenly and brings out the fine pebble texture while the finish stays matte. A pair of tortoiseshell sunglasses sits at the far lower corner as a small summery touch. Frame the whole case sharply. Keep the top third and lower-middle band as clean, bright, uncluttered pale wood and light linen.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Two bestsellers. One very good gift." · [Find your gift] · price  
  A tidy flat-lay shot from above on a warm cream linen surface. The star-patterned metal tin sits open at center, the full-size blue Deliverance pump and the mini silver Instant Angel tube nested together inside, with a small loose ribbon curled beside it. Soft diffused morning light from the left casts gentle shadows. Keep the upper and middle of the frame as plain, empty cream linen so the text reads cleanly.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Keys, coffee, kid. Phone stays put." · [Find your Loopy]  
  Candid 9:16 shot in a sunny front hallway at home. A parent in a casual sweater juggles a set of keys, a travel mug and a toddler's small backpack, with the phone hanging safely from one finger through the loop. The Blonde Tortoise case sits in sharp focus at center, back toward camera, pattern and loop clearly visible. Soft daylight from the open door, a plain light wall in the top half and a softly blurred bench and shoes in the lower band.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Cold feet at home? Slip these on." · [Get cozy feet] · price  
  Cozy living room in warm evening lamplight. A pair of feet in Light Tan Wool Slippers rests on a low pouf by a sofa, the slipper in clear focus at mid-frame, its plush fluff lining visible at the opening. A chunky knit blanket drapes at the edge. The top third is a plain soft grey wall, and the smooth rug keeps the lower-middle band calm.

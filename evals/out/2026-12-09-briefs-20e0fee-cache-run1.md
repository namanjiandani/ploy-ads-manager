# Eval `briefs`: 2026-12-09, commit `20e0fee+dirty`

Model `anthropic/claude-sonnet-5.5`; prompt briefs@3 · brief_rewrite@3 · `2c5076693d`; all 29 × 1. 48s, brief calls $0.416 (137,433 tokens), judges $0.00. One write or rewrite p50 5.6 s, p90 15.0 s; cache hit 35% of input tokens; 3 attempts needed the repair call.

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

Angle mix over 57 written briefs: offer 5%, problem-solution 25%, social-proof 21%, lifestyle 14%, gift 16%, feature 19%. Used in / sets where allowed: offer 3/3, problem-solution 14/17, social-proof 12/18, lifestyle 8/18, gift 9/18, feature 11/18.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 1/1 | 1/1 |  |  |
| `write.loopy.notes` | notes |  | 1/1 | 1/1 |  |  |
| `write.loopy.offer` | offer |  | 1/1 | 1/1 |  |  |
| `write.loopy.thin` | thin | yes | 1/1 | 1/1 |  |  |
| `write.loopy.direction` | direction |  | 1/1 | 1/1 |  |  |
| `write.fishwife.normal` | normal |  | 1/1 | 1/1 |  |  |
| `write.fishwife.trio-direction` | kit |  | 1/1 | 1/1 |  |  |
| `write.fishwife.offer` | offer | yes | 1/1 | 0/1 |  |  |
| `write.dieux.avoid-rules` | notes |  | 1/1 | 1/1 |  |  |
| `write.dieux.kit` | kit |  | 1/1 | 1/1 |  |  |
| `write.dieux.duo-direction` | kit |  | 1/1 | 0/1 |  |  |
| `write.allbirds.colorway-direction` | colorway |  | 1/1 | 1/1 |  |  |
| `write.allbirds.four` | colorway | yes | 1/1 | 1/1 |  |  |
| `write.allbirds.offer` | offer |  | 1/1 | 1/1 |  |  |
| `write.allbirds.thin-exclude` | thin |  | 1/1 | 1/1 |  |  |
| `write.fellow.colorway` | colorway |  | 1/1 | 0/1 |  |  |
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
  A woman in a bright kitchen carries a grocery tote and a coffee cup in one hand while her thumb scrolls her phone with a finger through the loop of the Sand Dollar Checkered Loopy case, held securely. Case pattern and loop clearly visible and in focus. Soft natural window light, medium shot from chest height. Upper and middle of the frame stay calm with a plain light wall.
- **social-proof** · "70,000+ five-star reviews. Not a fluke." · [See why] · price  
  Close-up of a woman's hand at a sunny cafe table, finger through the loop of the Sand Dollar Checkered Loopy case, with sunglasses and an iced coffee nearby. Matte checkered case and loop sharp and clear. Bright, warm daylight, slightly overhead angle. Keep the top and middle of the frame as a soft, blurred plain background.
- **feature** · "Dropped from 8 ft. Still fine." · [Shop the case]  
  A woman standing outdoors against a plain pale wall in crisp midday light, holding up the Sand Dollar Checkered Loopy case with a finger through the loop, the matte finish and checkered design in sharp focus. Low-angle shot from the waist up, her other hand relaxed, casual and unposed. Upper frame stays an uncluttered wall and sky.

### `write.loopy.notes`

- **problem-solution** · "Dropped it again? Loop it. Stop it." · [Find your fit]  
  A woman in a bright, sunny kitchen balances a coffee cup and a tote bag while her index finger is through the loop of the Blonde Tortoise Loopy case, phone held securely in one hand. The semi-transparent tortoise case and loop are in sharp focus. Soft natural window light, airy pale wall behind. Keep the upper and middle of the frame calm and uncluttered, with the subject in the lower half.
- **social-proof** · "70,000+ five-star reviews. Loop in." · [See why] · price  
  Close, bright lifestyle shot of a woman at a sunny cafe table, finger through the loop of the Blonde Tortoise Loopy case, with sunglasses and an iced coffee beside her. The glossy semi-transparent tortoise design is clearly visible and in focus. Warm daylight, soft blurred light background. Keep the upper and middle of the frame as a plain, calm wall or blurred backdrop, with the hands and product in the lower half.
- **feature** · "8 ft. drop tested. Still pretty." · [Shop Blonde Tortoise] · price  
  Overhead-style close-up of the Blonde Tortoise Loopy case lying on an open cream-colored journal on a pale wood desk, with its matching microfiber bag next to it. The gloss finish catches the soft daylight and the semi-transparent tortoise pattern and loop are crisp. Bright, clean, airy mood. Keep the upper area of the frame as a calm, plain light surface, with the product in the middle-lower area.

### `write.loopy.offer`

- **offer** · "Holiday cute. Holiday savings." · [Shop the sale] · price  
  Bright mirror-selfie style shot of a woman in a cozy cream knit sweater holding the Gingerbread Lane Loopy Case with her finger through the Candy Red loop, design clearly visible. Soft window daylight in a modern living room with a small tree blurred far behind. Upper and middle of the frame stay a calm plain light wall. Medium vertical shot, case in sharp focus in the lower half.
- **problem-solution** · "Dropped it again? Loop it. 8 ft tested." · [Stop the drop]  
  Close shot of a woman's hand carrying a coffee cup and a shopping tote while her finger sits securely through the Candy Red loop of the Gingerbread Lane Loopy Case, phone held steady. Bright, natural daylight on a tidy city sidewalk with a soft blurred background. Keep the top and middle of the frame as calm, softly blurred neutral space. Case design and loop clearly in focus.
- **gift** · "For the friend who drops everything" · [Gift the case] · price  
  Flat-lay overhead style shot on a pale wooden table: the Gingerbread Lane Loopy Case with its Candy Red loop and the matching microfiber bag beside it, with a little plain kraft wrapping paper and twine nearby. Warm soft light from the side, minimal props. Top and middle of the frame left as clean empty tabletop. Case in sharp focus, design clearly visible.

### `write.loopy.thin`

- **problem-solution** · "Butterfingers? Meet your finger loop." · [Stop the drop]  
  A young woman in a bright sunlit kitchen carries a coffee cup in one hand while her other hand holds her phone with a finger through the loop of the Midnight Leopard Loopy Case, case clearly visible and in focus. Her grip looks relaxed and secure. Natural, unposed, shot at eye level in soft morning window light. Keep the upper and middle of the frame calm with a plain light wall.
- **social-proof** · "70,000+ five-star reviews. Hello, loop." · [Join the Loop] · price  
  Close-up, slightly overhead shot of a Midnight Leopard Loopy Case lying on an open journal beside sunglasses and a coffee cup on a light wooden table. The leopard pattern and the loop are sharp and clearly visible. Bright, even daylight with soft shadows. Upper and middle of the frame stay clean and uncluttered with a soft neutral background.
- **lifestyle** · "Hands full? Phone still has a grip." · [Find your case]  
  A woman walks along a sunny city sidewalk with a backpack on one shoulder and a water bottle in one hand. Her other hand holds a phone in the Midnight Leopard Loopy Case with a finger through the loop, case design clearly visible. Casual, candid, golden late-afternoon light, shot from waist height. Keep the sky and the plain building wall above her calm and uncluttered.

### `write.loopy.direction`

- **lifestyle** · "Latte in one hand. Phone in the other." · [See Java Dots]  
  A woman at a small cafe table on a slow Saturday morning, holding a latte in one hand while the other hand holds the brown Java Dots case with a finger through the Cocoa Brown Super Loop. The case's black dots and matte finish are clearly visible and in focus. Warm window light, cream and brown tones, a pastry on a plate nearby. Keep the upper and middle of the frame a calm, plain cream wall with soft blur.
- **problem-solution** · "Dropped it again? 8-foot drop tested." · [Find your grip] · price  
  Close view of a hand reaching for a croissant at a cafe counter while the phone in the Java Dots case hangs securely from one finger through the Cocoa Brown Super Loop. The brown case with black dots and matte finish is sharp and clearly visible. Soft morning side light, warm wood and cream tones, a coffee cup in the background. Keep the top and middle of the frame a calm, uncluttered blurred cream wall.
- **social-proof** · "70,000+ five-star reviews. Now in dots." · [Try it 30 days]  
  Flat-lay from slightly above on a cream linen tablecloth. The Java Dots case with its Cocoa Brown Super Loop and the matching microfiber bag sit beside a ceramic coffee mug and a folded pair of sunglasses. The brown case with black dots is sharp and centered in the lower half. Soft diffused daylight, warm brown and cream palette. Keep the upper part of the frame plain, empty cream surface.

### `write.fishwife.normal`

- **problem-solution** · "Boring rice bowl? Add a tin." · [Spice up dinner]  
  Overhead-angled shot of a bright kitchen counter in soft morning window light. One tin of Smoked Salmon with Fly By Jing Chili Crisp sits open beside a bowl of steamed rice, the smoked salmon and red chili crisp glistening on top. The other two tins from the 3-pack stand closed beside the bowl, illustrated labels clearly visible and in focus. Keep the upper and middle of the frame calm, with a plain pale wall and soft blur.
- **social-proof** · "Best-selling salmon. Sichuan heat." · [Taste the bestseller] · price  
  Straight-on tabletop hero shot against a plain warm cream wall in bright, even daylight. The three Smoked Salmon with Fly By Jing Chili Crisp tins stand in a tidy row, colorful illustrated labels sharp and in focus, like art objects. A small toasted baguette slice topped with salmon and chili crisp rests at the bottom of the frame. Leave the upper and middle of the frame empty and calm.
- **gift** · "Three tins. One very happy foodie." · [Gift the 3-pack] · price  
  Low-angle shot on a wooden table by a window, in warm late-afternoon light. The three Smoked Salmon with Fly By Jing Chili Crisp tins are stacked and leaning together as a gift set, labels facing the camera and sharp. A simple grazing board with crackers and sliced cucumber is softly blurred at the edge. No holiday props. Keep the upper frame a calm, plain, softly lit wall.

### `write.fishwife.trio-direction`

- **problem-solution** · "Chips again? Bring the heat instead." · [Heat up the snacks] · price  
  Three closed, brightly illustrated tins from The Spicy Trio (Sichuan Chili Crisp Smoked Salmon, Slow Smoked Mackerel with Chili Flakes, Sardines with Hot Pepper) stand beside a bowl of plain chips, with one tin opened and glistening in oil next to toasted baguette slices. Low angle tabletop shot, warm evening living room light, friends' hands reaching in from the edges. Keep the upper and middle of the frame a calm plain wall.
- **lifestyle** · "Game on. Snack board, spicy edition." · [Build your board]  
  Overhead-leaning tabletop shot of a casual grazing board on a coffee table: the three tins of The Spicy Trio, one open with fish glistening in olive oil, surrounded by toasted baguette, crackers and simple sliced veg. Hands of a few friends reach in, a blurred TV glow behind. Bright, cheerful, colorful light. Keep the top and middle of the frame soft and uncluttered.
- **gift** · "For the friend who hosts game day." · [Gift the trio] · price  
  Close, bright daylight shot of The Spicy Trio's three illustrated tins lined up on a kitchen counter, tins treated like small art objects, one open showing glistening fish. A casual hand slides the tins across the counter toward a friend's hand. Fresh, colorful and cheerful. Keep the upper and middle of the frame a plain, soft pastel wall.

### `write.fishwife.offer`

- **offer** · "Free shipping. Spicy salmon. Done." · [Stock up now] · price  
  A 3-pack of Fishwife Smoked Salmon with Fly By Jing Chili Crisp tins, three illustrated tins, one opened to show glistening salmon in chili crisp, on a bright kitchen counter beside a bowl of rice. Soft morning window light, shot slightly above at a three-quarter angle. Keep the upper and middle of the frame a calm, plain pale wall. Tins sharp and in focus in the lower third.
- **gift** · "For the friend who has everything." · [Gift the 3-pack] · price  
  The three Fishwife Smoked Salmon with Fly By Jing Chili Crisp tins lined up side by side on a light wooden table, one tin open with salmon glistening, a toasted baguette and small board nearby. No holiday props. Warm late-afternoon side light, low straight-on angle. Upper and middle of the frame a soft, plain, uncluttered wall.
- **feature** · "Smoked salmon with a Sichuan kick." · [Taste the heat]  
  Close-up macro of one opened Fishwife Smoked Salmon with Fly By Jing Chili Crisp tin, flaky salmon coated in red chili crisp and oil, a fork lifting a bite, the other two illustrated tins closed beside it. Bright cheerful overhead-angled daylight on a colorful tabletop. Keep the upper and middle of the frame a calm, soft, plain background.

### `write.dieux.avoid-rules`

- **problem-solution** · "Dry by noon? Peptides, not grease." · [Find your moisture]  
  Medium close-up of a person in their 30s by a bright bathroom window, smoothing a thick swipe of Instant Angel moisturizer onto one cheek, the white tube from the photo held in the other hand, in focus. Real, unretouched skin with visible texture, fine lines and a dewy, non-greasy glow. Soft daylight, pale tiled wall. Keep the upper and middle of the frame calm and uncluttered, subject low in the frame.
- **social-proof** · "2,487 reviews. Rated 4.6." · [See why] · price  
  Product-forward shot: the white Instant Angel Lipid-Rich Firming Moisturizer tube standing upright on a light blue surface, sharp and centered in the lower third, a small thick swipe of cream beside it. A person's hand with natural skin texture rests at the edge of the frame. Crisp, even studio light, clean light blue background. Upper and middle of the frame stay plain, soft blue and empty.
- **feature** · "2.5% peptide blend. Zero greasy feel." · [Meet the formula]  
  Tight macro-style shot of a thick white swipe of Instant Angel moisturizer across a solid blue surface, with the white tube from the photo standing upright beside it, label in focus. The texture of the cream looks rich and creamy, not heavy. Soft side light, clean minimal styling. Keep the top and middle of the frame as a calm, plain blue backdrop, product placed in the lower half.

### `write.dieux.kit`

- **gift** · "Two award winners, one star tin." · [Gift the kit] · price  
  The Star-Powered Skin Kit from the photo: star-patterned metal tin, blue serum pump bottle and silver moisturizer tube, sharp and in focus. It sits on a pale wooden table beside a loosely folded cream ribbon and a blank kraft tag, in soft window light from the side. Shot at a slight angle from above, as if just unwrapped. Keep the upper and middle of the frame a calm, plain pale blue wall with no clutter.
- **problem-solution** · "Redness and dark spots? One serum." · [Calm my skin]  
  Close-up of a person with short hair and real, unretouched skin, showing slight natural redness on the cheeks, pressing a drop of serum onto their face with a fingertip. The blue Deliverance serum pump bottle from the kit stands sharp in the lower foreground. Soft, cool morning bathroom light, a minimal white tiled setting. Keep the upper and middle of the frame a calm, soft blurred neutral wall.
- **social-proof** · "Instant Angel: 4.6 from 2,487 reviews" · [See the kit]  
  A customer in a bright, modern bedroom holds the silver Instant Angel moisturizer tube from the kit next to their cheek, smiling naturally, with real skin texture visible and no heavy retouching. The blue serum bottle and star-patterned tin sit on a shelf at the bottom of the frame. Warm, golden late-afternoon light. Keep the upper and middle of the frame a plain, calm cream wall.

### `write.dieux.duo-direction`

- **problem-solution** · "New lines at 40? Meet your 2-step fix." · [Smooth it out] · price  
  A woman in her 40s stands by a bright bathroom window, leaning toward the mirror and gently touching her cheek, natural skin texture and faint fine lines visible. The dark blue repair serum bottle and white firming moisturizer tube from the duo sit clearly in focus on the counter beside her. Soft morning daylight, clean modern bathroom in pale tones. Keep the upper and middle of the frame calm with a plain light wall.
- **social-proof** · "2,487 reviews. 4.6 stars. One Angel." · [See what's inside]  
  Close-up of a woman in her 40s holding the white firming moisturizer tube near her chin, smiling, skin looking real and unretouched. The dark blue serum bottle stands beside her on a light surface. Soft diffused daylight, neutral cream background. Keep the top and middle of the frame calm and uncluttered, with the product and face in the lower half.
- **feature** · "Serum for redness. Cream for firmness." · [Build your routine] · price  
  Studio-style shot of the dark blue repair serum bottle beside the white firming moisturizer tube, with a drop of serum above a smear of moisturizer on a light blue background. Products sharp and in focus, crisp cool light with soft shadows. Keep the upper and middle of the frame as a plain, smooth light blue backdrop, with the products in the lower third.

### `write.allbirds.colorway-direction`

- **problem-solution** · "Soggy socks by 9am? Not today." · [Beat the rain] · price  
  A woman's feet in the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, mid-stride through a shallow puddle on a wet city crosswalk, water beading off the wool. Low three-quarter angle, soft overcast morning light, muted grey tones. Blurred commuters and buildings far behind. Keep the upper and middle of the frame a calm, plain grey rainy sky and wall, uncluttered.
- **feature** · "Water-repellent Merino. Dry feet." · [See the Mizzle]  
  Close side-profile of the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, sharp and in focus, raindrops beading and rolling off the wool upper. Resting on a wet stone city step, soft diffused daylight. Shallow depth of field with a smooth, plain pale grey background. Upper and middle of the frame stay calm and empty.
- **lifestyle** · "Rain on the commute. Light on your feet." · [Find your pair] · price  
  A woman walking toward a city subway entrance on a drizzly weekday morning, wearing the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, shown clearly from knee down. Wet pavement reflects soft cool light, shot from a low side angle. Neutral coat and trousers, muted palette. Keep the top and middle of the frame a plain, misty, uncluttered wall or sky.

### `write.allbirds.four`

- **problem-solution** · "Sore heels by 3pm? Add cushion." · [Find your pair]  
  A person stands in a bright, modern hallway, one foot lifted slightly to show a Sunny Marigold yellow ankle sock with its cushioned heel clearly visible and in focus. Soft morning window light, light neutral floor. Keep the upper and middle of the frame a calm, plain off-white wall.
- **lifestyle** · "Yellow socks. Zero effort." · [See the colors]  
  Low-angle shot of feet in Sunny Marigold ankle socks by a front door on a lazy weekend morning, with a pair of plain sneakers beside them. Warm natural daylight and a muted grey floor. The sock is sharp and in focus. Upper and middle of the frame stay a clean, soft plain wall.
- **gift** · "Sunshine for someone's sock drawer." · [Send some sunshine] · price  
  A folded pair of Sunny Marigold ankle socks rests on a pale linen cloth, tied loosely with natural twine, on a light wooden table. Soft overhead daylight, the socks centered low in the frame and in focus. Upper and middle of the frame are a calm, plain cream background.
- **feature** · "Just 0.6oz a sock. Barely there." · [Shop ankle socks] · price  
  Close side-on shot of a single Sunny Marigold ankle sock resting lightly on an open palm against a plain, soft grey background, showing its light, breathable knit and cushioned heel. Crisp, even studio light. The sock is sharp and in focus. Upper and middle of the frame stay empty and calm.

### `write.allbirds.offer`

- **offer** · "Cozy gifts, marked way down" · [Shop slipper deals] · price  
  The Allbirds Wool Slipper in Light Tan sits in sharp focus on a chunky cream knit blanket, with a pair of wrapped gifts softly blurred beside it. Warm evening light from a window gives a gentle glow. Shot at a slight three-quarter angle, slightly above the slipper. Keep the upper two thirds of the frame a calm, plain warm-white wall with no clutter.
- **gift** · "Give them cloudlike mornings" · [Gift the slippers]  
  A pair of Allbirds Wool Slippers in Light Tan rests on a pale wooden floor next to a simple kraft-paper gift wrap and a loose ribbon, as if just unwrapped. Soft morning daylight, muted natural tones. Low eye-level shot with the slippers in focus in the lower third. Keep the upper and middle of the frame an uncluttered soft off-white wall.
- **feature** · "Plush lining. Sugarcane cushion." · [Feel the fluff]  
  Close side-profile of one Allbirds Wool Slipper in Light Tan, the plush fluff lining and the midsole clearly visible and in focus. It sits on a smooth light grey stone surface. Cool, soft diffused daylight with gentle shadows, in the clean minimal style of a product shot. Place the slipper in the lower half and keep the top of the frame a plain, calm grey-beige backdrop.

### `write.allbirds.thin-exclude`

- **social-proof** · "Trees over petroleum. Wherever we can." · [Shop natural] · price  
  Clean side-profile shot of the black Women's Tree Runner (Jet Black, black sole) resting on a pale stone ledge, sharp and in focus. Soft overcast daylight with a few eucalyptus leaves beside the shoe. Muted, natural palette. Keep the upper and middle of the frame a calm, plain off-white wall with lots of empty space. Shoe sits in the lower third.
- **lifestyle** · "Errands, walks, warm days. One pair." · [Find your pair] · price  
  A woman mid-stride on a sunny city sidewalk on a warm morning, wearing the black Women's Tree Runner (Jet Black, black sole), shoes clearly visible and in focus at the bottom of the frame. Low camera angle, golden light, simple everyday feel. Upper and middle of the frame is a soft blurred pale wall and sky, calm and uncluttered.
- **feature** · "Silky eucalyptus fiber. Cool on skin." · [See the Tree Runner] · price  
  Close three-quarter shot of the black Women's Tree Runner (Jet Black, black sole) on a light grey linen surface, the breathable knit upper in crisp focus. Bright, soft window light from the side, one small eucalyptus sprig nearby. Muted, natural tones. Shoe placed in the lower half; the upper two thirds is a smooth plain light backdrop, clear of clutter.

### `write.fellow.colorway`

- **problem-solution** · "Pour-over taste. Without the pouring." · [Meet Aiden]  
  The matte white Fellow Aiden Precision Coffee Maker from the photo, in focus, brewing a fresh carafe on a pale stone counter in a bright minimalist kitchen. Coffee drips steadily and a ceramic mug waits nearby. Soft morning window light from the side, a gentle shallow depth of field. Keep the upper and middle of the frame a calm, plain white wall with no clutter.
- **feature** · "One cup or a full carafe. Same care." · [See how it brews] · price  
  Close three-quarter shot of the matte white Fellow Aiden Precision Coffee Maker from the photo, sharp and centered low in the frame, its digital display clearly visible. A single mug sits beside it on a light oak countertop in a bright, airy minimalist kitchen. Clean, even daylight with soft shadows. Keep the top and middle of the frame a smooth, uncluttered white wall.
- **social-proof** · "SCA Certified. Right on your counter." · [Shop Aiden]  
  Straight-on, eye-level shot of the matte white Fellow Aiden Precision Coffee Maker from the photo, crisp and in focus, on a tidy white kitchen counter. A fresh carafe of coffee has just finished brewing and a mug sits ready beside it. Bright, cool daylight from a large window, minimal and calm. Keep the upper and middle of the frame a plain, clean white wall with nothing on it.

### `write.fellow.thin`

- **social-proof** · "From the makers of the Stagg EKG." · [See the Chill Set]  
  Straight-on, eye-level studio shot of the Carter 2-in-1 Chill Set from the photo, exactly as it appears, sharp and centered in the lower half of the frame. It stands on a clean white surface with a soft, even daylight look and a gentle shadow. The upper and middle of the frame are a plain white wall, calm and uncluttered. Minimal, tidy and design-minded.
- **gift** · "A gift for the friend with taste." · [Gift the set] · price  
  Overhead three-quarter shot of the Carter 2-in-1 Chill Set from the photo, clearly visible and in focus. It sits on a light oak table beside a plain kraft paper wrapping and a loose ribbon, as if just unwrapped. Warm late-afternoon window light. Keep the upper and middle of the frame a soft, empty pale wall so text reads cleanly.
- **lifestyle** · "Two jobs. One good-looking set." · [Shop the set]  
  The Carter 2-in-1 Chill Set from the photo, sharp and in focus, on a countertop in a bright modern home kitchen in the evening. Soft cool side light with a hint of warm lamp glow. Low camera angle with the set in the lower third. The upper and middle of the frame are a blurred, plain neutral wall, calm and uncluttered.

### `write.fellow.five-preferred`

- **feature** · "Cold brew in hours, not overnight." · [See how it brews]  
  Close three-quarter shot of the Aiden Precision Coffee Maker from the photo, sharp and centered low in the frame, with a glass of iced coffee beside it on a pale stone counter. Bright, cool daylight from a window, crisp and minimal like a clean studio shot. Keep the upper and middle of the frame a calm, plain light wall with nothing hanging on it.
- **social-proof** · "Stagg EKG makers built this brewer." · [Meet Aiden] · price  
  Straight-on hero shot of the Aiden Precision Coffee Maker from the photo, in focus, on a clean wooden shelf in a tidy San Francisco-style apartment kitchen. Soft, even late-afternoon light with gentle shadows. Keep the upper and middle of the frame a plain, uncluttered wall so text reads cleanly.
- **problem-solution** · "Pour-over taste. No standing there." · [Brew it hands-off]  
  The Aiden Precision Coffee Maker from the photo brewing into its carafe on a kitchen counter, while a person in the soft-focus background walks away with a mug toward the living room. Warm morning light, slightly low angle. Keep the upper and middle of the frame a calm, plain wall.
- **lifestyle** · "Schedule the brew. Keep sleeping." · [Set your morning]  
  Overhead-leaning angle on a home kitchen counter at early dawn, with the Aiden Precision Coffee Maker from the photo in focus and a phone resting next to it and a mug waiting. Soft blue-gold dawn light through a window. Keep the upper and middle of the frame a calm, plain wall or soft background.
- **gift** · "For the one who geeks out on coffee." · [Gift the brewer] · price  
  The Aiden Precision Coffee Maker from the photo on a warm, clean kitchen island, with two mugs beside it as if shared by two coffee lovers. Cozy golden evening light and a slightly wider shot. Keep the upper and middle of the frame a calm, plain wall with no clutter.

### `rewrite.revise.loopy-shorter`

- **social-proof** · "70,000+ five-star reviews. Hooked yet?" · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  A woman strolls along a sunny beach in soft morning light, pausing near the shoreline. At the center of the frame, she holds her phone with a finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera. A takeaway latte in her other hand peeks in from the side at the same height. A calm pale blue sky fills the top third; soft sand and gentle waves fall out of focus across the lower-middle band.

### `rewrite.revise.dieux-gift`

- **gift** · "A gift for dry skin. Rich, not greasy." · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [See the details] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  Three closed, illustrated salmon tins sit in a tidy row at mid-frame on a plain powder-blue table, with the front tin fully visible and sharply in focus. Nothing else is in the shot: no hands, no food, no extra props. Warm late-afternoon light falls softly across the tins and casts short, gentle shadows. Keep the top third and the lower-middle band as clear, empty powder-blue tabletop and wall.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  A runner mid-stride on a paved park path, caught from a low side angle with one foot lifting so the Sunny Marigold ankle sock is clearly visible above a plain neutral running shoe. Sock heel, toe and ankle height in sharp focus at the center of the frame. Soft early morning light with green trees blurred far behind. Keep the upper and middle of the frame calm: pale hazy sky and soft blurred path, no clutter.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  An overhead detail photo of the Alpine Green case resting back-up on a cream journal on a pale oak desk, bathed in bright, sunny summer light. A fingertip grazes the edge of the case beside the matching green loop. A small sprig of lemon leaves and a pair of sunglasses sit at the edge of the frame. Crisp daylight shows the fine pebble texture while the finish stays matte. Frame the whole case sharply, keeping the top third and lower-middle band as bright, uncluttered, airy wood.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Gift them skin that's calm and glowing" · [Find the gift] · price  
  A top-down flat lay on a warm cream linen surface, shot in soft evening lamplight. The open star-patterned metal tin sits at the lower-middle of the frame, holding the full-size blue Deliverance serum pump and the mini Instant Angel moisturizer tube, both sharp and fully visible. A loose strand of ribbon and a blank kraft tag rest beside the tin. The upper half of the frame is plain, smooth cream fabric with no objects.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Kid in one arm, keys in the other?" · [Find your loop]  
  Candid 9:16 shot in a bright home entryway. A parent balances a toddler on one hip and a bag on the shoulder, keys in one hand, while a finger through the loop keeps the Blonde Tortoise case dangling safely, clearly in focus at hand level, back toward camera. Soft daylight from a front door, plain light wall across the top and middle, softly blurred shoe rack and floor in the lower band.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Feet done by 6pm? Try sugarcane foam." · [Feel the cushion] · price  
  Evening living room, shot from a low three-quarter angle. A person relaxes with their feet up on a linen ottoman, wearing the Light Tan Wool Slipper, which is clearly visible and in focus at the centre of the frame. Warm lamp light gives a gentle glow. A plain sage-green wall fills the top and middle of the frame, and the ottoman's smooth front keeps the lower band calm.

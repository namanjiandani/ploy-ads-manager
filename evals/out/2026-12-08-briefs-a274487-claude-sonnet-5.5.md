# Eval `briefs`: 2026-12-08, commit `a274487`

Model `anthropic/claude-sonnet-5.5`; prompt briefs@3 · brief_rewrite@3 · `2c5076693d`; all 29 × 3. 178s, brief calls $1.450 (416,131 tokens), judges $0.00. One write or rewrite p50 5.6 s, p90 15.5 s; cache hit 0% of input tokens; 10 attempts needed the repair call.

Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.

| Metric | All | Tuned | Hold-out | Bar |
|---|---|---|---|---|
| Pass (every deterministic check) | 100% (87/87) | 100% (66/66) | 100% (21/21) | |
| first_pass_clean | 88% (77/87) | 89% (59/66) | 85% (18/21) | ≥ 85% |
| Copy lint (price, hype, sample line, avoid) | 100% (87/87) | 100% (66/66) | 100% (21/21) | 100% |
| direction_adherence (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| revise_locality (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| product_grounding (n) | n/a (0) | n/a | n/a | ≥ 0.95 |
| creative_quality (n) | n/a (0) | n/a | n/a | ≥ 0.85 |

| Check | Pass |
|---|---|
| first_pass_clean | 88% (77/87) (bar ≥ 85%) |
| final_valid | 100% (87/87) (bar 100%) |
| no_price_or_discount_in_copy | 100% (87/87) |
| no_hype_words | 100% (87/87) |
| no_sample_line_copy | 100% (87/87) |
| avoid_respected | 100% (87/87) |
| angles_distinct | 100% (87/87) |
| scenes_distinct | 100% (87/87) |
| angle_locked_on_revise | 100% (33/33) |

Angle mix over 171 written briefs: offer 5%, problem-solution 24%, social-proof 23%, lifestyle 12%, gift 13%, feature 23%. Used in / sets where allowed: offer 9/9, problem-solution 41/51, social-proof 39/54, lifestyle 21/54, gift 22/54, feature 39/54.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 3/3 | 3/3 |  |  |
| `write.loopy.notes` | notes |  | 3/3 | 3/3 |  |  |
| `write.loopy.offer` | offer |  | 3/3 | 0/3 |  |  |
| `write.loopy.thin` | thin | yes | 3/3 | 3/3 |  |  |
| `write.loopy.direction` | direction |  | 3/3 | 3/3 |  |  |
| `write.fishwife.normal` | normal |  | 3/3 | 3/3 |  |  |
| `write.fishwife.trio-direction` | kit |  | 3/3 | 3/3 |  |  |
| `write.fishwife.offer` | offer | yes | 3/3 | 0/3 |  |  |
| `write.dieux.avoid-rules` | notes |  | 3/3 | 3/3 |  |  |
| `write.dieux.kit` | kit |  | 3/3 | 2/3 |  |  |
| `write.dieux.duo-direction` | kit |  | 3/3 | 1/3 |  |  |
| `write.allbirds.colorway-direction` | colorway |  | 3/3 | 3/3 |  |  |
| `write.allbirds.four` | colorway | yes | 3/3 | 3/3 |  |  |
| `write.allbirds.offer` | offer |  | 3/3 | 3/3 |  |  |
| `write.allbirds.thin-exclude` | thin |  | 3/3 | 2/3 |  |  |
| `write.fellow.colorway` | colorway |  | 3/3 | 3/3 |  |  |
| `write.fellow.thin` | thin | yes | 3/3 | 3/3 |  |  |
| `write.fellow.five-preferred` | normal |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.loopy-shorter` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.loopy-beach` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.dieux-gift` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.revise.allbirds-cta` | revise | yes | 3/3 | 3/3 |  |  |
| `rewrite.revise.fellow-green` | revise |  | 3/3 | 3/3 |  |  |
| `rewrite.regenerate.fishwife-simpler` | regenerate |  | 3/3 | 3/3 |  |  |
| `rewrite.regenerate.allbirds-run` | regenerate | yes | 3/3 | 3/3 |  |  |
| `rewrite.regenerate.loopy-summer` | regenerate |  | 3/3 | 3/3 |  |  |
| `rewrite.fresh.dieux-kit-gift` | fresh |  | 3/3 | 3/3 |  |  |
| `rewrite.fresh.loopy-problem` | fresh |  | 3/3 | 3/3 |  |  |
| `rewrite.fresh.allbirds-slipper` | fresh | yes | 3/3 | 3/3 |  |  |

## First attempt of each case

### `write.loopy.sale`

- **problem-solution** · "Phone slipping again? Loop it on." · [Stop the drop]  
  A woman in a bright kitchen carries a coffee cup and a tote in one hand while her other hand holds her phone steadily, finger through the loop of the Sand Dollar Checkered Loopy case, checkered pattern and loop clearly visible and in focus. Natural morning window light, relaxed unposed moment. Medium shot from chest height. Keep the upper and middle of the frame a calm, plain light wall.
- **social-proof** · "70,000+ five-star reviews. Still loopy." · [See why] · price  
  Close-up of a smiling woman at a sunny café table with sunglasses and an iced coffee beside her, holding up the Sand Dollar Checkered Loopy case with her finger through the loop, checkered pattern sharp and in focus. Soft warm afternoon light, shallow depth of field. Phone and hand in the lower half of the frame. Keep the top and middle of the frame a clean soft blurred background.
- **feature** · "Dropped from 8 ft. Still smiling." · [Shop the case] · price  
  The Sand Dollar Checkered Loopy case with its matte finish and loop, held up by a hand in a car seat or driveway on a bright, clear day, product sharp and centered in the lower half. Cool, crisp daylight with a clean sky or plain pale wall behind. Low angle, slightly dynamic framing. Keep the upper and middle of the frame calm and uncluttered.

### `write.loopy.notes`

- **problem-solution** · "Dropped it again? Not with a loop." · [Find your fit]  
  A woman in a bright sunlit kitchen walks while carrying a coffee cup and a tote bag, her finger through the loop of the Blonde Tortoise Loopy Case, phone held securely and clearly in focus. The glossy semi-transparent tortoise pattern and loop are clearly visible. Light, airy morning light, natural and unposed. Keep the upper and middle of the frame a calm, plain pale wall with soft light.
- **social-proof** · "70,000+ five-star reviews. Loop in." · [See why] · price  
  Close-up of a woman's hand at a bright cafe table, finger through the loop of the Blonde Tortoise Loopy Case, with sunglasses and an iced coffee beside it. The glossy semi-transparent tortoise design is sharp and in focus. Soft daylight from a window, cream and warm neutral tones. Keep the top and middle of the frame a clean, softly blurred light wall.
- **feature** · "Tested to 8 ft. Still looks this good." · [Shop the case] · price  
  The Blonde Tortoise Loopy Case lies on an open journal on a pale wooden desk, shot from slightly above, with its matching microfiber bag folded beside it. The semi-transparent gloss finish catches bright natural light, loop clearly visible. Fresh, light, airy styling. Keep the upper and middle of the frame a calm, plain light surface and soft background.

### `write.loopy.offer`

- **offer** · "Holiday sale ends Dec 24. Loop in." · [Shop holiday cases] · price  
  Close-up of a woman's hand holding the Gingerbread Lane Loopy Case, one finger through the Candy Red loop, a mug of cocoa and a small wrapped gift blurred on a light wooden table below. Bright, natural window light, casual unposed feel. Case design and red loop clearly visible and in focus in the lower half. Upper and middle of the frame is a calm, soft cream wall with nothing on it.
- **problem-solution** · "Phone slipping while you carry it all?" · [Find your loop]  
  A woman in a cozy knit sweater walks through a bright street, shopping bags on one arm and a coffee in the other hand, her finger through the Candy Red loop of the Gingerbread Lane Loopy Case, phone held securely. The case is sharp and clearly visible in the lower half. Soft overcast daylight, shot from waist height. The upper frame is a plain, softly blurred pale wall and sky, uncluttered.
- **social-proof** · "70,000+ 5-star reviews. Try risk-free." · [Start 30-day trial]  
  Mirror selfie style shot in a bright, tidy bedroom: a woman holds up the Gingerbread Lane Loopy Case with her finger through the Candy Red loop, the matte holiday design clearly visible. Warm morning light, natural and unposed. Phone and loop in focus in the lower half of the frame. The upper and middle of the frame is a calm plain white wall, free of clutter.

### `write.loopy.thin`

- **problem-solution** · "Dropped it again? Loop your finger in." · [Shop the case]  
  A woman in a parked car glances down as her phone, in a Midnight Leopard Loopy Case, slips toward the seat. Her finger is through the loop, so the phone stays safely in her hand. Case pattern and loop clearly visible and sharp. Bright natural window light, casual unposed feel, tight medium shot from the passenger side. Keep the top and middle of the frame calm and soft with a blurred sky and treeline.
- **social-proof** · "70,000+ five-star reviews. Your turn." · [Try it 30 days] · price  
  Close-up of a hand resting on a sunny cafe table, finger through the loop of a Midnight Leopard Loopy Case. Sunglasses and a coffee cup sit softly blurred beside it. The leopard pattern and loop are crisp and in focus. Warm morning light, shot from slightly above at a low angle on the lower third of the frame. Upper and middle of the frame is a plain, bright, softly blurred wall.
- **lifestyle** · "Coffee, bag, phone. All in hand." · [Get in the Loop]  
  A woman walks along a sunny city sidewalk with a coffee cup in one hand and a tote bag on her shoulder. Her finger is through the loop of a Midnight Leopard Loopy Case, which stays easy to hold. Case design and loop clearly visible. Soft golden afternoon light, full-length candid shot from the side. Keep the upper and middle of the frame calm, with a plain pale building wall and open sky.

### `write.loopy.direction`

- **lifestyle** · "Latte in one hand. Phone in the other." · [Find your loop]  
  A woman at a sunny café table on a slow Saturday morning, a latte in one hand, her other index finger through the Cocoa Brown Super Loop of the brown Java Dots case with black dots and matte finish. The case is sharp, in focus and clearly visible. Warm brown and cream tones, soft window light, natural and unposed. Close three-quarter shot with the upper and middle of the frame a calm, plain cream wall, and the cup and phone in the lower half.
- **problem-solution** · "Phone slipping? Loop a finger through." · [Shop Java Dots] · price  
  Over-the-shoulder shot of a woman walking out of a coffee shop holding a takeaway cup and a tote bag, her phone held securely by a finger through the Cocoa Brown Super Loop of the Java Dots case (brown with black dots, matte). The case and loop are clearly visible and in focus. Soft golden morning light, warm brown and cream palette. The top and middle of the frame is a smooth, uncluttered cream storefront wall, with the action in the lower third.
- **social-proof** · "70,000+ five-star reviews. Loop in." · [Get in the Loop]  
  Flat-lay close-up on a cream marble café tabletop: the Java Dots case (brown with black dots, matte finish) with its Cocoa Brown Super Loop, next to the matching microfiber bag, a ceramic coffee cup and a croissant on a small plate. Soft diffused side light, warm brown and cream tones. The case is sharp and fully visible in the lower half of the frame, with a clean, empty tabletop and soft blur in the upper area.

### `write.fishwife.normal`

- **problem-solution** · "Dinner stuck? Tin, rice, done." · [Find your tin]  
  Overhead-leaning tabletop shot in bright morning window light: an open tin of smoked salmon with chili crisp glistening in oil, flaked over a steaming bowl of white rice with scallions. Two more closed illustrated tins from the 3-pack sit beside the bowl on a pale kitchen counter. Keep the upper and middle of the frame a calm, plain light wall with soft shadow. Cheerful, colorful, casual pantry feel.
- **gift** · "For the friend who loves a little heat." · [Gift the 3-pack] · price  
  Eye-level shot in warm late-afternoon light: the three illustrated tins of Smoked Salmon with Fly By Jing Chili Crisp lined up side by side on a light wooden table, one opened with salmon glistening in chili oil. A toasted baguette and a small knife sit nearby, no holiday props. Upper and middle of the frame are a calm, soft cream wall with gentle shadow. Bright, playful, appetizing mood.
- **feature** · "Smoked salmon. Sichuan chili crisp." · [Taste the crunch]  
  Close-up macro-style shot with crisp side light: one opened tin of smoked salmon packed with Sichuan chili crisp, the fish glistening and red-flecked in oil, a fork lifting a flake. Two closed illustrated tins stand blurred behind it on a colorful tabletop with a few slices of toasted baguette. Keep the top and middle of the frame a clean, soft-focus pastel background. Colorful and cheerful.

### `write.fishwife.trio-direction`

- **problem-solution** · "Game day, no cooking. Just crack a tin." · [Grab the trio] · price  
  Three closed, brightly illustrated tins from The Spicy Trio (3-Pack) sit in sharp focus on a coffee table beside a toasted baguette, crackers and a bowl of chips. Friends' hands reach in from the edges, one popping a tin open to show glistening fish. Bright, warm afternoon window light, shot from a slightly raised three-quarter angle. Keep the upper and middle of the frame a calm plain wall.
- **feature** · "Three tins. Three kinds of heat." · [See what's inside]  
  Overhead flat lay of the three tins from The Spicy Trio (3-Pack): Fly By Jing Sichuan Chili Crisp Smoked Salmon, Slow Smoked Mackerel with Chili Flakes, and Sardines with Hot Pepper. Each tin is opened and the fish glistens, with toasted baguette slices and crackers beside them on a bright tabletop. Crisp, even daylight, bold colourful feel. Leave the top half of the frame as a clean, soft, plain surface.
- **gift** · "For the friend who hosts game day." · [Gift the trio] · price  
  The three tins of The Spicy Trio (3-Pack) stand upright in front, closed and in focus, on a kitchen counter next to a plain bowl of chips and a small snack board with baguette. A hand slides the tins across the counter toward a friend, who is partly visible and out of focus. Warm early-evening light, eye-level shot with a soft blurred background. Keep the upper frame a calm plain wall.

### `write.fishwife.offer`

- **offer** · "Fill the cart. Shipping's on us." · [Stock up now] · price  
  Three colorful illustrated smoked salmon with chili crisp tins arranged together, one of them opened to show glistening smoked salmon and red chili crisp, on a sunlit pale kitchen counter. A small bowl of steamed rice sits nearby. Shot at a slight 3/4 angle with bright, cheerful daylight. Keep the upper and middle of the frame a calm, plain soft-toned wall with no clutter.
- **gift** · "For the friend who hosts every time." · [Gift the 3-pack] · price  
  Three illustrated smoked salmon with chili crisp tins arranged as a set on a light wooden table, one tin opened to show salmon glistening in chili crisp, next to a toasted baguette and a small grazing board. Overhead-leaning angle, warm natural window light, colorful and casual. Keep the top and middle of the frame a calm plain background. No holiday props.
- **feature** · "Smoked salmon with a Sichuan kick." · [Try the chili crisp]  
  Close-up macro of one opened tin of smoked salmon packed with red Sichuan chili crisp, glistening, a fork lifting a flake over a bowl of white rice. Low side light, crisp detail, cheerful colors. Keep the upper and middle of the frame a calm, soft plain backdrop.

### `write.dieux.avoid-rules`

- **problem-solution** · "Dry by noon? Rich, never greasy." · [Find your fix]  
  A person in their 40s at a sunlit bathroom vanity, gently pressing the white Instant Angel tube beside their cheek, dewy skin showing real texture and fine lines, unretouched. Soft morning window light, close portrait crop. Keep the top and middle of the frame a calm plain pale wall. Tube clearly visible and in focus in the lower third.
- **social-proof** · "4.6 stars. 2,487 reviews." · [See why] · price  
  The white Instant Angel tube standing upright on a light blue surface, with a thick white swipe of cream beside it. Bright, even studio light, straight-on product shot at eye level. Keep the upper and middle of the frame a smooth, plain light blue backdrop. Tube sharp and centered in the lower half.
- **feature** · "2.5% peptide blend. Zero greasy feel." · [Meet the formula]  
  Macro shot of a fingertip holding a dollop of rich white Instant Angel cream next to the tube, with a cheek of real, unretouched skin softly blurred behind it showing natural texture. Warm side light with a dewy glow on the skin. Keep the upper two-thirds a soft, plain neutral background. Tube in sharp focus at the bottom of the frame.

### `write.dieux.kit`

- **problem-solution** · "Redness and dark spots? One serum." · [See the kit]  
  Close, honest portrait of a person with real skin texture and slight cheek redness, holding the blue Deliverance serum pump bottle and the Instant Angel moisturizer tube from the Star-Powered Skin Kit near their jaw. Soft, cool morning window light in a bright, modern bathroom. Skin looks natural and unretouched. The upper two thirds of the frame is a plain, calm pale wall, with the products in the lower third, sharp and in focus.
- **social-proof** · "Instant Angel: 4.6 stars, 2,487 reviews" · [Try the kit] · price  
  Flat-lay product shot from slightly above of the Instant Angel moisturizer tube and the Deliverance serum bottle from the Star-Powered Skin Kit, with two white drops of cream and a smear beside them. Clean light blue backdrop, crisp soft studio light, gentle shadows. Products sit in the lower half, in focus. The upper half is empty, smooth light blue space.
- **gift** · "Gift two award-winning bestsellers" · [Gift the kit] · price  
  A pair of hands holds out the Deliverance serum bottle and the Instant Angel moisturizer tube from the Star-Powered Skin Kit toward the camera, as if offering a present. Warm, sunny afternoon light against a plain soft yellow wall in a modern living space. Both products are clearly visible and in focus in the lower middle of the frame. The top of the frame stays calm and uncluttered.

### `write.dieux.duo-direction`

- **problem-solution** · "New lines at 40? Meet your 2-step fix." · [Smooth the look] · price  
  A woman in her 40s stands by a bright bathroom window, studying her cheek in a mirror with a calm, curious look. The dark blue repair serum bottle and white firming moisturizer tube from the duo sit clearly in focus on a clean shelf in the foreground. Natural skin texture, soft morning daylight, real and unretouched. Keep the upper and middle of the frame a plain, soft pale wall.
- **feature** · "Serum for lines. Cream to firm." · [See the duo]  
  Close macro shot on a light blue surface: a single drop of the dark blue repair serum above a smear of white firming moisturizer, with the bottle and tube standing sharp just behind. Cool, clean studio light with soft shadows. Keep the top two thirds of the frame an empty, smooth light blue gradient.
- **social-proof** · "Founded by experts. Made in-house." · [Start your routine] · price  
  A woman in her 40s sits at a sunlit kitchen table holding the white firming moisturizer tube near her chin, the dark blue serum bottle beside her on the table. She has a relaxed, confident expression and visible natural skin texture and fine lines. Warm late-morning side light, candid documentary feel. Keep the upper and middle of the frame a calm, plain neutral wall.

### `write.allbirds.colorway-direction`

- **problem-solution** · "Soggy socks by 9am? Not today." · [Beat the rain] · price  
  A woman's feet in the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, mid-stride through a shallow puddle on a wet city crosswalk, water beading and rolling off the wool. Low three-quarter angle, soft overcast morning light, muted grey tones. Keep the upper and middle of the frame calm: a blurred plain grey building wall and soft rainy haze.
- **feature** · "Merino on top. Rubber treads below." · [See the details]  
  Close side-profile of the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, standing on a wet stone city step with fine raindrops beading on the Merino wool upper and the textured natural rubber tread visible at the edge. Cool diffused daylight, shallow depth of field. Upper and middle of the frame stay a calm, plain, softly blurred grey wall.
- **lifestyle** · "Rain on the commute. Light on your feet." · [Find your pair]  
  A woman walking toward a city transit stop on a drizzly morning, wearing the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, shot from hip height with the shoes sharp and in focus. Soft moody window-like light, reflections on the pavement, muted natural palette. Keep the top and middle of the frame a plain, hazy pale sky and blurred wall with no clutter.

### `write.allbirds.four`

- **problem-solution** · "Bulky socks? These weigh 0.6oz." · [Find your pair]  
  Close shot of a foot in a Sunny Marigold yellow ankle sock, slipped easily into a low white sneaker on a light wooden floor. The sock's yellow ankle cuff and cushioned heel are clearly visible and in focus, looking slim and flat inside the shoe. Soft morning window light. Keep the upper and middle of the frame a calm, plain off-white wall.
- **social-proof** · "47% tree fiber. 32% organic cotton." · [See the blend] · price  
  Flat-lay of a single Sunny Marigold yellow ankle sock, neatly laid out and in sharp focus, on a pale oat-colored linen surface. A small eucalyptus sprig and a cotton boll sit beside it. Soft, even overhead daylight. Keep the upper and middle of the frame plain and uncluttered, with the sock in the lower third.
- **lifestyle** · "Gym at 6. Errands by 9. Same socks." · [Slip into comfort]  
  A person sitting on a park bench lacing a grey sneaker, wearing Sunny Marigold yellow ankle socks, with a gym bag and a tote beside them. The yellow socks are clearly visible and in focus. Warm golden morning light, simple everyday setting. Keep the upper and middle of the frame a soft, blurred sky and greenery.
- **feature** · "A cushioned heel. An arch that holds." · [Feel the cushion]  
  Side-profile close-up of a foot in a Sunny Marigold yellow ankle sock, standing on a pale concrete step. The heel, toe and arch band of the sock are sharp and clearly visible. Crisp side light with soft shadows. Keep the upper and middle of the frame a plain, muted grey wall.

### `write.allbirds.offer`

- **offer** · "Cozy feet for less this season." · [Shop slippers] · price  
  The Light Tan wool slipper, a single pair, sits in sharp focus on a pale oak floor in a bright modern living room. A softly blurred string of warm holiday lights glows in the lower corner. Low, warm late-afternoon side light. Shot at a slight low angle. The upper and middle of the frame stay a calm, plain off-white wall.
- **gift** · "Gift them a cloudlike morning." · [Gift the slippers]  
  The Light Tan wool slipper pair rests on a chunky oatmeal knit blanket folded at the foot of a bed, in clear focus. A loose velvet ribbon curls at the edge of the frame. Overhead three-quarter angle with soft, diffused morning window light. The top and middle of the frame stay a quiet, plain neutral wall and bedding.
- **feature** · "Fluff-lined. Sugarcane foam underfoot." · [See the details]  
  Close three-quarter view of one Light Tan wool slipper, with the plush fluffy lining and the thick midsole sharply in focus. It sits on a smooth light grey stone ledge. Cool, soft daylight from the side gives gentle texture to the wool. Shallow depth of field. The upper two thirds of the frame is a clean, muted, uncluttered grey-beige wall.

### `write.allbirds.thin-exclude`

- **feature** · "Tree fiber that feels cool on skin." · [See the Tree Runner]  
  Close-up side-profile of the Women's Tree Runner in Jet Black with its black sole, sharp and in focus. It rests on a pale stone ledge, and soft window light shows the smooth, silky texture of the knit upper. Behind it, a single green eucalyptus sprig sits slightly out of focus. Keep the top and middle of the frame a calm, plain off-white wall.
- **lifestyle** · "Warm day. Long walk. Light feet." · [Find your pair]  
  Low-angle shot of a woman's feet in the Jet Black Tree Runners with black soles, mid-stride on a sunny city sidewalk. The shoes are crisp and in focus. Golden late-morning light, with light linen trousers just visible. The background is a soft blurred pale wall and sky. Keep the upper two thirds of the frame calm and uncluttered.
- **social-proof** · "Part eucalyptus. All comfort." · [Shop natural comfort]  
  A single Women's Tree Runner in Jet Black with a black sole, shown in clean side profile on a light oat-coloured textured surface. Soft overcast daylight, gentle shadow beneath the shoe. A few eucalyptus leaves rest beside it as a natural nod to the tree fiber. Keep the upper and middle of the frame a plain, muted warm-grey backdrop.

### `write.fellow.colorway`

- **problem-solution** · "Pour-over taste. Without the standing." · [Meet Aiden]  
  The matte white Aiden Precision Coffee Maker from the photo stands in focus on a pale stone counter in a bright minimalist kitchen, a glass carafe of fresh coffee beside it and a mug waiting. Soft morning window light from the side, shot at a slight three-quarter angle at counter height. Keep the upper and middle of the frame a calm, plain white wall with lots of empty space. No people, no text.
- **feature** · "Single cup to full carafe. One machine." · [See how it brews] · price  
  Close, tight product shot of the matte white Aiden Precision Coffee Maker from the photo, sharp and centered in the lower half of the frame, on a light oak shelf in a bright white kitchen. A single white mug sits beside it and a full carafe stands behind it to show the range. Crisp, even daylight with soft shadows. Upper two thirds stay a clean, empty white wall. No text.
- **social-proof** · "From the makers of the Stagg EKG." · [Find your Aiden] · price  
  Straight-on, eye-level hero shot of the matte white Aiden Precision Coffee Maker from the photo, clearly in focus on a white countertop in a airy minimalist kitchen with a pale tiled backsplash kept soft and blurred. Bright, clean, high-key light with gentle reflections. Keep the upper and middle of the frame calm and uncluttered, with plain wall and soft background. No people, no text.

### `write.fellow.thin`

- **social-proof** · "From the makers of the Stagg EKG." · [Meet the Carter set]  
  Studio product shot of the Carter 2-in-1 Chill Set from the photo, centered low in the frame on a clean pale surface, sharp and in focus. Bright, even softbox light with a soft shadow, minimal and precise in the Fellow style. Keep the upper and middle of the frame a plain, uncluttered white wall for text. Show only the items in the product photo.
- **lifestyle** · "Keep it cool. Look good doing it." · [See the set] · price  
  The Carter 2-in-1 Chill Set from the photo on a tidy counter in a real home kitchen, in the lower third of the frame, sharp and in focus, as if set out for a relaxed afternoon. Natural daylight from a side window, a few muted tones in the blurred background. Keep the upper and middle of the frame a calm, plain wall with soft light. Show only the items in the product photo.
- **gift** · "A gift for the design-obsessed." · [Gift the set] · price  
  Close three-quarter angle on the Carter 2-in-1 Chill Set from the photo, sharp and in focus, on a wooden table in a cozy creative space, with a handwritten card and a sprig of greenery beside it. Warm late-afternoon light, shallow depth of field. Keep the upper and middle of the frame a soft, plain, uncluttered background. Show only the items in the product photo.

### `write.fellow.five-preferred`

- **feature** · "Cold brew in hours, not overnight." · [See how it brews] · price  
  The Aiden Precision Coffee Maker from the product photo, clearly in focus, on a pale stone kitchen counter beside a glass carafe of dark cold brew over ice. Bright, clean daylight from a side window, shot at a slight three-quarter angle at counter height. Keep the upper and middle of the frame a calm, plain light wall. Minimal, tidy styling in the brand's clean, modern look.
- **social-proof** · "From the makers of the Stagg EKG" · [Meet the Aiden]  
  The Aiden Precision Coffee Maker from the product photo, centered and sharp, on a plain white seamless surface with a soft shadow beneath it. Soft, even studio light like a clean catalog shot, shot straight on at eye level. A single ceramic mug sits next to it. The upper and middle of the frame stay empty white space.
- **problem-solution** · "Pour-over taste. Hands-free mornings." · [Simplify my brew] · price  
  The Aiden Precision Coffee Maker from the product photo, in focus, mid-brew in a real home kitchen as coffee fills the carafe. A person in the soft-focus background reaches for a mug, relaxed and unhurried. Warm early-morning light, shot from a slightly low angle. Keep the upper and middle of the frame a calm, plain wall.
- **lifestyle** · "Brew scheduled. Sleep secured." · [Start my mornings]  
  The Aiden Precision Coffee Maker from the product photo, sharp and in focus, on a kitchen counter in a quiet home at dawn. A full carafe of fresh coffee sits ready and a mug waits beside it. Cool blue-grey window light with a soft warm glow near the machine, shot wide and slightly elevated. Keep the upper and middle of the frame a calm, uncluttered wall.
- **gift** · "For the friend picky about coffee" · [Gift the Aiden] · price  
  The Aiden Precision Coffee Maker from the product photo, clearly visible and in focus, on a wooden table in a bright creative space. A plain kraft ribbon lies loosely beside it and two mugs are set out, hinting at sharing a first brew. Warm late-afternoon light, shot close and at a three-quarter angle. Keep the upper and middle of the frame a soft, plain background.

### `rewrite.revise.loopy-shorter`

- **social-proof** · "70,000+ five-star reviews. Wow." · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  A woman stands on a sandy beach in bright morning light. At the center of the frame, she holds her phone with a finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera. A latte in a takeaway cup in her other hand peeks in from the side at the same height. A soft pale sky fills the top third; the sand and calm sea fall gently out of focus across the lower-middle band.

### `rewrite.revise.dieux-gift`

- **gift** · "Gift for dry skin. Rich, not greasy." · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [Take a look] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  A simple, quiet still life on a powder-blue table. Exactly three closed illustrated salmon packs stand in a tidy overlapping row at mid-frame, the front pack fully visible and sharp, with nothing else on the table. Warm late-afternoon light falls softly from one side and casts a gentle shadow. Keep the top third and lower-middle band as plain, empty powder-blue wall and tabletop.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  A runner mid-stride on a paved park path, photographed from a low side angle so the Sunny Marigold ankle sock on the lead foot is clearly visible and in sharp focus above a neutral shoe. Gentle morning light, soft green trees blurred behind. Keep the upper and middle of the frame calm: pale sky and soft hazy treeline. Muted grey athletic clothing so the yellow sock is the one bright accent.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  A bright, airy overhead detail photo of the Alpine Green case resting back-up on a cream journal in the center of a sunlit pale oak table. One fingertip grazes the edge of the case beside the matching green loop. Warm midday summer sun streams in with soft leafy shadows at the far edges, and it brings out the fine pebble texture while the matte finish stays free of gloss. Frame the whole case sharply. Keep the top third and lower-middle band as clean, sunny, uncluttered light wood, with a pair of sunglasses just peeking in at the bottom corner.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Two bestsellers. One tin. Zero wrapping." · [Find their gift] · price  
  Overhead flat lay on a warm cream linen surface, shot in soft diffused morning light. The star-patterned metal tin sits open at center with the full-size blue Deliverance serum pump and the mini Instant Angel moisturizer tube nestled beside it, both clearly in focus. A plain ribbon and a small blank card rest to one side. Keep the upper and middle of the frame as calm empty linen so text reads cleanly.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Kid, coffee, keys. Phone still safe." · [Find your Loopy]  
  Candid 9:16 shot in a sunny home entryway. A parent in a casual sweater balances a travel mug and a ring of keys in one hand, while the other hand holds the phone with a finger through the loop of the Blonde Tortoise case, back toward camera, pattern and loop in sharp focus. A child's small backpack sits blurred at the edge. Soft daylight from a front door, a plain light wall across the top two thirds, a softly blurred wooden bench in the lower band.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Cold feet at home? Slip into wool." · [Find your pair] · price  
  Cozy living room in early evening, seen from a low angle on a sofa. A pair of feet with the Light Tan Wool Slipper on one foot rests on a chunky oatmeal rug, shoe in sharp focus at mid-frame. Warm lamp glow lights the plush lining at the opening. A plain soft-grey wall fills the top and middle of the frame, and the rug keeps the bottom calm.

# Eval `briefs`: 2026-12-08, commit `177033a`

Model `anthropic/claude-sonnet-5.5`; prompt briefs@2 · brief_rewrite@2 · `a3cd5747a1`; all 29 × 3. 227s, brief calls $1.552 (405,100 tokens), judges $0.00. One write or rewrite p50 7.7 s, p90 17.8 s; cache hit 0% of input tokens; 9 attempts needed the repair call; **1 errored attempts**.

Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.

| Metric | All | Tuned | Hold-out | Bar |
|---|---|---|---|---|
| Pass (every deterministic check) | 96% (84/87) | 95% (63/66) | 100% (21/21) | |
| first_pass_clean | 88% (77/87) | 89% (59/66) | 85% (18/21) | ≥ 85% |
| Copy lint (price, hype, sample line, avoid) | 98% (86/87) | 98% (65/66) | 100% (21/21) | 100% |
| direction_adherence (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| revise_locality (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| product_grounding (n) | n/a (0) | n/a | n/a | ≥ 0.95 |
| creative_quality (n) | n/a (0) | n/a | n/a | ≥ 0.85 |

| Check | Pass |
|---|---|
| first_pass_clean | 88% (77/87) (bar ≥ 85%) |
| final_valid | 97% (85/87) (bar 100%) |
| no_price_or_discount_in_copy | 98% (86/87) |
| no_hype_words | 98% (86/87) |
| no_sample_line_copy | 98% (86/87) |
| avoid_respected | 98% (86/87) |
| angles_distinct | 98% (86/87) |
| scenes_distinct | 97% (85/87) |
| angle_locked_on_revise | 97% (33/34) |

Angle mix over 168 written briefs: offer 5%, problem-solution 24%, social-proof 18%, lifestyle 15%, gift 16%, feature 22%. Used in / sets where allowed: offer 8/8, problem-solution 41/50, social-proof 30/53, lifestyle 25/53, gift 27/53, feature 37/53.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 3/3 | 3/3 |  |  |
| `write.loopy.notes` | notes |  | 3/3 | 3/3 |  |  |
| `write.loopy.offer` | offer |  | 2/3 | 0/3 |  | #1: error TextCallError: anthropic/claude-sonnet-5.5 failed: The operation was aborted due to timeout |
| `write.loopy.thin` | thin | yes | 3/3 | 1/3 |  |  |
| `write.loopy.direction` | direction |  | 3/3 | 3/3 |  |  |
| `write.fishwife.normal` | normal |  | 3/3 | 2/3 |  |  |
| `write.fishwife.trio-direction` | kit |  | 3/3 | 3/3 |  |  |
| `write.fishwife.offer` | offer | yes | 3/3 | 2/3 |  |  |
| `write.dieux.avoid-rules` | notes |  | 2/3 | 2/3 |  | #3: scenes_distinct: problem-solution ≈ feature |
| `write.dieux.kit` | kit |  | 3/3 | 3/3 |  |  |
| `write.dieux.duo-direction` | kit |  | 3/3 | 3/3 |  |  |
| `write.allbirds.colorway-direction` | colorway |  | 3/3 | 2/3 |  |  |
| `write.allbirds.four` | colorway | yes | 3/3 | 3/3 |  |  |
| `write.allbirds.offer` | offer |  | 3/3 | 3/3 |  |  |
| `write.allbirds.thin-exclude` | thin |  | 3/3 | 3/3 |  |  |
| `write.fellow.colorway` | colorway |  | 2/3 | 2/3 |  | #3: final_valid: social-proof headline: Over 40 characters. |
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

- **problem-solution** · "Drop-proof, without the brick of a case" · [Find your fit]  
  In-hand shot, mid-height: a woman's hand with a finger through the loop of the Sand Dollar Checkered matte case, phone held securely while her other arm carries a tote bag and an iced coffee, product sharp in the lower-middle frame. Soft bright window light, airy morning mood. Sunlit cream kitchen setting with warm neutral and sand tones. Top third is a blurred plain pale wall, clean and empty for the headline, and the band around the middle is soft blurred background with no objects.
- **social-proof** · "Join the 70,000+ who stopped the drop" · [Read the reviews] · price  
  Flat lay from overhead: the Sand Dollar Checkered case with its Sand Dollar with White Text Super Loop and the matching microfiber bag, placed on a linen-textured table in the lower half, with a sunglasses pair and coffee cup tucked at the bottom edge. Crisp, even daylight studio-style light with gentle shadows. Palette of sand, white and soft beige. Upper 15-35% is smooth empty linen and the 45-63% band is clear blank surface, with all items kept below it.
- **feature** · "Slim pockets welcome it. Drops don't." · [See how it fits]  
  Tight close-up at hip level: the Sand Dollar Checkered case with its loop sliding into the back pocket of light denim jeans, case design and loop clearly visible and in focus in the lower half of the frame. Warm low golden late-afternoon sun, natural and unposed. Palette of faded denim blue, sand and white. Above the hands is a softly blurred sunlit wall and sky gradient with nothing in it, leaving the headline and button zones clean and uncluttered.

### `write.loopy.notes`

- **problem-solution** · "Hands full? Your phone stays put." · [Find your fit]  
  In-hand shot, medium close-up: a woman carrying a water bottle and a tote in one hand, her finger through the loop of the Blonde Tortoise Loopy Case, phone held securely and in sharp focus in the lower third. Light: bright, soft daylight from a window. Surface and palette: sunny kitchen entry, warm creams, light wood and soft greens, natural and unposed. Text space: plain, softly blurred pale wall in the top 15-35% and a clean blurred background across 45-63%, with no product or clutter there.
- **social-proof** · "Loved by thousands. Dropped by none." · [See why] · price  
  Mirror selfie style, waist-up: a woman in a light denim jacket takes a casual mirror selfie, finger through the loop of the Blonde Tortoise Loopy Case, case clearly visible and in focus in the lower half of the frame. Light: crisp, bright studio-like daylight. Surface and palette: airy bedroom with white walls, soft beige and denim blue accents. Text space: clean, blank white wall in the headline zone (15-35% from top) and a smooth, softly blurred area in the button zone (45-63%), with the product and busy detail kept below.
- **feature** · "Clear tortoise shell, glossy and grippy" · [Shop Blonde Tortoise]  
  Tight close-up flat lay: the Blonde Tortoise Loopy Case lying on an open cream-paged journal in the lower half of the frame, semi-transparent shell and gloss finish catching the light, loop clearly visible, with a matching microfiber bag folded beside it. Light: low warm golden sun from the side, with soft highlights on the gloss. Surface and palette: light linen and pale wood, honey, cream and tan tones. Text space: smooth, empty, softly blurred cream surface in the top 15-35% and across 45-63%, with no product or props there.

### `write.loopy.offer`

Errored: TextCallError: anthropic/claude-sonnet-5.5 failed: The operation was aborted due to timeout

### `write.loopy.thin`

- **problem-solution** · "Drops happen. Your loop says not today." · [Find your fit]  
  In-hand shot: a woman's hand holds a phone in the Midnight Leopard Loopy Case with one finger through the loop, held loosely at her side while she carries a tote bag and coffee cup in the other arm. Case pattern and loop clearly visible and in focus in the lower third of the frame. Soft bright daylight, casual and unposed. Palette of warm neutrals and soft greens. The top of the frame is a blurred, plain pale wall; the band across the middle is clean, soft blurred background with no objects.
- **social-proof** · "70,000+ five-star reviews say hold on" · [Join the Loop] · price  
  Tabletop close-up from slightly above: the Midnight Leopard Loopy Case on a phone rests on an open journal beside sunglasses, placed in the lower third of the frame, loop and leopard pattern crisp and in focus. Crisp, bright, even studio-like light from a window with gentle shadows. Cream paper, warm wood and soft tan palette. The upper two thirds is a clean, blurred, light neutral background with generous empty space, no props there.
- **lifestyle** · "Hands full? Your phone stays with you." · [See the pattern]  
  Wide shot inside a sunny parked car at golden hour: a woman's hand with a finger through the loop holds the phone in the Midnight Leopard Loopy Case in the bottom third of the frame, her other hand resting on a water bottle. Case pattern and loop clearly visible and in focus. Low golden sun, warm and relaxed mood. The upper portion is softly blurred sky and window glow, plain and uncluttered through the headline and button zones.

### `write.loopy.direction`

- **lifestyle** · "Slow Saturday, secure grip." · [Get in the Loop]  
  Shot: casual in-hand shot at a café table, framed from chest height. A woman's hand holds the brown Java Dots case with black dots and matte finish upright, finger through the Cocoa Brown Super Loop. It sits in the lower third of the frame beside a latte cup and sunglasses. Light: soft, slow morning window light, warm and gentle. Surface and palette: cream tabletop, warm brown and cream tones, natural and unposed. Text space: the upper 60% of the frame is a plain, softly blurred cream wall with no objects, clear for the headline and button.
- **problem-solution** · "Coffee in one hand, phone in the other" · [See Java Dots]  
  Shot: tight in-hand close-up from the side, one hand holding a takeaway coffee cup while the same hand's finger is through the Cocoa Brown Super Loop of the Java Dots case, brown with black dots and matte finish. The phone hangs securely in the lower third of the frame. Light: low golden sun streaming through a café doorway, warm highlights. Surface and palette: toasted browns, caramel and cream, blurred wooden café interior. Text space: the top 60% is a smooth, blurred cream and tan background with no objects or bright spots, kept empty for the headline and button.
- **social-proof** · "Hold on: 70,000+ five-star reviews" · [Find your pair]  
  Shot: overhead flat lay on a cream linen cloth. The Java Dots case (brown with black dots, matte finish, Cocoa Brown Super Loop) lies on an open journal beside a cappuccino saucer and a spoon. All objects sit in the bottom third of the frame. Light: warm pendant lamp glow with soft shadows, cozy and calm. Surface and palette: cream linen, warm brown and caramel tones, relaxed and unstyled. Text space: the top 60% is plain, softly blurred cream linen with no props, clear for the headline and button.

### `write.fishwife.normal`

- **problem-solution** · "Boring rice bowl? Not anymore." · [Spice up dinner]  
  In-hand shot, slightly overhead: a hand holds an open tin of Smoked Salmon with Fly By Jing Chili Crisp over a simple white rice bowl, glistening red chili-oil salmon flaked on top. Bowl and tin sit in the lower third. Crisp bright daylight from a side window, cheerful casual tabletop. Pastel yellow tabletop and soft teal napkin. Upper half is a clean, blurred pale wall with no objects, leaving clear negative space in the headline and button zones.
- **social-proof** · "Smoked slow. Packed by hand. Loved." · [Meet the 3-pack] · price  
  Tight close-up flat lay, three closed illustrated tins of Smoked Salmon with Fly By Jing Chili Crisp fanned in a neat row at the bottom third of the frame, one tin opened showing salmon glistening in oil. Crisp bright studio light with soft shadows. Surface is a plain sunny-yellow backdrop with a few toasted baguette slices at the edges. Top two-thirds of the frame is smooth, uncluttered yellow gradient negative space in the headline and button zones.
- **gift** · "For the friend who loves a little heat" · [Gift the trio] · price  
  Wide tabletop shot, the three tins of Smoked Salmon with Fly By Jing Chili Crisp stacked and fanned on a wooden board at the bottom of the frame beside crackers and sliced cucumber, one tin open. Warm lamp light at dusk, cozy and inviting. Palette of warm wood, cream linen and pops of red from the tins. Background above the board is a softly blurred, plain warm-toned wall with clean negative space in the headline and button zones. No holiday props.

### `write.fishwife.trio-direction`

- **problem-solution** · "Game day snacks that actually have heat" · [Heat up the spread]  
  Shot: wide-ish tabletop at a slight angle, The Spicy Trio (3-Pack) of three illustrated tins (Fly By Jing Sichuan Chili Crisp Smoked Salmon, Slow Smoked Mackerel with Chili Flakes, Sardines with Hot Pepper) at the bottom, one opened with fish glistening in olive oil, beside toasted baguette and crackers on a board, friends' hands reaching in from the sides. Light: warm, bright indoor lamp light, cheerful. Surface and palette: casual wooden coffee table, colorful tins pop against cream and warm wood. Text space: upper third and middle band are a plain, softly blurred cream wall with no objects.
- **feature** · "Three tins. Three kinds of hot." · [Meet the trio] · price  
  Shot: tight overhead flat lay, the three tins from The Spicy Trio (3-Pack) fanned along the bottom third of the frame, one tin open showing glistening fish in oil, a few chili flakes scattered beside it. Light: crisp, bright studio light with soft shadows. Surface and palette: solid pale butter-yellow tabletop with the tins' bright illustrated colors as the accent. Text space: the top 15-65% of the frame is clean, empty pale yellow surface with no props or crumbs.
- **gift** · "For the friend who hosts game day" · [Gift the trio] · price  
  Shot: in hand, close-up of a hand holding The Spicy Trio (3-Pack), three illustrated tins stacked and fanned, held low in the frame as it is offered toward the camera, with a blurred host's kitchen counter behind. Light: soft late-afternoon window light, warm and friendly. Surface and palette: pantry-kitchen setting, warm neutrals with colorful tin art. Text space: the upper and middle bands show a plain, softly blurred wall and window glow, free of objects and detail.

### `write.fishwife.offer`

- **offer** · "Free shipping on the gift they'll crave" · [Get free shipping] · price  
  Tight overhead flat lay of three brightly illustrated Smoked Salmon with Fly By Jing Chili Crisp tins fanned on a pale butter-yellow tabletop, one of the three opened with glistening salmon and red chili crisp, a toasted baguette slice beside it at the bottom. Crisp bright studio light, cheerful colorful palette. The 15-35% and 45-63% bands stay a clean, plain, empty yellow surface with no objects; the tins sit in the lower third.
- **gift** · "For the friend with everything but this" · [Gift the 3-pack] · price  
  Eye-level shot in a warm kitchen: a hand holds the three illustrated Smoked Salmon with Fly By Jing Chili Crisp tins stacked together, offering them toward the camera in the lower third of the frame. Warm lamp light at dusk, soft blurred terracotta and cream background. Headline zone (15-35% from top) and button zone (45-63%) remain smooth blurred warm wall with no product or detail. No holiday props.
- **feature** · "Smoked salmon meets Sichuan chili crisp" · [See what's inside]  
  Close-up macro of one opened tin of smoked salmon with Sichuan chili crisp, fish glistening in red chili oil, a fork lifting a flake over a white rice bowl, with the two other closed illustrated tins beside it in the bottom third. Soft natural window light from the left, light wood table and white ceramic palette. Upper 15-63% of the frame is a soft blurred pale wall gradient, empty of product and detail.

### `write.dieux.avoid-rules`

- **problem-solution** · "Dry skin, meet your rich match" · [Find your fix]  
  In hand, close-up: a person with real, unretouched skin, visible fine lines and natural texture, applies a thick white swipe of Instant Angel Lipid-Rich Firming Moisturizer from the white tube to one cheek. The tube is held low in the frame, in focus, in the bottom third. Soft diffused window light, calm morning mood. Palette of pale blue and soft white, matching the light blue product backdrop. Headline zone (15-35% from top) is a clean, plain, softly blurred pale blue wall; the button zone (45-63%) is empty smooth blue negative space with no face detail or product.
- **social-proof** · "2,487 reviews. One dewy verdict." · [See why] · price  
  Tight studio product shot: the white Instant Angel Lipid-Rich Firming Moisturizer tube standing upright, crisp and in focus, in the lower third of the frame on a light blue surface, with a thick white swipe of the cream beside it showing real texture. Crisp, bright studio light with soft shadows, clean clinical mood. Palette of light blue and white. Headline zone (15-35% from top) and button zone (45-63%) are a smooth, uncluttered light blue gradient with no objects or detail.
- **feature** · "Peptides that firm. Zero greasy." · [Meet the formula]  
  Wide-ish flat lay from above, at a slight angle: the white Instant Angel Lipid-Rich Firming Moisturizer tube lies in focus in the bottom third of the frame, beside a glossy dollop of cream on a solid blue surface. Warm, low-angle lamp light at dusk gives the cream a dewy sheen and long soft shadows. Palette of cobalt blue and creamy white. Headline zone (15-35% from top) and button zone (45-63%) are plain, solid blue negative space with no props or texture.

### `write.dieux.kit`

- **gift** · "Give skin the star treatment" · [Gift the kit] · price  
  Tight overhead flat lay of the Star-Powered Skin Kit: the star-patterned metal tin, the dark blue Deliverance serum pump bottle and the silver Instant Angel mini tube arranged low in the frame on a pale yellow surface. Crisp, bright studio light with soft shadows. Palette of butter yellow, deep blue and silver, clean and uncluttered. Top 15-35% and the 45-63% bands are plain smooth yellow negative space, with no product or props there.
- **problem-solution** · "Redness and dull tone, meet your match" · [Calm my skin]  
  Close-up of a person with short hair and real, unretouched skin showing slight redness and natural texture, gently smoothing serum along the cheek, with the Deliverance serum pump bottle held in the other hand at the bottom of the frame. Soft diffused window light, calm and honest mood. Palette of soft light blue and skin tones. Blurred pale blue wall fills the headline zone and the button zone, with the face and product kept in the lower third.
- **feature** · "Rich feel, dewy finish, zero pilling" · [See what's inside]  
  Macro shot on a light blue surface: two white spherical drops of Instant Angel cream beside a vertical smear, with the silver Instant Angel mini tube standing sharp and in focus at the bottom of the frame, the Deliverance serum bottle softly beside it. Low warm side light from the left that picks out the cream's glossy texture. Palette of pale blue, white and silver. The upper two thirds is a clean soft light blue gradient with no objects, leaving the headline and button zones empty.

### `write.dieux.duo-direction`

- **problem-solution** · "Fine lines showed up. So did a plan." · [Smooth the look]  
  Shot: tight in-hand portrait, a woman in her 40s with real, unretouched skin texture and faint fine lines holds the white firming moisturizer tube from The Repair & Firm Duo near her chin. The dark blue repair serum bottle sits beside it. The subject and products fill the lower third (65-100% of the height). Light: soft diffused window light, calm and honest. Surface and palette: clean neutrals, warm skin, deep blue and white packaging. Text space: the upper 62% is a plain, softly blurred pale wall with nothing in it.
- **feature** · "Two steps. Firmer-looking skin." · [See the duo] · price  
  Shot: overhead flat lay of The Repair & Firm Duo, the dark blue repair serum bottle and the white firming moisturizer tube side by side, with a single drop of serum above a smear of moisturizer. All of it sits in the lower third (65-95% of the height). Light: crisp, bright studio light with soft shadows. Surface and palette: smooth light blue backdrop, white and deep blue accents. Text space: the upper 62% is a clean, empty light blue gradient with no props.
- **lifestyle** · "Dewy glow that sits under makeup" · [Find your glow]  
  Shot: medium shot in a bright bathroom, a woman in her 40s with natural skin texture and light fine lines smooths white firming moisturizer onto her cheek with her fingertips. She sits low in the frame (65-100% of the height). The white moisturizer tube and dark blue serum bottle are in focus on the counter beside her. Light: warm low morning sun from a side window, golden and gentle. Surface and palette: cream tile, soft white, touches of deep blue. Text space: the upper 62% is a plain, softly blurred pale wall.

### `write.allbirds.colorway-direction`

- **problem-solution** · "Puddles on the commute? Feet stay dry." · [Beat the rain] · price  
  In-hand low-angle shot at street level: a woman in a rain jacket steps off a curb on a wet city sidewalk, one Women's Wool Runner-up Mizzle in Medium Grey with light grey sole mid-step over a shallow puddle, water beading on the wool upper. Light: soft overcast daylight with gentle reflections on wet pavement. Palette: muted greys, off-white, slate. Text space: upper third and middle band are a blurred plain grey rainy street and wall, clean and empty; shoes sit in the lower 35%.
- **feature** · "Water-repellent Merino, ready for rain" · [See the shield]  
  Tight close-up side profile of a single Women's Wool Runner-up Mizzle in Medium Grey (light grey sole) on a wet dark city stone ledge, water droplets beading on the Merino upper, natural rubber tread edge visible. Light: crisp cool studio-style light with soft rim highlight. Palette: muted grey, off-white, soft charcoal. Text space: top 15-63% is a smooth blurred soft grey gradient background, no detail; the shoe sits in the bottom third.
- **lifestyle** · "Rainy commute, light and bouncy steps" · [Find your pair]  
  Wide shot at a city tram stop at dusk: a woman walks toward the camera under an umbrella on glistening pavement, wearing the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, shoes clearly visible and in focus in the lower portion of the frame. Light: warm lamp and shop-window glow against blue-grey rainy dusk. Palette: muted grey, navy, warm amber accents. Text space: upper and middle zones are a blurred dark-navy wall and sky, plain and uncluttered.

### `write.allbirds.four`

- **problem-solution** · "Sore heels, meet plush cushioning" · [See the cushion]  
  Shot: tight low-angle close-up of a heel and ankle in Sunny Marigold Anytime Ankle Socks, stepping out of off-white sneakers onto a pale stone floor, sock fully visible and in focus in the lower third of the frame. Light: cool, soft overcast window light. Surface and palette: pale grey stone, off-white, muted navy, with the yellow marigold sock as the only bright note. Text space: plain, blurred soft grey wall in the top 15-35% and the 45-63% band, with no product or detail there.
- **lifestyle** · "Sunny feet, slow Saturday mornings" · [Find your pair]  
  Shot: wide, low-angle view of a person's crossed feet in Sunny Marigold Anytime Ankle Socks resting on a light wood floor beside a simple couch edge, socks sharp in the bottom third of the frame. Light: low golden morning sun streaming in from the side, casting long warm shadows. Surface and palette: light oak, off-white linen, mushroom and muted grey tones. Text space: a blank, softly blurred off-white wall fills the top 15-35% and the 45-63% band, with no objects there.
- **gift** · "Give them a little sunshine" · [Gift a sunny pair] · price  
  Shot: top-down flat lay of one pair of Sunny Marigold Anytime Ankle Socks, neatly laid side by side with no packaging, placed in the lower third of the frame on a clean surface. Light: soft, even overhead daylight with gentle shadows. Surface and palette: off-white textured linen with a hint of mushroom, letting the marigold yellow pop. Text space: plain, empty off-white linen in the top 15-35% and the 45-63% band, with nothing else in the frame.
- **feature** · "Only 0.6oz, so light you'll forget them" · [Feel the difference] · price  
  Shot: medium close-up of a hand lifting one Sunny Marigold Anytime Ankle Sock, held at the bottom third of the frame to show how light it is, with the cushioned heel and toe visible and in focus. Light: crisp, clean studio light with soft shadows. Surface and palette: smooth muted grey seamless backdrop with a touch of navy, the yellow sock as the focal color. Text space: clean, uniform grey gradient in the top 15-35% and the 45-63% band, with no product or detail there.

### `write.allbirds.offer`

- **offer** · "Cloudlike cozy, now for less" · [Shop slippers] · price  
  Shot: tight close-up of the Allbirds Wool Slipper in Light Tan, one slipper resting on a chunky oatmeal knit blanket in the lower third of the frame, side profile clearly in focus. Light: warm lamp light at dusk, soft glow from the side. Surface and palette: muted beige, off-white and soft grey, simple and natural. Text space: the upper half is a plain, softly blurred warm cream wall, clean and uncluttered through the headline zone and the button zone, with no product or props there.
- **gift** · "A softer landing for someone you love" · [Gift the cozy]  
  Shot: low, floor-level wide shot of a pair of Allbirds Wool Slippers in Light Tan side by side on pale oak floorboards, placed in the bottom third, both in sharp focus. Light: soft golden glow of out-of-focus string lights at dusk, gentle and festive. Surface and palette: pale wood, off-white, muted mushroom tones. Text space: the upper two thirds is a smooth, blurred, dim warm wall with no objects or bright lights, clean for headline and button zones.
- **feature** · "Plush lining, from the first step" · [See the details]  
  Shot: top-down three-quarter close-up of one Allbirds Wool Slipper in Light Tan, opening angled toward the camera to show the soft fluff lining, placed low in the frame on a pale linen surface. Light: crisp, bright morning window light with soft shadows. Surface and palette: off-white linen, light grey and beige, minimal. Text space: the top 65% is plain, blurred off-white background with nothing in it, clear for the headline and button zones.

### `write.allbirds.thin-exclude`

- **feature** · "Cool, silky tree fiber on every step" · [See the Tree Runner] · price  
  Tight close-up, low three-quarter side profile of the Women's Tree Runner in Jet Black (Black Sole) mid-stride on a pale warm-grey stone path, knit upper texture sharp and in focus in the lower third. Crisp, bright studio-style daylight with soft shadows. Palette of muted grey, off-white and soft black. Upper half is a smooth, blurred pale grey wall with clean empty negative space for headline and button zones; no product or detail there.
- **lifestyle** · "Weekend plans? Your feet are ready." · [Find your pair]  
  Wide shot of a woman's lower legs and feet walking on a quiet sunlit sidewalk, wearing the Women's Tree Runner in Jet Black (Black Sole), shoes clearly visible and in focus at the bottom of the frame. Low golden morning sun, warm and relaxed mood. Palette of off-white, mushroom and soft black. Top 65% is a plain blurred cream wall and soft sky gradient, clean and uncluttered for text.
- **gift** · "For the one who's always on the go" · [Gift the comfort] · price  
  Flat lay from above of a single Women's Tree Runner in Jet Black (Black Sole) in side profile on an off-white linen surface, placed in the bottom third of the frame, sharp and in focus. Soft warm lamp light at dusk, cozy and giving mood. Muted palette of oatmeal, off-white and black. Upper two thirds is smooth, empty linen with gentle gradient, no props or busy detail, leaving clean space for headline and button.

### `write.fellow.colorway`

- **problem-solution** · "Pour-over taste without the standing" · [Meet Aiden]  
  Shot: medium shot at counter height of the matte white Fellow Aiden Precision Coffee Maker sitting on a pale counter in the lower half of the frame, carafe in place, coffee mid-brew, a mug beside it. Light: soft, bright morning window light from the side. Surface and palette: pale stone counter, white walls, a touch of light wood, clean minimal bright kitchen. Text space: upper third and the middle band above the machine are a plain, blurred white wall with no objects, high contrast and clean.
- **feature** · "Cold brew in hours, not overnight" · [See how it works] · price  
  Shot: tight close-up at a three-quarter angle of the matte white Aiden Precision Coffee Maker, its digital display and carafe in sharp focus, placed low in the frame on a white kitchen counter with a glass of iced cold brew beside it. Light: crisp, cool daylight with soft shadows. Surface and palette: white and pale grey, light wood accent, minimalist bright kitchen. Text space: the upper 15-35% and the 45-63% band are a clean, blurred white tiled wall with no objects or detail.
- **lifestyle** · "Mornings run on your schedule now" · [Find your morning]  
  Shot: wide shot in a bright minimalist kitchen, the matte white Aiden Precision Coffee Maker on the counter in the bottom third, a person's hand reaching for a filled mug beside it, relaxed and unhurried. Light: warm low golden sunrise light streaming in from a side window. Surface and palette: white cabinetry, pale oak counter, soft cream tones. Text space: the upper 15-35% and the 45-63% band are a plain sunlit white wall and soft gradient, free of objects.

### `write.fellow.thin`

- **lifestyle** · "Make the evening pour feel intentional" · [See the set]  
  Wide shot in a tidy home kitchen at dusk. The Carter 2-in-1 Chill Set from the product photo sits on a clean counter in the lower third, with a hand just setting it down. Warm lamp light from the side, soft glow on the counter. Palette of matte greens, black and light wood. Upper 65% is a plain softly blurred wall with no objects or detail, leaving clean negative space for the headline and button.
- **gift** · "Two in one, and one great gift" · [Gift the set]  
  Overhead flat lay on a plain white surface. The Carter 2-in-1 Chill Set from the product photo is centered in the bottom third of the frame, with a small sprig of greenery beside it as the only accent. Soft, even daylight from a window, gentle shadows. Minimal palette of white, matte black and a touch of green. The top 65% is empty clean white space, free of objects, for the headline and button.
- **social-proof** · "Designed in SF. Chilled at your place." · [Meet the Carter]  
  Tight close-up of the Carter 2-in-1 Chill Set from the product photo, sharp and in focus, placed in the lower third of the frame on a plain white tabletop. Crisp studio light with a clean, soft-edged shadow. Minimal white backdrop with a faint cool gradient. The upper 65% of the frame is a seamless plain white and pale grey gradient with no props or detail, leaving high-contrast space for text.

### `write.fellow.five-preferred`

- **feature** · "Temp, timing, flow. All handled." · [See how it brews]  
  Tight close-up of the Aiden Precision Coffee Maker on a plain white matte counter, its digital display and brewing area sharp and in focus, a fresh pour of coffee filling the carafe. Crisp, even studio light with soft shadows. Clean minimal white and soft grey palette. The product sits in the lower third. The top 15-35% and the 45-63% bands are empty, plain white, high-contrast negative space.
- **social-proof** · "Pour-over quality from the Stagg makers" · [Meet the Aiden]  
  Straight-on hero shot of the Aiden Precision Coffee Maker alone on a seamless white surface with a single ceramic mug beside it, a thin ribbon of steam rising. Soft diffused overhead light, calm design-minded mood. Palette of white, soft grey and a touch of wood. Product placed in the lower 40% of the frame. Upper and middle bands are clean blank white space with no objects.
- **problem-solution** · "Cold brew without waiting overnight" · [Skip the wait]  
  Wide shot in a bright home kitchen: the Aiden Precision Coffee Maker on the counter in the lower half, a tall glass of iced coffee beside it, an early afternoon feel. Cool, soft window daylight from the side. Palette of white tile, pale wood and matte neutral tones. The wall above the counter is a plain, softly blurred, uncluttered surface, giving clear negative space in the top 15-35% and the 45-63% bands.
- **lifestyle** · "Your morning, brewed on schedule" · [Meet your morning]  
  Wide, slightly low-angle shot of the Aiden Precision Coffee Maker on a tidy kitchen counter at dawn, a mug waiting next to it, a warm lived-in home feel. Low golden sunrise light streaming in from the side, with a gentle glow. Palette of warm wood, cream and soft matte tones. The product sits in the bottom third. A plain softly blurred wall fills the top and middle of the frame, free of detail for text.
- **gift** · "For the pour-over perfectionist" · [Gift the Aiden] · price  
  Flat lay from above of the Aiden Precision Coffee Maker on a plain warm off-white surface, with a pair of coffee mugs and a small sprig of greenery set at the bottom edge. Warm lamp-style light at dusk, cozy and giving. Palette of cream, soft brown and muted green. The product and props sit in the lower 35% of the frame. The upper and middle zones are clean, smooth, empty negative space.

### `rewrite.revise.loopy-shorter`

- **social-proof** · "70,000+ five-star reviews" · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  A woman stands on a quiet beach in soft morning light, shot at waist height. Low in the frame, she holds her phone with a finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera. A latte in her other hand peeks in from the side at the same height. Pale sand fills the bottom edge. A clear, soft pastel sky and a gently blurred, calm sea fill the upper and middle bands, with no people, umbrellas or clutter.

### `rewrite.revise.dieux-gift`

- **gift** · "Gift the glow dry skin has been missing" · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [Take a look] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  Simple, uncluttered handoff shot on a seamless powder-blue tabletop and wall. One hand enters from the right edge in the lower part of the frame (roughly 68-92% of the height), holding the three illustrated smoked salmon tins fanned slightly so all three designs show, front tin fully visible and in sharp focus. Nothing else in the scene: no food, no props, no second set of objects. Warm late-afternoon light from the side, soft and gentle. Everything above the tins is smooth, empty powder blue, with the headline zone (15-35%) and the button zone (45-63%) fully clear and free of any detail.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  Low ground-level side-profile shot of a runner's feet mid-stride on a grey park path, wearing Sunny Marigold ankle socks with muted off-white running shoes. The socks sit in the lower third of the frame, sharp and in focus, with shins cropped just above the cuff. Soft low morning sun rims the knit with a gentle glow. Muted palette of grey path, mushroom tones and soft green. Above the feet, the path, grass and trees melt into a plain, softly blurred pale haze, leaving the top third and the middle band clean and uncluttered.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  Bright, high-key overhead detail shot. The Alpine Green case rests back-up on a cream journal, in the lower part of the frame below the button zone. One fingertip grazes the case edge beside the matching green loop. The journal sits on a sun-bleached pale oak desk with a light linen cloth. Warm, bright summer sunlight pours in from the side, with airy highlights that bring out the fine pebble texture and keep the matte finish free of gloss. A tiny sprig of fresh lemon leaves sits at the very bottom corner. The top third and the middle band stay clean, sunlit, uncluttered pale wood with no shadows or props, so text reads clearly. Case sharp and fully visible.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Two bestsellers, zero guesswork" · [Shop the gift set] · price  
  Low-angle tabletop shot at the bottom of the frame. One hand enters from the right edge and slides the star-patterned metal tin toward the camera, as if passing it across a table. The full-size blue Deliverance serum pump and the mini silver Instant Angel tube sit beside the tin, all sharp and fully visible in the lower third (roughly 68-92% of the height). Warm lamp light at dusk glints on the brushed metal. The surface is a smooth warm oatmeal tone. Behind it, a softly blurred, deep dusty-blue gradient wall fills the upper two thirds and the middle band, clean and empty.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Kids, keys, coffee. Phone stays put." · [Find your Loop]  
  Wide, in-motion candid at a front door in the late afternoon. A parent with a tote bag on one shoulder and a key ring in one hand, the other hand holding the phone with a finger through the loop of the Blonde Tortoise case, back of the case facing the camera and in sharp focus. Warm low golden sun from the side. Palette of soft sage door and warm wood. Plain sage-green door fills the top third, with a softly blurred porch and doormat across the lower-middle band. Keep the case at hand level near the lower third.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Cold feet at home? Warm up fast." · [Shop the slipper] · price  
  In-hand shot from above at a slight angle: a hand holds one Light Tan Wool Slipper by the heel, sole facing the viewer, the plush fluff lining visible in the opening, held in the lower third of the frame. Warm lamp light at dusk gives a cozy glow. Muted navy knit blanket and soft grey sofa blur behind. A smooth, blurred navy-grey gradient fills the top third and the middle band, kept clean and empty of detail.

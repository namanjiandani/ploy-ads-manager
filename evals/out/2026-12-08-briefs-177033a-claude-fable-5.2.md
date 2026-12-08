# Eval `briefs`: 2026-12-08, commit `177033a`

Model `anthropic/claude-fable-5.2`; prompt briefs@2 · brief_rewrite@2 · `a3cd5747a1`; all 29 × 3. 749s, brief calls $9.433 (445,838 tokens), judges $0.00. One write or rewrite p50 36.3 s, p90 52.1 s; cache hit 0% of input tokens; 0 attempts needed the repair call; **6 errored attempts**.

Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.

| Metric | All | Tuned | Hold-out | Bar |
|---|---|---|---|---|
| Pass (every deterministic check) | 93% (81/87) | 90% (60/66) | 100% (21/21) | |
| first_pass_clean | 93% (81/87) | 90% (60/66) | 100% (21/21) | ≥ 85% |
| Copy lint (price, hype, sample line, avoid) | 93% (81/87) | 90% (60/66) | 100% (21/21) | 100% |
| direction_adherence (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| revise_locality (n) | n/a (0) | n/a | n/a | ≥ 0.90 |
| product_grounding (n) | n/a (0) | n/a | n/a | ≥ 0.95 |
| creative_quality (n) | n/a (0) | n/a | n/a | ≥ 0.85 |

| Check | Pass |
|---|---|
| first_pass_clean | 93% (81/87) (bar ≥ 85%) |
| final_valid | 93% (81/87) (bar 100%) |
| no_price_or_discount_in_copy | 93% (81/87) |
| no_hype_words | 93% (81/87) |
| no_sample_line_copy | 93% (81/87) |
| avoid_respected | 93% (81/87) |
| angles_distinct | 93% (81/87) |
| scenes_distinct | 93% (81/87) |
| angle_locked_on_revise | 84% (33/39) |

Angle mix over 147 written briefs: offer 4%, problem-solution 24%, social-proof 21%, lifestyle 16%, gift 14%, feature 20%. Used in / sets where allowed: offer 6/9, problem-solution 36/45, social-proof 31/48, lifestyle 24/48, gift 20/48, feature 30/48.

## Cases

| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |
|---|---|---|---|---|---|---|
| `write.loopy.sale` | normal |  | 3/3 | 3/3 |  |  |
| `write.loopy.notes` | notes |  | 3/3 | 3/3 |  |  |
| `write.loopy.offer` | offer |  | 3/3 | 3/3 |  |  |
| `write.loopy.thin` | thin | yes | 3/3 | 3/3 |  |  |
| `write.loopy.direction` | direction |  | 3/3 | 3/3 |  |  |
| `write.fishwife.normal` | normal |  | 3/3 | 3/3 |  |  |
| `write.fishwife.trio-direction` | kit |  | 2/3 | 2/3 |  | #1: error TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout |
| `write.fishwife.offer` | offer | yes | 3/3 | 3/3 |  |  |
| `write.dieux.avoid-rules` | notes |  | 3/3 | 3/3 |  |  |
| `write.dieux.kit` | kit |  | 2/3 | 2/3 |  | #1: error TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout |
| `write.dieux.duo-direction` | kit |  | 2/3 | 2/3 |  | #1: error TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout |
| `write.allbirds.colorway-direction` | colorway |  | 3/3 | 3/3 |  |  |
| `write.allbirds.four` | colorway | yes | 3/3 | 3/3 |  |  |
| `write.allbirds.offer` | offer |  | 3/3 | 3/3 |  |  |
| `write.allbirds.thin-exclude` | thin |  | 3/3 | 3/3 |  |  |
| `write.fellow.colorway` | colorway |  | 3/3 | 3/3 |  |  |
| `write.fellow.thin` | thin | yes | 3/3 | 3/3 |  |  |
| `write.fellow.five-preferred` | normal |  | 0/3 | 0/3 |  | #1: error TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout<br>#2: error TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout<br>#3: error TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout |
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

- **problem-solution** · "Full hands. One finger. No drop." · [Get a better grip] · price  
  Medium in-hand shot, product in the lower third: a woman heading to her car with an iced coffee and a water bottle hugged in one arm, her other hand holding the Sand Dollar Checkered Loopy Case with one finger through its Sand Dollar Super Loop, case back facing the camera in sharp focus. Bright, clear midday daylight, cheerful and unposed. Warm neutral palette: cream top, denim, soft beige tones echoing the matte checkered case. The upper and middle frame is a plain, softly blurred pale stucco wall, clean and high-contrast from 15% to 63% of the height, with no product or busy detail in the headline and button zones.
- **social-proof** · "70,000+ five-star reviews can't let go" · [Try it risk-free] · price  
  Overhead-angled table shot, product in the bottom third: a woman's hand resting on a light wood cafe table, finger tucked snugly through the Sand Dollar Super Loop of the Sand Dollar Checkered Loopy Case, matte checkered back facing up and in crisp focus, with a coffee cup and sunglasses beside it at the very bottom edge. Soft morning window light from the side, calm and cozy with gentle shadows. Palette of warm sand, cream and pale wood. The tabletop runs up into a plain, softly blurred cream wall filling the top two thirds, leaving clean, even, high-contrast space from 15% to 63% of the height with no objects or detail.
- **feature** · "A loop that still fits slim pockets" · [Find your phone] · price  
  Tight close-up at hip height, product in the lower third: the Sand Dollar Checkered Loopy Case tucked halfway into the back pocket of a woman's slim light-wash jeans, matte checkered design and Sand Dollar Super Loop clearly visible and in focus above the pocket edge, her hand just letting go. Low golden late-afternoon sun from behind, warm and glowy with a soft rim of light. Palette of faded denim blue, sand and cream. Shot from slightly below so the upper and middle frame is open, softly blurred pale sky and a plain sunlit wall, clean and high-contrast from 15% to 63% of the height, with no product or busy detail there.

### `write.loopy.notes`

- **problem-solution** · "Hands full? Your phone stays put." · [Get a better grip]  
  Shot: close mid shot cropped from the shoulders down, sitting in the bottom third of the frame: a woman heading out with her hands full, a water bottle hugged in one arm and a backpack strap in her fist, while her other hand holds the Blonde Tortoise Loopy Case with one finger through the loop, case back and loop in sharp focus. Light: bright, sunny morning light, cheerful and unposed. Surface and palette: pale cream stucco wall and light sidewalk, warm honey neutrals echoing the tortoise pattern. Text space: the upper and middle frame is a clean, softly blurred cream wall, empty in the headline and button zones. No dark areas anywhere.
- **social-proof** · "70,000+ five-star reviews. One loop." · [Try it risk-free]  
  Shot: tight in-hand close-up in the lower third of the frame: a woman's relaxed hand resting on a cafe table, finger slipped through the loop of the Blonde Tortoise Loopy Case, the semi-transparent tortoise back facing the camera in crisp focus. A coffee cup and sunglasses sit beside it at the bottom edge. Light: soft window light from the side, calm and airy. Surface and palette: white marble tabletop, cream ceramics, light blonde and amber tones. Text space: behind the table a plain, softly blurred white wall fills the upper and middle frame, leaving the headline and button zones clean and bright. No dark background.
- **feature** · "Looks delicate. 8 ft. drop tested." · [See Blonde Tortoise] · price  
  Shot: overhead flat lay with the Blonde Tortoise Loopy Case lying face down on an open journal in the lower third of the frame, loop standing up slightly, the semi-transparent tortoise pattern and gloss finish in sharp focus. Light: crisp, even studio daylight from above, a clean highlight gliding across the glossy surface. Surface and palette: pale linen desk cloth, cream journal pages, soft blonde and caramel tones with a pen at the bottom edge. Text space: the upper and middle frame is smooth, empty pale linen with no props, keeping the headline and button zones plain and high-contrast. Bright throughout, no dark background.

### `write.loopy.offer`

- **offer** · "Get your holiday grip before Dec 24" · [Shop holiday cases] · price  
  Tight close-up, in hand: a woman's hand in a cream knit sweater sleeve holds up the Gingerbread Lane case, back facing the camera, one finger slipped through the Candy Red Text Super Loop. The matte holiday design is sharp and in focus, and the phone sits in the lower third of the frame. Warm lamp light at dusk, cozy and festive. Behind it, a softly blurred living room wall in warm cream with a faint out-of-focus glow at the bottom corners only. Keep the headline zone (15-35% from the top) and the button zone (45-63%) as plain, even, blurred cream wall with no product or busy detail.
- **problem-solution** · "Hands full of shopping bags? Loop it." · [Get a better grip]  
  Candid in-use shot on a bright winter sidewalk, framed so the action fills the bottom third: a woman's arm hugs plain paper shopping bags and a coffee cup, while her other hand holds the Gingerbread Lane case one-handed, finger through the Candy Red Text Super Loop, the phone secure and its matte holiday design facing the camera in sharp focus. Crisp, bright morning daylight, cheerful and natural. Palette of soft white, kraft paper and candy red. Behind her, a plain pale storefront wall, heavily blurred, stays clean and uncluttered across the headline zone (15-35% from the top) and the button zone (45-63%), with no product or detail there.
- **gift** · "For the friend who always drops hers" · [Gift the case]  
  Overhead flat lay with the items grouped in the lower third of the frame: the Gingerbread Lane case lying design-side up with its Candy Red Text Super Loop attached, and the matching microfiber bag beside it, both in sharp focus. A woman's hand reaches in from the bottom edge, tying a loose red ribbon around the bag as if getting it ready to give. No box or other packaging. Soft window light from the left, gentle shadows, calm morning mood. Surface is smooth cream linen with one small pine sprig at the bottom corner. Leave the linen completely plain and empty across the headline zone (15-35% from the top) and the button zone (45-63%).

### `write.loopy.thin`

- **problem-solution** · "Drop-prone? Slip a finger in the loop." · [Pick your phone]  
  Shot: close in-hand shot in the bottom third of the frame. A woman on the go hugs a water bottle and backpack strap with one arm; her other hand hangs relaxed with a finger slipped through the loop of the Midnight Leopard Loopy Case, phone held securely, case design and loop facing the camera in sharp focus. Light: bright, crisp mid-morning daylight outdoors. Surface and palette: everyday street setting, denim blues and warm neutrals so the case pattern pops. Text space: the top two-thirds is a softly blurred, plain pale wall, clean and uncluttered through the headline and button zones, with no product or detail there.
- **social-proof** · "A grip with 70,000+ five-star reviews" · [Try it risk-free]  
  Shot: tight table-level close-up, product in the lower third. A woman's hand rests on a cafe table with her finger comfortably through the loop of the Midnight Leopard Loopy Case, the case back and loop turned to the camera and in crisp focus, a coffee cup and sunglasses beside it. Light: soft, diffused window light from the side, calm and airy. Surface and palette: light wood tabletop, cream and soft tan tones, natural and unposed. Text space: behind the table a plain cream wall, softly out of focus, fills the upper two-thirds, leaving clean high-contrast space in the headline and button zones with no objects there.
- **lifestyle** · "Wear your wild side on one finger" · [Get in the Loop] · price  
  Shot: casual mirror-selfie style medium shot, cropped so the phone sits in the lower third. A woman in a simple tee and jeans holds the Midnight Leopard Loopy Case toward the mirror at waist height, one finger through the loop, showing off the case design like part of her outfit; case and loop clearly visible and in focus. Light: low golden late-afternoon sun spilling in from one side, warm and glowing. Surface and palette: a simple bedroom mirror, warm whites and sandy neutrals with denim. Text space: the plain warm-white wall reflected above her hand fills the upper two-thirds, smooth and uncluttered in the headline and button zones.

### `write.loopy.direction`

- **lifestyle** · "Slow Saturdays, steady grip" · [Get in the Loop]  
  Shot: medium, unposed shot of a woman in a cream knit sitting at a coffee-shop window table, framed in the lower third. She holds her phone in the Java Dots case (matte brown with black dots) with one finger through the Cocoa Brown Super Loop, case back facing the camera and in sharp focus, a latte in a cream ceramic cup by her other hand. Light: soft Saturday-morning window light from the left, calm and gentle. Surface and palette: pale oak table, warm browns and creams. Text space: a plain, softly blurred cream plaster wall fills the upper two-thirds of the frame, clean and uncluttered behind the headline and button zones.
- **problem-solution** · "Hands full of coffee? Phone stays put." · [Shop Java Dots] · price  
  Shot: tight close-up of a woman's hand at the bottom of the frame as she leaves a coffee shop, gripping a kraft to-go cup while the same hand holds her phone by a finger through the Cocoa Brown Super Loop. The Java Dots case (matte brown with black dots) faces the camera, crisp and in focus. Light: low golden morning sun from the side, warm glow with long soft shadows. Surface and palette: a cream-painted storefront wall thrown far out of focus, with caramel, cocoa and cream tones. Text space: the blurred cream wall stays smooth and empty across the top and middle of the frame, with no signage or detail in the headline and button zones.
- **social-proof** · "70,000+ five-star reviews. Sip easy." · [Try it risk-free]  
  Shot: overhead flat lay on a cafe table, all objects in the bottom third. The Java Dots case lies design-up, matte brown with black dots, its Cocoa Brown Super Loop clearly visible and in focus, beside a cappuccino in a cream cup on a saucer. A woman's relaxed hand rests at the frame edge with a fingertip on the cup handle. Light: warm pendant-lamp glow from above, cozy with soft round shadows. Surface and palette: smooth cream stone tabletop with cocoa, coffee-brown and cream tones. Text space: the bare cream tabletop runs clean and even across the top and middle of the frame, with no objects or crumbs in the headline and button zones.

### `write.fishwife.normal`

- **problem-solution** · "Plain rice bowl? Not on our watch." · [Stock the pantry]  
  Shot: straight-on tabletop shot at a slight downward angle, everything in the bottom third of the frame. A bowl of white rice, half still plain, half topped with flaked smoked salmon glossy with red chili crisp; a fork lifts salmon from one opened tin beside it, with the other two tins of the 3-pack closed and stacked next to it. Light: soft, bright window light from the left, fresh lunchtime mood. Surface and palette: sunny yellow tabletop, cheerful sky-blue plain wall behind. Text space: the plain blue wall fills the top two-thirds, smooth and empty across the headline and button zones; no props or product above the bowl.
- **social-proof** · "The best-seller you'll eat from the tin" · [Try the collab]  
  Shot: tight in-hand close-up low in the frame. A hand holds one opened tin of the smoked salmon, fish glistening in chili crisp, while a fork lifts a flaky bite straight from the tin; the other two tins of the 3-pack sit closed on the counter just below, illustrated lids in focus. Light: low golden sun from the side, warm and snacky late-afternoon glow. Surface and palette: pale wood counter, softly blurred coral-pink kitchen wall. Text space: the blurred coral wall stays plain and even through the upper two-thirds, clear in the headline and button zones; hand, fork and tins stay in the bottom third.
- **gift** · "For the friend who hoards chili crisp" · [Gift the 3-pack] · price  
  Shot: overhead flat lay. The three closed, illustrated tins of the 3-pack sit in a neat row in the bottom third; one hand slides them across the table toward a friend's open hands reaching in from the bottom edge. No box, wrap or extra items. Light: crisp, even studio light with short, clean shadows, bright and graphic. Surface and palette: solid mint-green tabletop, the tins' colorful lids popping against it. Text space: the upper two-thirds is uninterrupted mint surface, flat and empty through the headline and button zones; all hands and tins stay below.

### `write.fishwife.trio-direction`

Errored: TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout

### `write.fishwife.offer`

- **gift** · "For your chili crisp-obsessed friend" · [Gift the 3-pack] · price  
  Shot: in-hand, medium close. One pair of hands passes a neat stack of exactly three closed Smoked Salmon with Fly By Jing Chili Crisp tins into a friend's open hands, in the lower third of the frame, with the illustrated tin art facing the camera in sharp focus. No wrapping, ribbon or box. Light: warm lamp light at dusk, cozy and glowing, with soft shadows. Surface and palette: a casual kitchen corner with a plain warm coral wall and a blurred hint of a wooden table edge at the very bottom. Text space: the upper two-thirds is clean, evenly lit coral wall, empty from the top down past the middle. No holiday props.
- **social-proof** · "Our best-selling collab, times three" · [Grab the trio]  
  Shot: overhead flat lay. Exactly three Smoked Salmon with Fly By Jing Chili Crisp tins sit in a tidy row across the bottom third of the frame. Two are closed to show the illustrated art. One is open, with smoked salmon glistening in red chili crisp. Beside it sits a small snack board with crackers already half eaten, crumbs and a used fork, as if everyone went straight for it. Light: crisp, bright studio light with clean, short shadows and a cheerful mood. Surface and palette: a solid butter-yellow tabletop with pops of red and pink from the tins. Text space: the top two-thirds is plain, uninterrupted yellow surface with no props or detail.
- **feature** · "Smoky salmon, swimming in chili crisp" · [Taste the collab]  
  Shot: tight, low-angle close-up in the bottom third of the frame. One open tin of Smoked Salmon with Fly By Jing Chili Crisp sits in sharp focus as a fork lifts a flake of smoked salmon that drips red chili crisp oil back into the tin. The two other closed tins of the 3-pack are stacked just beside it with the illustrated art visible. Light: soft daytime window light from the side, making the oil and chili flakes glisten. Surface and palette: a pale pink linen-covered table with a softly blurred, plain cream wall behind. Text space: the upper two-thirds is smooth, out-of-focus cream wall with no objects, clean and high-contrast.

### `write.dieux.avoid-rules`

- **problem-solution** · "Dry skin wants rich. Not greasy." · [Try Instant Angel]  
  Tight close-up framed low: a person with dry, mature skin sits in the bottom third of the frame, eyes closed, smoothing the cream across one cheek with their fingertips. Their other hand holds the white Instant Angel tube upright beside the jaw, label facing camera and in sharp focus. The moisturized cheek looks dewy, not greasy. Real, unretouched skin: visible pores, fine lines, slight dryness on the untreated side. Soft morning window light from the left, calm mood. Plain pale blue wall behind. The upper two-thirds of the frame is empty, even pale blue wall, clean through the headline and button zones, with no product or detail there.
- **social-proof** · "2,487 reviews. Rated 4.6. Still dewy." · [Read the reviews] · price  
  Medium portrait, in hand: a customer, shoulders-up, placed in the lower third of the frame, smiling at camera and holding the white Instant Angel tube upright next to their cheek, label in sharp focus. Skin has a dewy glow with real, unretouched texture: pores, fine lines, a little redness. Crisp, even studio light, bright and confident. Solid light blue seamless backdrop matching the brand's product shots. Everything above the head is plain light blue: clean, high-contrast empty backdrop across the headline zone and the button zone, with no product, hands or detail there.
- **feature** · "2.5% peptides. Visibly firmer skin." · [See the formula]  
  Top-down flat lay: the white Instant Angel squeeze tube lies in the bottom quarter of the frame on a solid blue surface, label in sharp focus. Beside it sits a thick white swipe of the moisturizer, with one bare fingertip pressing into it to show the rich texture. The hand shows real, unretouched skin texture, fine lines and knuckle creases. Low warm sun rakes in from one side, casting soft shadows and catching the ridges of the cream. Palette: white tube, white cream, saturated blue. The upper two-thirds is uninterrupted solid blue with no product, shadow or detail, leaving clean space for the headline zone and button zone.

### `write.dieux.kit`

Errored: TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout

### `write.dieux.duo-direction`

Errored: TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout

### `write.allbirds.colorway-direction`

- **problem-solution** · "Rain on the commute. Dry, cozy feet." · [Stay dry in wool] · price  
  Low-angle worn shot: a woman's feet in the Medium Grey wool high-tops with light grey soles, in the bottom third of the frame, stepping off a curb beside a shallow puddle on a wet city sidewalk. Raindrops bead on the wool upper, both shoes in sharp focus. Light: soft, diffuse overcast daylight during steady rain, cool and calm. Surface and palette: wet concrete pavement, muted greys and off-white, a hint of navy trouser hem. Text space: the upper two-thirds dissolves into a smooth, blurred pale-grey city haze with no detail, leaving clean high-contrast space in the headline zone and the button zone.
- **feature** · "Better traction for the rainy walk in" · [See the treads] · price  
  Tight close-up at ground level: one Medium Grey wool high-top with light grey sole mid-step on a rain-wet city crosswalk, heel lifted so the rubber treads on the sole are clearly visible and in sharp focus, the other foot planted just behind. The shoes sit in the bottom third of the frame. Light: cool blue-hour dusk with a warm streetlamp glow reflecting off the wet asphalt low in the frame only. Surface and palette: dark wet asphalt, one off-white crosswalk stripe, deep navy and grey tones. Text space: above the shoes the background falls into a smooth, dark navy-grey blur with no lights or detail, clean and high-contrast through the headline zone and the button zone.
- **lifestyle** · "Grey skies, bouncy step, cozy wool" · [Shop the Mizzle] · price  
  Wide side-on shot of a woman walking to work along a quiet city street in light rain, framed from the hip down and kept in the lower third: mid-stride with a light, springy step in the Medium Grey wool high-tops with light grey soles, shoes in sharp focus, mushroom trench coat hem and the tip of a folded navy umbrella at her side. Light: pale early-morning light breaking softly through thinning rain clouds, a gentle bright glow. Surface and palette: damp light-grey pavement, off-white, mushroom and navy. Text space: behind and above her, a plain smooth off-white building wall fills the upper two-thirds, empty and even through the headline zone and the button zone.

### `write.allbirds.four`

- **problem-solution** · "Plush cushion, none of the bulk" · [Feel the cushion]  
  Shot: worn close-up at floor level, in the bottom third of the frame. A foot in the Sunny Marigold Anytime Ankle Sock slides easily into a plain off-white sneaker, with the cushioned heel and ankle-height cuff in sharp focus. Light: soft morning window light from the left, with gentle shadows. Surface and palette: pale wood floor, off-white wall, muted grey tones, so the marigold yellow is the only strong colour. Text space: the plain off-white wall fills the top two-thirds of the frame, smooth and empty through the headline and button zones. No product or detail above the lower third.
- **feature** · "Only 0.6oz a sock. Still plush." · [See the details]  
  Shot: in-hand close-up in the lower third of the frame. A single Sunny Marigold Anytime Ankle Sock rests lightly across two open fingertips, looking almost weightless, with the cushioned heel and toe and the arch band clearly in focus. Light: crisp, even studio light with a clean, soft-edged shadow. Surface and palette: seamless light grey studio backdrop, the hand entering from the bottom edge, the marigold yellow vivid against the muted grey. Text space: an uninterrupted plain grey backdrop across the upper two-thirds, clean and high-contrast in the headline and button zones. Hand and sock stay below them.
- **lifestyle** · "A little sunshine for every step" · [Step into Marigold]  
  Shot: low-angle shot of someone mid-stride on a weekend walk, cropped from the shin down, in the bottom third of the frame. The Sunny Marigold Anytime Ankle Sock shows in sharp focus between a rolled navy trouser hem and a simple grey sneaker. Light: low golden sun from behind, with a warm glow and long, soft shadows on the path. Surface and palette: pale stone footpath, muted greys and navy, the marigold sock the bright spot. Text space: softly blurred pale sky and a washed-out plain wall fill the upper two-thirds, smooth and uncluttered in the headline and button zones. Legs and path detail stay in the lower third.
- **gift** · "The small gift they'll wear all day" · [Gift a pair] · price  
  Shot: overhead flat lay with the pair of Sunny Marigold Anytime Ankle Socks laid neatly side by side in the bottom third of the frame. A loose loop of natural twine and a small blank kraft tag sit beside them, as if about to be tied up. The socks are in crisp focus, with the cushioned heel and toe visible. Light: warm lamp light at dusk from one corner, cosy, with soft amber falloff. Surface and palette: off-white linen tabletop, with mushroom and cream tones around the marigold yellow. Text space: smooth, empty off-white linen fills the upper two-thirds, clean and evenly lit through the headline and button zones. No props or folds there.

### `write.allbirds.offer`

- **gift** · "Wrap up the gift they'll live in" · [Gift the pair] · price  
  Overhead flat lay: the pair of Light Tan wool slippers sits side by side in the bottom third of the frame on smooth off-white linen, with a loose length of undyed twine ribbon and one small evergreen sprig beside them, as if about to be wrapped. Warm lamp light at dusk from the lower left casts soft, cozy shadows. Palette of off-white, mushroom and light tan with one touch of muted green. The upper two thirds of the frame is plain, unwrinkled linen with no props, giving clean, even negative space from 15-35% and 45-63% of the height. Slippers are sharp and in focus.
- **offer** · "Slipper season just got sweeter" · [Shop the slippers] · price  
  Clean studio side-profile shot: a single Light Tan wool slipper sits on a low off-white plinth in the bottom third of the frame, toe pointing right, at eye level. Crisp, even studio light from the upper left gives a soft, short shadow and a bright, fresh mood. A seamless mushroom-grey backdrop fades to a slightly lighter tone toward the top. One pale wooden star ornament rests on the plinth by the heel as a quiet seasonal cue. Everything above the plinth is a plain, smooth gradient with no detail, leaving clean high-contrast space from 15-35% and 45-63% of the height. The slipper is in crisp focus.
- **feature** · "Fluff-lined, so every step feels plush" · [Feel the fluff] · price  
  Tight in-hand close-up: one hand holds a single Light Tan wool slipper in the bottom third of the frame, tilted toward the camera so the opening shows the plush fluff lining inside, with the thumb gently pressing into the fluff. Soft morning window light from the right, calm and airy, picks out the texture of the lining and the wool upper. The background is a softly blurred off-white wall with a hint of a grey knit sleeve at the wrist; palette of off-white, grey and light tan. The upper two thirds stays a plain, out-of-focus wall, clean and high-contrast from 15-35% and 45-63% of the height. Slipper in sharp focus.

### `write.allbirds.thin-exclude`

- **feature** · "Silky tree fiber, cool on your skin" · [Feel the tree fiber] · price  
  Tight close-up of a single Women's Tree Runner in Jet Black with black sole, side profile, sitting in the bottom third of the frame with its knit upper in sharp focus. A woman's hand rests two fingertips lightly on the upper, as if feeling how smooth it is. Crisp, cool studio light rakes in from the left, picking out the knit texture against the black. Plain soft grey seamless surface and backdrop, muted and clean. The upper two-thirds is an empty, even pale grey gradient, with no product or detail at 15-35% and 45-63% of the height, leaving high-contrast room for text.
- **lifestyle** · "Warm days, light feet, long walks" · [Find your pair] · price  
  Worn shot from a low angle: a woman mid-stride on a clean, pale sidewalk, framed from mid-calf down and kept within the bottom third, wearing the Women's Tree Runner in Jet Black with black sole, bare ankles and cropped off-white trousers. Both shoes are sharp, one heel lifting lightly off the ground. Low golden late-afternoon sun from the side throws a long soft shadow. Muted palette of off-white, mushroom and warm grey. Behind her, a plain sunlit off-white wall, softly blurred, fills the top two-thirds, keeping 15-35% and 45-63% of the height clear and uncluttered for text.
- **social-proof** · "Eucalyptus, where synthetics used to be" · [See the materials] · price  
  Overhead flat lay: a single Women's Tree Runner in Jet Black with black sole lying in side profile in the bottom third of the frame, in sharp focus, with two fresh eucalyptus sprigs laid beside the toe so the shoe and its source material sit together. Soft morning window light from the upper left, with faint, gentle leaf shadows near the shoe only. Surface is smooth mushroom-toned paper, palette of mushroom, off-white and muted green. The top two-thirds is bare, evenly lit paper with no props or shadows at 15-35% and 45-63% of the height, giving clean high-contrast space for text.

### `write.fellow.colorway`

- **problem-solution** · "Pour-over quality, minus the hovering" · [Meet Aiden]  
  Medium straight-on shot: the matte white Aiden Precision Coffee Maker sits on a white counter in the lower third of the frame, brewing by itself into a large mug beneath it, in sharp focus. At the bottom edge, a person's forearms rest beside an open book, hands nowhere near the brewer. Soft, diffused window light from the left, calm and even. Bright minimalist kitchen: white counter, one pale wood accent, plain matte white wall. The wall fills the upper two-thirds, clean and empty down to just above the brewer, leaving space for headline and button; no shelves, objects or detail there.
- **feature** · "Cold brew in hours, not overnight" · [See how it brews] · price  
  Tight close-up: the matte white Aiden Precision Coffee Maker fills the bottom third of the frame in sharp focus, a tall clear glass of freshly made cold brew beside it with condensation on the glass. Crisp midday sun through a window casts short, hard-edged shadows across the counter, clearly the middle of the day. Bright minimalist kitchen: white stone counter, a single pale wood board, plain white wall. The upper two-thirds are sunlit white wall, softly blurred and empty, giving clean high-contrast space for headline and button; nothing overlaps those zones.
- **lifestyle** · "Solo Tuesdays. Full-carafe Sundays." · [Brew along with us]  
  Wide shot in a bright minimalist kitchen: the matte white Aiden Precision Coffee Maker and its full carafe sit on a pale wood island in the lower third, in focus. Around it, several hands reach in with mugs as one person pours from the carafe, a slow shared weekend morning. Warm, low golden morning sun rakes in from a side window, casting long soft shadows. Palette: white cabinetry, pale wood, matte white, coffee brown. Behind and above, a plain white wall glows softly out of focus, kept empty across the upper two-thirds for headline and button; all people and detail stay below.

### `write.fellow.thin`

- **lifestyle** · "Make your daily sip a moment of chill" · [Find your chill] · price  
  Wide shot in a real home kitchen. The Carter 2-in-1 Chill Set, exactly as in the product photo with no extra pieces, sits on a light wooden counter in the lower third of the frame. A relaxed hand reaches in from the side to pick it up, mid-pause in an unhurried afternoon. Low golden sun comes through a window off-frame and throws long, soft shadows across the counter. Palette of warm white, pale wood and one muted matte accent. Above the counter, a plain sunlit off-white wall fills the upper two-thirds, softly blurred and empty, leaving clean space for the headline and button zones. Product in sharp focus.
- **social-proof** · "Designed in San Francisco, sipped daily" · [See the design] · price  
  Straight-on studio product shot. The Carter 2-in-1 Chill Set, exactly as in the product photo with nothing added, stands alone and centred in the bottom third on a plain white surface, arranged tidily like a design object on display. Crisp, even studio light from the upper left gives a short, clean shadow and precise edges that show off its lines. Minimal palette of pure white with a faint cool grey gradient. A seamless white background runs uninterrupted through the upper two-thirds, with no props or detail in the headline and button zones. Product tack-sharp.
- **gift** · "For the friend who sips by design" · [Gift the set] · price  
  Overhead flat lay on a pale linen-covered table. The Carter 2-in-1 Chill Set, shown exactly as in the product photo with no box or extra units, sits in the lower third. Two hands slide it gently across the table, as if passing it to a friend, and a single loose matte green ribbon curls beside it. Soft, diffused morning window light from the left casts gentle shadows. Palette of warm white linen, natural wood at the table's edge and muted matte green. The upper two-thirds is plain, smooth linen in soft focus with no objects, leaving clean high-contrast space for the headline and button zones. Product in crisp focus.

### `write.fellow.five-preferred`

Errored: TextCallError: anthropic/claude-fable-5.2 failed: The operation was aborted due to timeout

### `rewrite.revise.loopy-shorter`

- **social-proof** · "Five stars. 70,000+ times." · [Meet Sand Dollar] · price  
  Casual 9:16 café snapshot in warm window light. Across the table, a woman holds the Sand Dollar Checkered case at frame center with a finger in the matching loop, turning the screen toward herself and the patterned back toward the camera. A coffee cup and sunglasses peek in at the bottom corner. Keep the pale café wall in the top third and the softly blurred maple tabletop in the lower-middle band quiet.

### `rewrite.revise.loopy-beach`

- **lifestyle** · "Latte in hand. Java Dots in the other." · [Get in the Loop]  
  A woman pauses on a quiet beach walk in soft morning light. In the lower third of the frame, she holds her phone with a finger through the Cocoa Brown Super Loop. The matte brown back and black dots face the camera, crisp and in focus. A latte in a plain to-go cup in her other hand peeks in from the side at the same height. Pale, clear sky fills the top third; calm sea and pale sand fall softly out of focus across the middle band, in sandy creams and soft blues.

### `rewrite.revise.dieux-gift`

- **gift** · "The gift dry skin actually wants." · [Gift Instant Angel]  
  Vertical beauty portrait in soft window light. A person holds the white Instant Angel tube upright at mid-frame beside their cheek, front facing the camera. A fingertip smooths a dab of cream onto the cheek; pores and fine lines stay visible. Crop close, with the face entering from one side. Leave pale blue wall in the top third and a softly blurred blue shirt across the lower-middle band.

### `rewrite.revise.allbirds-cta`

- **feature** · "Superfine Merino, in a high-top" · [Take a closer look] · price  
  A single medium-grey Mizzle rests on a mushroom-coloured studio plinth, its full side profile centered at eye level. Soft light from one side picks out the fine wool texture from toe to collar and separates the upper from the light-grey sole. The off-white backdrop is clear across the top third; the matte front of the plinth fills the lower-middle band.

### `rewrite.revise.fellow-green`

- **problem-solution** · "Cold brew without the overnight wait" · [Meet Aiden]  
  In a sunlit home kitchen, the matte green Aiden sits front and center on a pale stone counter, its carafe filled with dark coffee. A single short glass of cold brew and ice catches the afternoon light beside it. Frame the pair at mid-height, with a plain warm-white wall across the top third and an uninterrupted stretch of softly focused stone in the lower-middle band.

### `rewrite.regenerate.fishwife-simpler`

- **gift** · "For the host who loves a little heat" · [Gift the three-pack] · price  
  Simple overhead shot of a bare powder-blue table. In the lower third of the frame, the three illustrated salmon packs sit in a neat, slightly overlapping row, the front pack fully visible and in sharp focus. A single hand enters from the bottom edge, gently sliding the packs forward as if offering them to a host. Nothing else on the table: no food, no props, no second person. Warm late-afternoon light falls from one side, casting one soft shadow beside the packs. The top third and the middle band down to just above the packs stay empty, even blue tabletop.

### `rewrite.regenerate.allbirds-run`

- **lifestyle** · "A little sunshine for the weekend" · [Pick Sunny Marigold]  
  Low, path-level side shot of a runner mid-stride on a park path, cropped to shins and feet in the bottom third of the frame, legs angling in from the right edge. The Sunny Marigold ankle socks are in sharp focus above plain grey sneakers, the trailing foot just lifting off the pale gravel. Low golden early-morning sun rakes across the path, casting long soft shadows. Muted greens, off-white and grey. Above the feet, the lawn and trees melt into a soft blurred haze in the middle band, and a pale, clear morning sky fills the top third, both free of detail.

### `rewrite.regenerate.loopy-summer`

- **feature** · "Feel that pebbled silicone" · [Shop Alpine Green]  
  An overhead close-up of the Alpine Green case lying back-up on a cream journal in the lower third of the frame, on a sun-washed white patio table. A woman's fingertip grazes the pebbled surface beside the matching Alpine Green Super Loop. Bright midday summer sun, crisp and airy, rakes across the case so the fine pebble texture pops while the finish stays matte. A soft leafy shadow and a pair of sunglasses sit at the bottom corners. Palette of fresh green, white and cream. Keep the whole case sharp, and leave the top third and the middle band as plain, bright, sunlit white tabletop.

### `rewrite.fresh.dieux-kit-gift`

- **gift** · "Skip the candle. Gift the routine." · [Send the tin] · price  
  Low-angle shot of a bedroom vanity ledge in the bottom third of the frame, just after the gift is opened. The star-patterned metal tin sits open with its lid propped against the side and the mini Instant Angel tube nestled inside. A hand with natural, unretouched skin lifts the full-size blue Deliverance pump out of the tin, both products in sharp focus. Warm lamp light at dusk comes from the left, glowing on the brushed metal and casting soft shadows. A plain, pale blue wall fills everything above the ledge, smooth and evenly lit from the top of the frame through the middle band, with no objects or detail there.

### `rewrite.fresh.loopy-problem`

- **problem-solution** · "Kid, coffee, keys. Phone stays put." · [Free up a hand]  
  Candid 9:16 school-run shot on a driveway, cropped at a mom's hip height from just behind her. In the lower third of the frame, sharp and close, her hand holds the Blonde Tortoise case with its back to camera, one finger through the loop, car keys hooked on the same hand. Her other hand carries a takeaway coffee cup at the frame edge. Ahead of her, small and softly blurred, a child with a backpack walks toward the car. Bright, cool early-morning daylight in open shade, with a soft gleam on the glossy tortoise pattern. Plain pale garage wall fills the top third; the middle band is smooth, out-of-focus light driveway with no detail.

### `rewrite.fresh.allbirds-slipper`

- **problem-solution** · "Quick errand? Keep your slippers on." · [Step out cozy] · price  
  Worn shot at ground level outside an open front door. A person, cropped at the ankles and cuffed grey trousers, steps off the threshold onto a pale stone step wearing the pair of Light Tan Wool Slippers. The leading slipper is in sharp side profile, and both feet stay within the bottom third of the frame. Low golden morning sun rakes in from one side and throws long, soft shadows across the step. Palette of off-white, mushroom and warm grey. Above the feet, a plain, softly blurred off-white exterior wall fills the upper two-thirds of the frame, with no detail, so the top and middle bands stay clean and high-contrast.

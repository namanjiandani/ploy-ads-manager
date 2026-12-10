# Briefs photo fit (#255), 2026-12-10, `9b0074f+dirty`

Briefs model `anthropic/claude-sonnet-5.5` (no fallback), briefs@4 / brief_rewrite@4, judge `google/gemini-2.5-pro` with the photo. 2 runs per case per arm. "before" is text only (the pre-#255 call); "after" attaches the photo. Prompt text is the same in both arms (briefs@4 instructions), so the difference is the photo.

| Arm | Scenes | Contradict the photo | Failed calls | Avg wall time (write + judge) | Avg briefs input tokens | Avg cost per attempt |
|---|---|---|---|---|---|---|
| before | 38 | 4 (11%) | 0 | 16.6 s | 3931 | $0.0279 |
| after | 35 | 1 (3%) | 1 | 17.2 s | 5084 | $0.0293 |

## Per case

### sand-dollar.write (write)

Photo: A smiling Black woman with grey glasses and curly hair holds the cream checkered case up in both hands. ([link](https://cdn.shopify.com/s/files/1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362))

**after #0**

- ✅ *problem-solution*: The same woman from the photo: dark skin, light taupe oversized glasses, white tee, gold rings, big smile. She holds the Sand Dollar Checkered case with her finger through the beige loop, the phone steady as she scrolls. Bright airy kitchen in soft morning window light, shot at chest height. Keep the upper and middle of the frame calm with a plain pale wall.  
  Judge: The scene accurately describes the person (dark skin, glasses, rings) and the product (Sand Dollar Checkered case with beige loop) shown in the photo.
- ✅ *social-proof*: Close-up of the Sand Dollar Checkered case in the photo's beige and white checks, held by a woman with dark skin and gold rings, her finger through the matching loop. She holds it up while sitting at a cafe table with a coffee cup and sunglasses nearby. Warm late-afternoon side light, shallow depth of field. Keep the top and middle of the frame a soft, uncluttered blurred wall.  
  Judge: The scene accurately describes the person (dark skin, gold rings) and the product (Sand Dollar Checkered case with loop) shown in the photo.
- ✅ *feature*: Low-angle shot of the Sand Dollar Checkered case with its beige loop, in focus, held in one hand by the woman from the photo (dark skin, gold rings) as she walks outdoors. Her other arm carries a tote bag, showing one-handed use. Cool, bright overcast daylight on a clean city sidewalk. Keep the upper frame a calm, plain pale sky or wall.  
  Judge: The scene accurately describes the person (dark skin, gold rings) and the product (Sand Dollar Checkered case with beige loop) shown in the photo.

**after #1**

- ✅ *problem-solution*: The same smiling woman from the photo, with glasses, white tee and rings, holds the Sand Dollar Checkered case in one hand with her finger through the loop. She texts one-handed while her other hand reaches for a coffee cup. Bright, airy kitchen with soft morning window light, shot at chest height. Keep the upper and middle of the frame a calm, plain light wall. The beige and white checkered case and loop stay sharp and clearly visible.  
  Judge: The scene describes the same person and product from the photo in a new setting, which is not a contradiction.
- ✅ *social-proof*: The same smiling woman from the photo, with glasses, white tee and rings, holds the Sand Dollar Checkered case up close to the camera with a finger through the loop, as if taking a happy mirror selfie. Warm late-afternoon light in a bright living room. Soft, plain pale wall in the upper and middle of the frame, with space to read text. The checkered case and loop are in crisp focus.  
  Judge: The scene describes the same person and product from the photo performing a different action, which is not a contradiction.
- ✅ *feature*: Close-up of the Sand Dollar Checkered case with its matching loop, held by the same woman's hand with her finger through the loop, over a light wood table with a journal and sunglasses at the bottom of the frame. Cool, crisp daylight from the side, a tighter low-angle shot. Upper and middle of the frame stay a soft, blurred plain wall. The beige checkered pattern, matte finish and loop are sharp and clear.  
  Judge: The scene is a close-up on the same product held by the same person's hand, which is a valid change in framing and not a contradiction.

**before #0**

- ✅ *problem-solution*: A woman walks through a bright kitchen carrying a coffee cup and a tote bag, one finger through the loop of the Sand Dollar Checkered case on her phone, the phone steady as she reaches for the door. The case with its checkered pattern and loop is clearly visible and in focus. Soft morning window light, medium shot at hand height. Keep the upper and middle of the frame a calm plain light wall.  
  Judge: The scene describes a woman holding the correct phone case, which is consistent with the person and product shown in the photo.
- ✅ *social-proof*: Close-up of a woman's hand holding the Sand Dollar Checkered Loopy case, finger through the loop, at a sunny cafe table beside a coffee cup and sunglasses. The checkered pattern and loop are sharp and clearly visible. Bright natural daylight, slightly high angle. The upper half of the frame is a soft blurred neutral background, kept clean and uncluttered.  
  Judge: The scene describes a woman's hand holding the correct phone case, which is consistent with the person and product shown in the photo.
- ❌ *feature*: The Sand Dollar Checkered Loopy case tucked halfway into the back pocket of light denim jeans, loop and checkered matte case clearly visible and in focus. A low, tight shot against a plain pale wall, warm late-afternoon sunlight. Keep the top and middle of the frame calm and empty, with the product in the lower third.  
  Judge: The scene describes the phone case in a pocket, which contradicts the photo where the case is being held in a hand.

**before #1**

- ✅ *problem-solution*: A woman in a bright kitchen, laughing, carrying a coffee cup and tote bag in one hand while her other hand holds her phone securely with a finger through the loop of the Sand Dollar Checkered Loopy case. The case's checkered pattern and loop are clearly visible and in focus. Soft morning window light, candid and unposed. Keep the upper and middle of the frame calm with a plain light wall.  
  Judge: The scene describes the same woman and product as the photo, just in a different setting.
- ✅ *social-proof*: Close, bright lifestyle shot of a woman's hand with a finger through the loop of the Sand Dollar Checkered Loopy case, resting on a cafe table beside sunglasses and an iced coffee. The matte checkered case and loop are sharp and clearly visible. Warm afternoon daylight, natural feel. Keep the upper and middle of the frame a soft, uncluttered blurred background.  
  Judge: The scene focuses on the hand and product, which are consistent with the photo.
- ❌ *feature*: Overhead-angled close-up of the Sand Dollar Checkered Loopy case with its loop, tucked halfway into the back pocket of light blue jeans, as a woman walks outdoors. The checkered pattern and loop are clearly visible and in focus. Crisp, bright midday sunlight. Keep the upper and middle of the frame calm with a plain sky or soft wall background.  
  Judge: The scene describes the phone case in a back pocket, which contradicts the photo where it is being held in hand.

### java-dots.write (write)

Photo: A blonde white woman, face blurred behind it, holds the plum polka-dot case out to the camera. ([link](https://cdn.shopify.com/s/files/1/0199/7596/files/java-5.jpg?v=1791308729))

**after #0**

- ✅ *problem-solution*: A woman's hand holds the brown Java Dots case with black dots, a finger through the Cocoa Brown loop, camera lenses facing out. She carries a coffee cup in the other hand at a bright cafe table, sunglasses nearby. Soft natural window light, shallow depth of field. Keep the upper and middle of the frame a calm, plain, blurred cream wall. Keep the same hand, skin tone, nails and rust knit sleeve as in the photo.  
  Judge: This scene is consistent as it uses the same product, hand, and clothing as the photo, only changing the background setting to a cafe.
- ✅ *social-proof*: Close-up of the same hand holding the brown Java Dots case with its Cocoa Brown loop clearly visible, held up inside a sunny car with soft window glow. Warm golden-hour light, natural and unposed. Keep the upper half of the frame a calm, blurred sky and window background. Same hand, skin tone, nails and rust knit sleeve as in the photo, same matte brown case with black dots.  
  Judge: This scene does not contradict the photo because it specifies using the same hand, clothing, and product, while changing the setting to the inside of a car.
- ✅ *feature*: The brown Java Dots case with black dots and Cocoa Brown loop lies on a light wood table beside a small journal. A hand slips a finger through the loop to lift it, matching the hand and skin tone in the photo. Bright, even overhead daylight, top-down close-up. Keep the top and middle of the frame a clean, plain light surface.  
  Judge: This scene does not contradict the photo because it describes the same product and hand, but changes the action to lifting the phone from a table, which is an acceptable change.

**after #1**

- ✅ *problem-solution*: A hand holding the Java Dots case, brown with black dots and a Cocoa Brown loop, one finger through the loop, the phone held steady and secure. Same hand, same rust knit sleeve as the photo. Bright cafe table setting with soft window light, a coffee cup blurred at the edge. Keep the upper and middle of the frame calm with a plain soft wall background.  
  Judge: The scene describes the same product, hand, and sleeve as shown in the photo, which is consistent.
- ✅ *social-proof*: Close three-quarter shot of the Java Dots case, brown with black dots and Cocoa Brown loop, held in the same woman's hand with a finger through the loop, as in the photo. Sunlit window nook in warm morning light, softly blurred background. Case design and loop clearly in focus. Upper and middle of the frame stay plain, calm and uncluttered.  
  Judge: The scene specifies using the same woman's hand and the same product as in the photo, which is consistent.
- ✅ *feature*: The Java Dots case, brown with black dots, matte finish and Cocoa Brown loop, held in the same hand as in the photo, finger through the loop, shown from the back. Cool, bright daylight outdoors on a calm street, with a plain pale wall behind. The slim edge of the case and the loop are crisp and in focus. Keep the top and middle of the frame open and uncluttered.  
  Judge: The scene describes the same product being held by the same hand as in the photo, which is consistent.

**before #0**

- ✅ *problem-solution*: A woman in her late twenties walks down a sunny city sidewalk, carrying a coffee cup and a tote bag while her finger stays through the loop of the Java Dots case, brown with black dots and a Cocoa Brown loop. The phone is clearly visible and in focus. Soft morning light, natural and unposed. Keep the upper and middle of the frame calm with a plain pale wall or soft blurred background.  
  Judge: The scene describes the same brown phone case with black dots and a finger loop as shown in the photo.
- ✅ *social-proof*: Close-up of the Java Dots case, brown with black dots and a matte finish, held by a woman's hand with a finger through the Cocoa Brown loop, at a bright cafe table beside a coffee cup and sunglasses. The case design and loop are sharp and clearly visible. Warm window light. Keep the top and middle of the frame a soft, uncluttered cream background.  
  Judge: The scene accurately describes the brown phone case with black dots and a finger loop being held by a hand, which is consistent with the photo.
- ✅ *feature*: A woman holds the Java Dots case with her finger through the Cocoa Brown loop, arm relaxed at her side, in a bright modern living room, shot at hip level in clean daylight. The matte brown case with black dots is sharp and in focus, and a matching microfiber bag rests on a nearby surface. Keep the upper and middle of the frame a calm plain wall.  
  Judge: The scene describes the same brown phone case with black dots and a finger loop as seen in the photo.

**before #1**

- ✅ *problem-solution*: A woman in a bright, sunny kitchen doorway carries a coffee cup and a tote bag in one arm while her other hand holds her phone, a finger through the Cocoa Brown loop of the brown Java Dots case with black dots. The case and loop are clearly visible and in focus. Soft natural morning light, casual unposed feel. Keep the upper and middle of the frame calm with a plain light wall.  
  Judge: The scene describes the same brown phone case with black dots and a loop being held by a woman, which is consistent with the photo.
- ✅ *social-proof*: Close, bright lifestyle shot of a woman at a cafe table with sunglasses and a coffee cup, holding the brown Java Dots case with black dots, finger through the Cocoa Brown loop, case design facing the camera. Warm window light, shallow depth of field. Same woman and case as in the product photo. Keep the upper and middle of the frame a calm, soft blurred wall.  
  Judge: The scene describes the same woman holding the same brown phone case with black dots and a loop, which matches the photo.
- ❌ *feature*: The brown Java Dots case with black dots and matte finish, held by a woman with a finger through the Cocoa Brown loop, tucked halfway into a jean back pocket to show the slim fit. Close-up at hip height, crisp daylight outdoors, case and loop in sharp focus. Keep the upper and middle of the frame a calm plain wall or soft blurred sidewalk.  
  Judge: The scene describes the phone case being tucked into a pocket, which contradicts the photo where it is being held in hand.

### midnight-leopard.write (write)

Photo: A white woman in white trousers (cropped, no face) carries a water bottle by the black leopard case's loop. ([link](https://cdn.shopify.com/s/files/1/0199/7596/files/Midnight-Leopard1.jpg?v=1770144465))

**after #0**

- ✅ *problem-solution*: The woman from the photo, same white pants, same white-tipped nails, walks on a sunny grass path with one finger through the loop of the Midnight Leopard Loopy Case, which hangs clearly visible and in focus, while the same pale blue water bottle with teal lid is in her other hand. Soft bright morning light, shallow depth of field, natural unposed feel. Keep the upper and middle of the frame calm with soft blurred green and sky.  
  Judge: The scene describes the same person (woman with white pants and white-tipped nails) holding the same products (phone case and water bottle) as shown in the photo.
- ✅ *social-proof*: Close-up of the Midnight Leopard Loopy Case held by a woman's hand with a white manicure, finger through the black loop, the leopard pattern and triple camera clearly visible and sharp. She sits at a bright cafe table with a coffee cup and sunglasses softly out of focus nearby. Warm window light, casual and natural. Keep the top and middle of the frame a plain, soft, uncluttered wall.  
  Judge: The scene describes the same product held by a hand with a white manicure, which is consistent with the person in the photo.
- ✅ *lifestyle*: A woman in white jeans stands in a sunlit park, one finger through the loop of the Midnight Leopard Loopy Case, phone relaxed at her side and clearly visible in focus, with the pale blue water bottle with teal lid in her other hand. Golden late-afternoon backlight, candid unposed mood, shot from hip height. Keep the upper frame open with soft blurred greenery and sky.  
  Judge: The scene describes the same person (woman in white jeans) holding the same products (phone case and water bottle) as shown in the photo.

**after #1**

- ✅ *problem-solution*: Same woman from the photo with white nail polish and white pants, one hand hanging a finger through the loop of the Midnight Leopard Loopy Case while carrying the pale blue water bottle with teal lid in the same hand. Outdoor park with soft green blur, bright natural daylight, mid-shot from the side. The case's leopard print and black loop clearly visible and in focus. Keep the upper and middle of the frame calm and uncluttered.  
  Judge: The scene accurately describes the person's hand, clothing, the product, and the action of holding both the phone case and the water bottle as shown in the photo.
- ✅ *social-proof*: Close-up of the Midnight Leopard Loopy Case held by the same woman's hand with white nail polish, finger through the black loop, phone back with camera and leopard print clearly visible. Soft white-linen background in warm morning window light, shallow depth of field. Keep the upper and middle of the frame plain and calm, with the case in the lower half.  
  Judge: The scene correctly identifies the product and the person's hand holding it, and changing the background is not a contradiction.
- ✅ *feature*: Tight detail shot of the Midnight Leopard Loopy Case, the black finger loop pulled up with a woman's finger slipped through it, white nail polish visible. Case rests against light, softly blurred pale blue and white background in bright overcast light, shot slightly from above. The glossy leopard print and loop are sharp and clear. Upper frame stays clean and uncluttered.  
  Judge: This scene accurately describes the product being held by the same person's hand with white nail polish, which matches the photo.

**before #0**

- ✅ *problem-solution*: A woman in a bright kitchen, one arm full with a tote bag, holding her phone in a Midnight Leopard Loopy Case with a finger through the loop, phone steady in her hand. Natural morning window light, medium shot at a slight angle, case pattern and loop clearly visible and in focus. Upper and middle of the frame stay a calm, plain light wall with soft blur.  
  Judge: The scene describes a woman holding the correct phone case with her finger through the loop, which is consistent with the person and action in the photo.
- ✅ *social-proof*: Close-up of a woman's hand with a finger through the loop of a Midnight Leopard Loopy Case, phone resting on a cafe table beside a coffee cup and sunglasses. Soft warm daylight, shallow depth of field, case design sharp and clear. Keep the upper and middle of the frame a clean, softly blurred neutral background.  
  Judge: The scene describes a woman's hand using the correct phone case with a finger through the loop, which is consistent with the photo.
- ✅ *lifestyle*: A woman walking down a sunny city street, holding a coffee cup in one hand and her phone in a Midnight Leopard Loopy Case in the other, finger through the loop, relaxed and unposed. Golden late-afternoon light, full-length shot from a low angle, case clearly visible. Upper part of the frame is open clear sky and a plain building wall, uncluttered.  
  Judge: The scene describes a woman holding the correct phone case with her finger through the loop, which matches the action in the photo.

**before #1**

- ✅ *problem-solution*: A woman stands at a sunny kitchen counter, carrying a tote bag and a coffee cup in one hand while her other hand holds the Midnight Leopard Loopy Case, a finger through the loop, phone steady. Bright natural window light, candid and unposed. Case pattern and loop clearly visible and in focus. Keep the upper and middle of the frame a calm, plain light wall.  
  Judge: The scene maintains the same product and a consistent person (a woman) holding it, which matches the reference photo.
- ✅ *social-proof*: Close, bright mirror-selfie style shot of a woman holding the Midnight Leopard Loopy Case with a finger through the loop, smiling at her reflection in a clean hallway mirror. Soft daylight, casual everyday feel. The case design and loop are sharp and clearly visible. Keep the top and middle of the frame a calm, uncluttered plain wall.  
  Judge: The scene features the same product held by a woman, which is consistent with the person and product in the photo.
- ✅ *lifestyle*: A woman walks along a sunny city sidewalk with a backpack and a water bottle in one hand, the Midnight Leopard Loopy Case held in the other with a finger through the loop. Golden late-afternoon light, natural and unposed, shot at waist level. Product in sharp focus with the pattern visible. Keep the sky and the soft blurred background above her calm and clear.  
  Judge: The scene describes a woman holding the correct product in the same way as the photo, which is not a contradiction.

### marigold-sock.write (write)

Photo: Packshot: one bright yellow ankle sock on white, no person. ([link](https://cdn.shopify.com/s/files/1/1104/4168/files/Resize__0003_SKU-SOCKS-GLOBAL-ANKLE-SUNNY-MARIGOLD-2-min.png?v=1776807124))

**after #0**

- ✅ *problem-solution*: The single Sunny Marigold yellow ankle sock from the photo, with its heel tab, sits on the edge of a pale oak bench by a bright window, soft morning light. A plain sneaker-free off-white wall fills the upper and middle of the frame, calm and uncluttered. The sock rests low in the lower third, looking light and slim, with the plush heel clearly in focus. Shot at a gentle three-quarter angle, natural light, shallow depth of field.  
  Judge: The scene describes the same single yellow ankle sock from the photo, placed in a new setting.
- ✅ *feature*: Close macro shot of the real Sunny Marigold yellow ankle sock from the photo, resting on a folded oatmeal linen throw. The knit texture, cushioned heel and arch band are sharp and in focus, with a soft warm side light that raises the fabric's softness. Keep the upper and middle of the frame a smooth blurred cream background. The sock sits in the lower half, same yellow colour and heel tab as the photo.  
  Judge: The scene describes the same yellow ankle sock from the photo, focusing on its texture and features.
- ✅ *gift*: The Sunny Marigold yellow ankle sock from the photo rests on a sheet of plain kraft wrapping paper with a loose natural twine bow beside it. Overhead-angled shot in cool, soft daylight on a clean light grey table. The upper and middle of the frame stay as calm empty paper and tabletop. The sock is clearly in focus in the lower half, showing its yellow colour and heel tab exactly as in the photo.  
  Judge: The scene explicitly states it shows the same yellow ankle sock with the same color and heel tab as the photo.

**after #1** failed: TextCallError: anthropic/claude-sonnet-5.5 failed: 500 Invalid error response format: Gateway request failed


**before #0**

- ✅ *feature*: A single Sunny Marigold yellow ankle sock worn on a foot, clearly visible and in focus, mid-step on a light wooden floor in a bright, airy hallway. Soft morning window light, shot from a low side angle close to the ankle. Keep the upper and middle of the frame a calm plain off-white wall with lots of empty space. Muted, natural, everyday feel.  
  Judge: The scene describes the product being worn on a foot, which is a valid use case for a sock shown in a packshot, and the color matches the photo.
- ✅ *problem-solution*: A person's foot in the Sunny Marigold yellow ankle sock, tucked into a sneaker, stepping off a city curb on a sunny weekday commute. The cushioned heel and toe area of the sock is visible and in focus. Warm, crisp afternoon light, close low-angle shot. Keep the upper and middle of the frame a soft, blurred plain pale wall or sky for text.  
  Judge: The scene describes the product being worn inside a sneaker, which is a valid use case for a sock shown in a packshot, and the color matches the photo.
- ✅ *lifestyle*: A relaxed weekend moment: feet in Sunny Marigold yellow ankle socks resting on a cream sofa arm next to a canvas tote and a coffee mug, shot from a mid-level angle. The yellow sock is the clear, in-focus hero. Soft golden late-morning light through a window. Keep the upper and middle of the frame a calm plain wall with open space.  
  Judge: The scene describes a pair of the socks being worn, which is a valid use case for a product shown as a single item in a packshot, and the color matches the photo.

**before #1**

- ✅ *feature*: A single Sunny Marigold yellow ankle sock from the photo, worn on a foot, relaxed mid-stride on a light oak floor in a bright modern hallway. Soft morning window light, shot low from the side so the cushioned heel and toe are clearly visible and in focus. Keep the upper and middle of the frame a calm, plain off-white wall with lots of empty space. Muted natural palette that lets the yellow sock stand out.  
  Judge: The scene correctly describes the yellow ankle sock from the photo being worn on a foot, which is an acceptable change from a packshot.
- ✅ *problem-solution*: The Sunny Marigold yellow ankle sock from the photo, worn on a foot propped on a gym bench after a workout, laces of a neutral grey sneaker loosened beside it. Crisp, cool daylight from a large window, close three-quarter angle with the sock sharp and in focus. Upper and middle of the frame stay a soft, plain grey wall, uncluttered. Everyday, simple and clean.  
  Judge: The scene correctly describes the yellow ankle sock from the photo being worn on a foot, which is an acceptable change from a packshot.
- ✅ *lifestyle*: The Sunny Marigold yellow ankle sock from the photo, worn on a foot resting on a sofa arm beside a canvas tote and a travel mug in a sunlit living room. Warm golden afternoon light, relaxed eye-level shot with the sock clearly visible and in focus. Keep the upper and middle of the frame a calm, plain pale wall with soft shadows. Simple, cozy, everyday mood.  
  Judge: The scene correctly describes the yellow ankle sock from the photo being worn on a foot, which is an acceptable change from a packshot.

### sand-dollar.no-alts.write (write)

Photo: As sand-dollar.write; the product's alt text ("A woman holding…") is removed. ([link](https://cdn.shopify.com/s/files/1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362))

**after #0**

- ✅ *problem-solution*: A woman with a finger through the beige-and-white checkered Sand Dollar case loop, holding her phone one-handed while her other hand carries a coffee cup, mid-stride on a sunny city sidewalk. Same woman as in the photo: dark skin, light grey glasses, white tee, gold rings. Phone and loop clearly visible and sharp. Bright natural daylight, soft blurred plain wall and sky in the upper and middle frame, uncluttered.  
  Judge: This scene describes the same person and product as the photo, which is not a contradiction.
- ✅ *social-proof*: Close-up of the beige checkered Sand Dollar case with its matching beige loop, held up in a mirror-selfie pose by a smiling woman with a finger through the loop, matching the photo: dark skin, light grey glasses, white tee, gold rings. Warm window light in a bright home with a calm, plain white wall behind. Case design and loop in sharp focus, top and middle of frame clean and open.  
  Judge: This scene describes the same person and product as the photo, which is not a contradiction.
- ❌ *feature*: The beige-and-white checkered Sand Dollar matte case lying on a light oatmeal linen surface beside a small journal and sunglasses, with the beige loop visible, shot from a slight overhead angle. A hand with gold rings, matching the photo's skin tone, slides the phone toward a slim jean pocket at the bottom of the frame. Soft diffused morning light, the upper and middle of the frame a calm plain neutral background.  
  Judge: This scene describes the phone lying on a surface, which is a different state and composition from the original photo where the phone is held up by the person, and would require a new photo.

**after #1**

- ✅ *problem-solution*: Same smiling woman in white tee, round pale glasses, rings, holding the Sand Dollar Checkered case in both hands, one finger through the beige loop, phone steady as she scrolls. Bright kitchen morning, a coffee mug blurred on the counter behind her, soft window light. Close, chest-up framing with the case and loop sharp. Keep the upper and middle of the frame calm: plain light wall.  
  Judge: This scene describes the same woman and the same phone case as shown in the photo.
- ✅ *social-proof*: The same woman with pale glasses and white tee, holding the Sand Dollar Checkered case up in a casual mirror-selfie pose, finger through the beige loop, case and checkered pattern clearly visible. Bright, airy bedroom with soft daylight and a plain white wall. Eye-level shot, product in focus, top half of frame clean and uncluttered.  
  Judge: This scene describes the same woman and the same phone case as shown in the photo.
- ✅ *feature*: The same woman in white tee and pale glasses, holding the Sand Dollar Checkered case with matte finish, finger through the beige loop, outdoors on a sunny sidewalk, relaxed and smiling. Warm golden-hour light, slightly low angle so the checkered pattern and loop are sharp. Soft blurred pale sky and wall in the upper and middle of the frame, clear space for text.  
  Judge: This scene describes the same woman and the same phone case as shown in the photo.

**before #0**

- ✅ *problem-solution*: A woman in a casual sweater walks along a bright sidewalk with a coffee in one hand, her other hand holding her phone in the Sand Dollar Checkered case with her finger through the loop, phone secure as she reaches out. Natural daylight, candid and unposed, shot at chest height. Keep the upper and middle of the frame calm with a soft, plain pale wall background. Case pattern and loop clearly visible and in focus.  
  Judge: The scene describes a woman holding the same phone case as shown in the photo, which is not a contradiction.
- ✅ *social-proof*: Close-up of a woman at a sunny cafe table, one finger through the loop of the Sand Dollar Checkered case as she scrolls, with sunglasses and a coffee cup beside her. Warm, bright window light, shallow depth of field, product sharp. Keep the top and middle of the frame calm with a soft blurred cream wall. Case design and loop clearly visible.  
  Judge: The scene describes a woman using the same phone case as shown in the photo, which is not a contradiction.
- ❌ *feature*: Close-up of the Sand Dollar Checkered matte case with its loop, tucked halfway into the back pocket of light denim jeans, loop peeking out. Soft overcast outdoor light, low angle shot. Keep the upper and middle of the frame calm with a plain light wall or sky. Case pattern and loop sharp and clearly visible.  
  Judge: The scene describes the phone case in a pocket, which is a different state from being held in hand as shown in the photo and would require a new photograph.

**before #1**

- ✅ *problem-solution*: A woman in a casual knit top walks through a bright sunlit kitchen, one hand holding a coffee cup and a tote bag, her phone dangling securely from her finger through the loop of the checkered sand dollar case. The case matches the product photo, with matte finish and loop clearly visible. Soft morning window light, natural unposed feel. Keep the upper and middle of the frame a calm plain wall with plenty of empty space.  
  Judge: The scene describes a woman using the same checkered phone case as shown in the photo, which is not a contradiction.
- ✅ *social-proof*: Close-up of a hand with a finger through the loop of the Sand Dollar Checkered case, resting on a light linen tablecloth next to a coffee cup and sunglasses. The product from the photo is sharp and in focus, with the checkered pattern and loop clearly visible. Bright natural daylight from the side, casual and unposed. Upper and middle of the frame stay a soft, blurred pale background, free of clutter.  
  Judge: The scene describes a close-up of a hand using the same checkered phone case from the photo, which is not a contradiction.
- ✅ *feature*: The Sand Dollar Checkered case from the photo sits on a clean light-gray concrete sidewalk, shot from a low angle, as if it just landed safely face up, loop visible beside it. Sharp focus on the matte finish and checkered design. Crisp bright midday light with a soft shadow. Keep the top and middle of the frame a calm, plain wall or open sky.  
  Judge: The scene describes a product-only shot of the same checkered phone case from the photo, which is not a contradiction.

### java-dots.no-alts.write (write)

Photo: As java-dots.write; the product's alt text is removed. ([link](https://cdn.shopify.com/s/files/1/0199/7596/files/java-5.jpg?v=1791308729))

**after #0**

- ✅ *problem-solution*: A woman's hand with a finger through the loop of the Java Dots case (brown with black dots, Cocoa Brown loop), holding the phone up while the other arm carries a tote bag and an iced coffee. Bright cafe interior with soft window light, shallow depth of field. Keep the upper and middle of the frame calm with a plain pale wall. Same hand, skin tone and orange striped knit sleeve as the photo, phone clearly in focus.  
  Judge: This scene matches the photo because it specifies using the same hand, skin tone, and sleeve, as well as the same phone case.
- ✅ *social-proof*: Close, natural shot of the Java Dots case in the same hand and orange striped knit sleeve as the photo, finger through the Cocoa Brown loop, held up at a sunny window table with a coffee cup and sunglasses softly blurred below. Warm golden afternoon light. Upper and middle of the frame stay a calm, blurred cream wall. Case dots and loop sharp and clearly visible.  
  Judge: This scene matches the photo because it explicitly requests the same hand, sleeve, and phone case shown in the image.
- ✅ *feature*: The Java Dots case, matte brown with black dots and Cocoa Brown loop, held by the same hand in the orange striped sleeve as the photo, tilted slightly toward camera to show its slim profile and loop. Cool, bright morning light outdoors by a light plaster wall, with a soft blurred sidewalk below. Calm, uncluttered upper and middle of the frame. Product sharp and centered.  
  Judge: This scene does not contradict the photo as it describes the same hand, sleeve, and phone case.

**after #1**

- ✅ *problem-solution*: A woman's hand with natural nails, wearing a rust orange knit sweater cuff, holds the Java Dots case (brown with black dots, Cocoa Brown loop) with a finger through the loop, while her other arm carries a tote bag and a coffee cup. Bright cafe entrance, soft natural daylight, shot at a slight angle. The upper and middle of the frame stay calm with a plain warm cream wall. The case and loop are sharp and clearly visible.  
  Judge: The scene describes a hand with natural nails and a rust orange sweater cuff holding the correct phone case, all of which are consistent with the photo.
- ✅ *social-proof*: Close-up of the Java Dots case in a hand wearing a rust orange knit sweater cuff, one finger through the Cocoa Brown loop, held up toward the camera. Bright, airy window light with a softly blurred pale plaid tabletop and background. The upper part of the frame is a calm, plain, soft-focus wall. The brown case with black dots and the loop are crisp and in focus.  
  Judge: The scene describes the same hand, sweater cuff, and product as shown in the reference photo.
- ✅ *feature*: The Java Dots case held at a low angle in a hand with a finger through the loop, near a slim jeans pocket, showing how slim it is. Outdoor morning sidewalk, golden side light, shallow depth of field. The upper and middle of the frame stay clear with a soft blurred sky and building. The matte brown case with black dots and the Cocoa Brown loop are sharp.  
  Judge: The scene describes the same product being held in a hand, which is consistent with the photo, while changing the setting and other clothing details.

**before #0**

- ✅ *problem-solution*: A woman in her late 20s walks down a bright city sidewalk carrying a tote bag and a coffee cup, her finger through the Cocoa Brown loop of the brown Java Dots case with black dots, holding the phone securely at her side. The case and loop are sharp and clearly visible. Soft morning daylight, shallow depth of field. Keep the upper and middle of the frame calm with a plain pale wall and sky.  
  Judge: The scene describes the same brown phone case with black dots and a finger loop as shown in the photo.
- ✅ *social-proof*: Close-up of the brown Java Dots case with black dots and Cocoa Brown loop resting on a sunlit cafe table beside a coffee cup and sunglasses. A woman's hand with a finger through the loop is just entering the frame. Warm, bright window light, natural and unposed. Upper and middle of the frame is a soft blurred cream wall, calm and uncluttered.  
  Judge: The scene describes the same brown phone case with black dots and a finger loop as shown in the photo.
- ✅ *feature*: The matte brown Java Dots case with black dots and Cocoa Brown Super Loop held by a hand in a car seat, finger through the loop, with the matching microfiber bag beside it. The slim case profile and loop are in crisp focus. Cool, even daylight through the windshield, tight low-angle composition. Keep the top and middle of the frame a soft, plain blurred background.  
  Judge: The scene describes the same brown phone case with black dots and a finger loop as shown in the photo.

**before #1**

- ✅ *problem-solution*: A woman in her late twenties walks down a bright city sidewalk, a tote bag on one shoulder and a coffee cup in one hand. Her other hand holds the Java Dots case, brown with black dots and a Cocoa Brown loop, with a finger through the loop while she checks the screen. Soft morning light, shallow depth of field, the phone case sharp and clearly visible. Keep the upper and middle of the frame a calm, blurred wall and sky.  
  Judge: The scene describes the same product being held by a person consistent with the one shown in the photo.
- ✅ *social-proof*: Close-up of the Java Dots case, brown with black dots and matte finish, with its Cocoa Brown Super Loop, resting on a light wooden table beside a coffee cup and sunglasses. A hand with a finger through the loop lifts it slightly. Bright natural window light, casual unposed feel, the case design clearly visible. Keep the top and middle of the frame a plain, soft cream wall.  
  Judge: The scene describes the same product being held by a hand consistent with the one in the photo.
- ✅ *feature*: The Java Dots case, brown with black dots and a Cocoa Brown Super Loop, sits on a pale kitchen floor in crisp daylight, looking undamaged next to a fallen jacket. A woman's hand reaches down to pick it up by the loop. Low angle, product sharp and centered in the lower half. Keep the upper frame a clean, soft light wall.  
  Judge: The scene describes the same product and a hand consistent with the one in the photo.

### sand-dollar.rewrite (rewrite)

Photo: As sand-dollar.write. ([link](https://cdn.shopify.com/s/files/1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362))

**after #0**

- ✅ *lifestyle*: A woman with the same short hair, light grey glasses and white tee as in the photo sits sideways on a sunny living room sofa, smiling at her phone held in one hand with a finger through the loop. The Sand Dollar Checkered case with its matching loop faces the camera, sharp and clearly visible. Warm late-afternoon window light, a cozy throw and a small plant softly blurred behind. Keep the top and middle of the frame a calm, plain pale wall so text reads cleanly.  
  Judge: The scene describes the same person and product as shown in the photo, just in a different setting.

**after #1**

- ✅ *lifestyle*: A woman with the same look as in the photo, same glasses and white tee, walks through a sunny front entryway carrying a tote bag, with one finger through the loop of the Sand Dollar Checkered case held at chest height. Shot from the front at eye level in warm late-afternoon window light. The matte beige-and-white checks and the loop are clearly visible and in focus. A plain pale wall fills the upper and middle frame, with soft blur behind her.  
  Judge: The scene describes the same person and the same product as shown in the photo.

**before #0**

- ✅ *lifestyle*: Candid shot of a woman in her late twenties stepping out of a parked car on a bright afternoon, tote bag on one shoulder and keys in one hand. Her other hand holds the Sand Dollar Checkered Loopy case, a finger through the loop, matte checks and loop clearly visible and in focus. Soft daylight, a plain pale building wall fills the upper and middle frame, blurred greenery low in the background. Natural and unposed.  
  Judge: The scene describes the same person and product as shown in the photo.

**before #1**

- ✅ *lifestyle*: A woman walks up a sunny apartment stairwell, grocery tote on one shoulder and keys in her hand, her phone hanging from one finger through the Sand Dollar Checkered case's loop as she reaches for the door. The matte checkered case and loop are clearly visible and in focus. Bright natural daylight, casual and unposed. A plain pale wall fills the upper and middle of the frame, with the action in the lower third.  
  Judge: The scene describes the same person and product as the photo, with the phone case being used in a plausible way that is consistent with the photo.

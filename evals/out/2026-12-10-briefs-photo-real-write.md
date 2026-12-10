# Briefs photo fit: a real write (#255), 2026-12-10, `44c9114`

The production write path on a stored run, minus the save: `loadBriefContext` and `loadProductFacts` on
run `901007da` (Teddy Fresh, Alfufu Hoodie), then `draftBriefs` exactly as `writeForProduct` calls it
(fallback on), once text-only and once with the run's photo set to the product's lifestyle shot
([photo](https://cdn.shopify.com/s/files/1/2166/8231/files/h3_lafufu-11_Hover.jpg?v=1776316305): a
woman with long dark hair in the black hoodie and blue jeans, holding a small white plush, on a pink fur
backdrop). The product's only alt text is "Hide", so text-only, nothing says who is in the photo.
Script: a scratch copy of `writeForProduct`'s inputs (not committed).

## Before (text only): Sonnet 5.5, 3,166 input tokens, 14.6 s
- [feature] 440gsm cotton. Spring chill, handled.
  Close three-quarter shot of the Alfufu Hoodie from the photo worn by **a young adult** on a city rooftop in soft overcast morning light, the chest screenprint clearly visible and in focus. One hand rests on the thick cotton fleece fabric. Plain pale sky and wall fill the upper and middle of the frame, calm and uncluttered. Playful, casual, colorful mood.
- [problem-solution] Hands cold in April? Side pockets.
  Waist-up shot of **a person** in the Alfufu Hoodie from the photo, walking along a tree-lined street at golden hour with both hands tucked into the side seam pockets. The oversized fit and ribbed cuffs and waistband are visible, and the chest artwork is in focus. The background is a soft blurred wall and fresh spring greenery, with the upper frame calm and open.
- [gift] Spring gift? Sizes XS to 3XL.
  Bright flat-lay style top-down shot of the Alfufu Hoodie from the photo, **neatly folded** on a clean light-colored surface, with the chest screenprint facing up and in focus. A plain kraft gift tag with no writing and a loose ribbon sit beside it. Soft window daylight, with the upper area of the frame left as empty, calm surface. Playful, casual, colorful feel.

## After (photo attached): Sonnet 5.5, 4,136 input tokens, 18.8 s
- [problem-solution] Spring chill? 440gsm says nope.
  **The same woman with long dark hair**, in the same black hoodie with the two teddy characters and stars on the chest, and blue jeans. She stands relaxed with one hand in the hoodie pocket, smiling, and holds the small white plush bunny at her hip. The setting is a breezy city rooftop at dusk with a soft pale peach and blue sky. The hoodie's thick fleece looks cozy against the cool air. Cool evening light, medium shot, with the upper and middle of the frame calm sky.
- [feature] Real art on the chest. 100% cotton.
  Close-up waist-up shot of **the same woman with long dark hair**, wearing the black hoodie. The screenprinted chest artwork of the two teddy characters and yellow stars is sharp, in focus and the clear hero. Her hands rest in the side pockets, and the ribbed cuff and the soft fleece texture are visible. She stands by a bright window in warm natural morning light, in front of a plain soft blush wall. Keep the top of the frame empty and calm.
- [lifestyle] Oversized. Cozy. Made for April days.
  **The same woman with long dark hair**, in the same black oversized hoodie with the chest print and blue jeans, sits relaxed on fresh green grass in a city park. The small white plush bunny sits beside her and she smiles at the camera. Golden late-afternoon sunlight, low three-quarter angle. The upper half of the frame is a clear soft spring sky with blurred treetops, calm and uncluttered.

Text-only, the person is left to the image model ("a young adult", "a person"), and the gift scene folds a
hoodie the photo shows worn. With the photo, every scene keeps the woman, the print and the worn state.
One run each: the latency gap here (4 s) is one sample; the 14-call eval showed no consistent difference.

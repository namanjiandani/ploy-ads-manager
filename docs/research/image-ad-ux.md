# R2: Image-ad generation UX (Higgsfield, AdCreative.ai, Google Pomelli)

Issue: #7. Desk research done 2026-12-04 from live vendor pages, help centers and
review sites. Every claim has a link. "Unverified" means the claim came from a
search snippet or a secondary write-up, not from a live page we read.

## Why these three

| Tool | Why it was picked |
|---|---|
| **Higgsfield Ads Studio** | Named in the brief's issue. Its Ads Studio (launched about Oct 2026) is the closest commercial match to our pipeline: store URL → brand kit → batch of static ads with headline + CTA. |
| **AdCreative.ai** | The best-known product for static ads with a brand kit. It shows the "template + form + score" approach, the opposite of free prompting. |
| **Google Pomelli** (Labs) | A URL → "Business DNA" → campaign creatives flow, built on Nano Banana. Very close to our onboarding, and its human-in-the-loop editing is the most detailed of the three. |

Not picked: Arcads and Creatify, which are video and UGC first; Canva and Pencil,
which are general design or enterprise tools and less like URL-to-ad.

---

## 1. Higgsfield

Higgsfield sells two ad products. **Ads Studio** makes static image ads only
([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)). **Marketing Studio**,
the "AI Ad Generator", is template-driven and mostly makes video
([page](https://higgsfield.ai/ai-ad-generator)).

**Product input**
- Ads Studio starts from your website URL. You pick one hero product or up to 10, and can upload any product it missed ([intro](https://higgsfield.ai/ads-studio-intro)).
- From the URL it pulls the logo, colors, products, prices and images, plus "how your category sells" and the strongest selling points ([intro](https://higgsfield.ai/ads-studio-intro)).
- The brand kit (logo, colors, fonts, tone, audience, aesthetics, selling points, socials) is saved and can be reviewed and corrected before generating ([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)).
- Marketing Studio takes a product link, with a fallback: if extraction fails, upload images or describe the product ([help](https://higgsfield.ai/creator-hub/help-center/tools-and-workflows/how-do-i-use-marketing-studio-to-create-video-ads)).
- No Shopify connection is documented.

**Prompting**
- Ads Studio has no blank prompt box. It generates ads per *selling angle* (price or offer, ingredients, usage, lifestyle), one ad per angle ([intro](https://higgsfield.ai/ads-studio-intro)).
- To iterate you chat: "mention a product" and describe the new direction ([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)).
- Marketing Studio has three paths ([help](https://higgsfield.ai/creator-hub/help-center/tools-and-workflows/how-do-i-use-marketing-studio-to-create-video-ads)):
  - a template library organized by task;
  - "Ad Reference", which copies a reference ad's structure using your product;
  - a free-text prompt.
- The general image tool (Soul) adds style presets and custom "Moodboards" ([help](https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-soul-to-generate-images)).

**Variants**
- Ads Studio makes up to 20 ads per product per run, and you "choose the versions you want" ([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)).
- Soul makes 1 to 4 images per run, with explicit aspect ratios including 9:16 ([help](https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-soul-to-generate-images)).
- How variants are laid out for comparison in Ads Studio is not documented.

**Editing**
- Image results can be edited in "My generations" (text, crop, background, lighting) ([help](https://higgsfield.ai/creator-hub/help-center/tools-and-workflows/how-do-i-use-marketing-studio-to-create-video-ads)).
- The image workspace offers mask-and-prompt inpainting (Nano Banana Pro Inpaint, which can also rewrite text in the image), plus Expand, Relight and upscaling ([image](https://higgsfield.ai/image), [Soul Inpaint](https://higgsfield.ai/blog/Higgsfield-SOUL-Inpaint-Editing-with-AI-Realism)).
- These editing tools live outside Ads Studio, in a separate workspace.

**Model choice**
- Ads Studio hides the model ([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)).
- The general image workspace shows a model picker (Soul, Nano Banana Pro, GPT Image, FLUX, Seedream, "15+" in all) with suggested uses for each model ([image](https://higgsfield.ai/image)).
- Cost is shown before running: 4 credits per ad with a batch total in Ads Studio ([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)), and the cost on the Generate button in Soul ([help](https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-soul-to-generate-images)).

**Approval and export**
- Each ad comes with an image, headline, copy and CTA ([intro](https://higgsfield.ai/ads-studio-intro)).
- There is no approval state. You pick ads and upload them to your ad platform yourself ([blog](https://higgsfield.ai/blog/higgsfield-ads-studio)), although the homepage claims you can "launch them on Meta" ([home](https://higgsfield.ai)).

**Complaints**
- Trustpilot rates it 3.9/5. Complaints cover credit burn, jobs stuck in queues, a cluttered interface, trouble finding past generations, and output that ignores instructions ([Trustpilot](https://www.trustpilot.com/review/higgsfield.ai)).
- Users also report cancelled generations that were not refunded ([G2](https://g2.com/products/higgsfield/reviews?page=3)).

## 2. AdCreative.ai

**Product input**
- A "Brand" must exist before you generate.
- "Import Brand" scans a URL for name, logos, colors and fonts. Entering a brand by hand needs a name, a description of up to 5,000 characters, a logo and colors. "Advanced Setup" adds a font and an alternate logo ([Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)).
- Product images are uploaded ([Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)).
- A catalog-scale mode is marketed ([e-commerce](https://www.adcreative.ai/e-commerce)), but no Shopify connection is documented.
- The official help center returned 404, so workflow detail comes from the Semrush App Center version, which may differ.

**Prompting**
- There is no free-text image prompt. Ads come from a guided form with main headline, punchline and CTA fields.
- An AI button ("Text Craft AI") rewrites those fields or suggests variants ([Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)).
- The editor offers "Change Sentiment", translate and shorten ([ad-creatives](https://www.adcreative.ai/ad-creatives)).
- Product Photoshoot uses preset scenes (marble, tree stump, ice) or a custom prompt ([photoshoot](https://www.adcreative.ai/generate-product-photoshoots)).

**Variants**
- Output is high volume (a "200+ creatives" demo) and generation is unlimited ([ad-creatives](https://www.adcreative.ai/ad-creatives)).
- Every creative gets a 0-100 **Conversion Score** from their scoring model, and the vendor claims ">90% accuracy" ([ad-creatives](https://www.adcreative.ai/ad-creatives)).
- Scoring also shows a saliency heatmap, element detection (logo, CTA, product) and "+10 point" fix suggestions ([creative-scoring](https://www.adcreative.ai/creative-scoring)).
- Sizes come from common placements, including a "Story Size" option. Custom sizes are possible through templates ([Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)).

**Editing**
- "Quick Input Edit" changes the form and regenerates.
- A full layered editor ("Creative Studio Editor") has shapes, images and stock search, and projects can be duplicated ([Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)).
- No inpainting is documented.

**Model choice**
- No picker. The only names given are a proprietary "AdLLM" and "commercially safe" models ([e-commerce](https://www.adcreative.ai/e-commerce)).

**Approval and export**
- Generation is free and watermarked. Downloading costs 1 credit and removes the watermark ([Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)).
- Creatives can be pushed to Meta, Google and LinkedIn ad accounts ([ad-creatives](https://www.adcreative.ai/ad-creatives)).
- There is no approval workflow.

**Complaints**
- Trustpilot rates it 3.5/5 (about 32% one-star). Complaints are mostly billing and trial charges and lost credits, plus a "small text, unappealing design" comment ([Trustpilot](https://www.trustpilot.com/review/adcreative.ai)).
- Output that feels templated and the same every time (unverified, from review snippets): ([Capterra](https://www.capterra.com/p/253052/AdCreativeai/reviews/?page=2), [Product Hunt](https://www.producthunt.com/products/adcreative-ai/reviews?page=2)).

## 3. Google Pomelli

The product page (labs.google/pomelli) is rendered by JavaScript and could not be read, so everything below comes from Google's blog and Help Center.

**Product input**
- A website becomes "Business DNA", now called the "Business Profile": tone, fonts, colors, images ([launch blog](https://blog.google/technology/google-labs/pomelli/)), plus values and a product **Catalog** ([help](https://support.google.com/labs/answer/17090488?hl=en)).
- The profile can also be built from Google Business Profile data, uploads or a template. Analysis "can take up to eight minutes" ([help](https://support.google.com/labs/answer/17090488?hl=en)).
- The user reviews and edits the profile cards, or asks the "Pomelli Agent" to change them ([help](https://support.google.com/labs/answer/17090488?hl=en)).
- When new input conflicts with the profile, a review card offers **Keep / Update / Merge / Type myself / Skip** ([help](https://support.google.com/labs/answer/17090488?hl=en)).

**Prompting**
- Pomelli suggests campaign ideas, or you type your own ([launch blog](https://blog.google/technology/google-labs/pomelli/)).
- Flow ([help](https://support.google.com/labs/answer/17090961?hl=en)):
  1. Pick a Product.
  2. Click Generate, which writes a **Campaign brief**.
  3. The user edits the brief and clicks Confirm; only then are creatives made.
- You can attach up to 3 images or a product URL as "ingredients" ([help](https://support.google.com/labs/answer/17090961?hl=en), [Photoshoot blog](https://blog.google/innovation-and-ai/models-and-research/google-labs/pomelli-photoshoot/)).

**Variants**
- Each campaign produces "a set" of creatives with text on the image ([help](https://support.google.com/labs/answer/17090961?hl=en)). Third parties say about 3 ideas or 4-6 assets per set (unverified: [MindStudio](https://www.mindstudio.ai/blog/google-pomelli-video-animation-9-16-format-requirement), [computertech](https://computertech.co/google-pomelli-review/)).
- 9:16 is a first-class format, and Animate works only in 9:16 ([help](https://support.google.com/labs/answer/17090961?hl=en)).
- Photoshoot runs up to 6 templates at once and has Resize ([help](https://support.google.com/labs/answer/17090481?hl=en)).

**Editing**
- Each creative is edited **per field**: swap the image (generate a new one or pick from the profile), edit the header, description or CTA, adjust typography, and click **"Fix layout"** ([help](https://support.google.com/labs/answer/17090961?hl=en)).
- Version-history arrows step back through edits (third party: [MindStudio](https://www.mindstudio.ai/blog/google-pomelli-video-animation-9-16-format-requirement)).
- Photoshoot images are edited with a text prompt or a style reference image ([help](https://support.google.com/labs/answer/17090481?hl=en)).

**Model choice**
- Never shown to the user. Google names Nano Banana for Photoshoot ([Photoshoot blog](https://blog.google/innovation-and-ai/models-and-research/google-labs/pomelli-photoshoot/)) and Veo 3.1 for Animate ([Google Labs on X](https://x.com/GoogleLabs/status/1998830445103054961)).

**Approval and export**
- Download a single asset or all assets ([help](https://support.google.com/labs/answer/17090481?hl=en)).
- Share to Google Ads (adds assets only), Instagram or Drive ([help](https://support.google.com/labs/answer/17106904?hl=en)).
- Pomelli is free. Google warns that AI may alter product colors, logos or textures, so users should review before publishing ([help](https://support.google.com/labs/answer/16715058?hl=en)).

**Praise and complaints** (third party, [computertech](https://computertech.co/google-pomelli-review/))
- Praised for a simple 3-step flow and a reusable brand profile.
- Brand extraction sometimes misses the main color or misreads tone, and natural-language edits are imprecise for advanced users.

---

## Side-by-side

| | Higgsfield Ads Studio | AdCreative.ai | Google Pomelli |
|---|---|---|---|
| Product input | URL → pick 1-10 products, upload fallback | URL brand import + image upload | URL → Business Profile + Catalog, uploads |
| Brand kit review | Yes, editable before generating | Yes, form | Yes, cards + Keep/Update/Merge |
| Prompting | Selling angles + chat | Form (headline/punchline/CTA), no image prompt | Editable campaign brief, then Confirm |
| Variants per run | Up to 20 per product | Unlimited, ranked by score | A small set (~3-6) |
| 9:16 | Yes (Soul) / not documented for Ads Studio | "Story Size" | First-class |
| Editing | Chat; inpaint in separate tool | Re-run form; layered editor | Per-field text, image swap, Fix layout, history |
| Model exposed | No (yes in pro workspace) | No | No |
| Approve / export | Pick and download | Pay to download; push to ad accounts | Download; share to Ads/IG/Drive |

## Patterns to copy

1. **URL → editable brand kit, confirmed before generating** (all three). It is the cheapest place to catch a wrong color or tone, and that is the extraction failure reviewers report ([computertech](https://computertech.co/google-pomelli-review/)).
2. **Agent writes a brief, user edits and confirms, then it generates** (Pomelli). This is a natural human-in-the-loop pause, and the brief is what the user's feedback should change next time.
3. **Ads organized by selling angle** (Higgsfield). Variants that differ in message are more useful to a marketer than variants that differ only in pixels.
4. **Headline, CTA and image as separate editable fields** (Pomelli, AdCreative). Text fixes should not cost a full image regeneration or risk changing the product.
5. **Keep/Update/Merge cards when new input conflicts with the brand kit** (Pomelli). The user sees what will change instead of having it silently overwritten.
6. **Hide the model and pick a good default per job** (all three ad-specific flows). Marketers judge ads, not models, and Higgsfield keeps model pickers in its pro workspace only.
7. **Upload fallback when scraping fails** (Higgsfield). The brief asks for failures that degrade gracefully, not dead ends.
8. **Version history per ad** (Pomelli). Iteration is safe when you can always go back.
9. **Show cost or count before a batch runs** (Higgsfield). The user knows what "generate 20" means before waiting for it.

## Patterns to avoid

1. **Unlimited volume as the selling point** (AdCreative's "200+"). It produces the "same template every time" complaint, and a marketer reviewing 200 ads is not human-in-the-loop, it is triage.
2. **An unexplained predicted "conversion score"** (AdCreative). We cannot validate it, and a fake-precise number undermines trust; give qualitative checks instead (legible text, product visible, CTA present).
3. **Editing tools split into a separate product or workspace** (Higgsfield). Users then lose track of where their outputs are, which matches the "can't find past generations" complaint ([Trustpilot](https://www.trustpilot.com/review/higgsfield.ai)).
4. **Pure template and form input with no free direction** (AdCreative). It caps creativity and makes every brand look alike.
5. **Free-text-only iteration for precise fixes** (Pomelli Photoshoot, Higgsfield chat). Natural language is imprecise for "move the CTA" or "change this word" ([computertech](https://computertech.co/google-pomelli-review/)); pair chat with direct controls.
6. **No explicit approval state** (all three stop at download). The brief asks for review, iterate and approve, and a status per ad is what makes it a manager rather than a generator.
7. **Letting the model redraw the product** (Google's own warning, [help](https://support.google.com/labs/answer/16715058?hl=en)). The brief scores "the product looks like the real one", so the real product photo must stay the anchor.
8. **Rendering text inside motion or regenerated pixels without checking it** (Pomelli Animate advice, [MindStudio](https://www.mindstudio.ai/blog/google-pomelli-video-animation-9-16-format-requirement)). Garbled headlines are the most visible defect; text must be verified or composited.

## Open questions for the spec

- Should headline and CTA be rendered by the image model (one pass, risk of garbled text) or composited on top (pixel-perfect, editable as fields)? Ideally a spike tests both.
- How many variants per run: 3-6 angle-based ads (Pomelli-like) or larger batches (Higgsfield's 20)?

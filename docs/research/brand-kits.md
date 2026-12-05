# R3: Brand kits for ad generation

Issue: #8. Question: what is the smallest brand kit that actually changes 9:16
image-ad output, and for each field do we **scrape**, **infer**, or **ask**?

Desk research only (December 2026). Spike S1 (#1) will confirm what is actually
scrapeable from loopycases.com; where this doc says "scrape" it means "a known
source exposes it", not "verified on loopycases".

## TL;DR

- Every tool we looked at (Canva, Meta Advantage+, Google Pomelli,
  AdCreative.ai, Firecrawl) converges on the same core: **logo, colors, fonts,
  voice/tone, a short business description**, sometimes **visual style**.
- For *our* output (one 9:16 image built around a real product photo, with a
  headline and CTA in the image), the fields that change the ad are:
  **product photo** (not a kit field, but the biggest lever), **logo**,
  **2-3 brand colors**, **value prop / proof points** (headline material),
  **audience**, **voice**, and a **current offer** if there is one.
- Fonts, semantic/UI colors, spacing, components, animations: decoration for
  us, unless we typeset text ourselves (an open decision for D1, #10).
- The logo should be **composited, not generated**: image models garble
  wordmarks and text. This also argues for rendering headline/CTA ourselves
  or at least verifying it, which makes fonts matter again.
- Proposed split: scrape identity (name, logo, colors, fonts, proof points),
  infer meaning (value prop, audience, voice, imagery style), ask only for
  what can't be known or is risky to guess (current offer, banned
  claims/words), plus one confirm step over the inferred fields.

## 1. What a brand kit typically contains

| Source | Fields |
|---|---|
| [Canva Brand Kit](https://www.canva.com/help/brand-kit-best-practices/) | Logos (variants per background), color palettes (primary/secondary/neutral with roles), fonts (heading/body pairings), **Brand Voice** (tone guidelines, words to avoid, sample taglines), photos, graphics, icons |
| [Meta Advantage+ "Branding"](https://www.jonloomer.com/define-branding-in-ads-manager/) ([announcement coverage](https://searchengineland.com/meta-generative-ai-tools-automated-video-branding-creative-ads-457221)) | Logo, font, up to 3 brand colors, **text tone**, **visual style**. Meta also lets advertisers [restrict terms from AI-generated text](https://www.mediapost.com/publications/article/408674/meta-allows-advertisers-to-restrict-terms-from-ai-.html) |
| [Google Pomelli "Business DNA"](https://blog.google/innovation-and-ai/models-and-research/google-labs/pomelli/) | Built from a URL: tone of voice, fonts, images, color palette; [editable after extraction](https://www.mindstudio.ai/blog/google-pomelli-business-dna-setup-guide) |
| [AdCreative.ai brand](https://www.semrush.com/kb/1424-adcreative-ai) | Scans URL for name, logos, colors, fonts; manual mode asks for name, product/service description, logo |
| [Firecrawl `branding` format](https://docs.firecrawl.dev/features/scrape) | brandName, colorScheme, logo, colors (primary/secondary/accent, background, text, semantic), fonts with roles, typography, spacing, components, icons, images (logo/favicon/ogImage), animations, layout, **personality** (tone, energy, target audience). Every property optional; a blocked fetch can return branding for an error page |
| [Shopify Storefront API `Shop.brand`](https://shopify.dev/docs/api/storefront/latest/objects/brand) | logo, squareLogo, coverImage, colors (primary/secondary groups), **slogan**, **shortDescription**. Merchant-entered, so high quality when filled in; needs a Storefront token, S1 to check what is public |

Takeaways:
1. The product convergence is strong: logo + colors + fonts + tone + a short
   description is the de facto kit. Meta and Pomelli both added **visual
   style / imagery** as a field, which matters for generated scenes.
2. Ad-specific tools add things design tools don't: **offer**, **audience**,
   **banned terms**. These drive copy, not pixels.
3. Firecrawl returns a lot of web-design data (spacing, components, layout,
   animations) that has no place in a 9:16 static ad.

## 2. Which fields change ad output (evidence)

Honest caveat first: we found **no controlled study isolating individual kit
fields** (e.g. "hex-exact color vs. none → CTR"). The evidence is about
creative quality and brand recognition in general, plus product convergence
and known model failure modes. S2 (#2) can run a cheap ablation (same product,
kit field on/off) to check the fields we keep.

**Creative matters most, so kit inputs that shape creative are worth it.**
Nielsen's 2017 study of ~500 campaigns attributed 47% of ad-driven sales lift
to creative quality and messaging, and 56% for digital
([Nielsen](https://www.nielsen.com/insights/2017/when-it-comes-to-advertising-effectiveness-what-is-key/),
[MarketingCharts summary](https://www.marketingcharts.com/television-80662)).

**Branding has to be recognisable fast; the logo does the most work.**
- Kantar's 2026 Super Bowl study found early brand cues (within ~2 seconds)
  among the top drivers; Instagram matched TV recall when brand cues landed
  early ([Kantar](https://www.kantar.com/north-america/company-news/kantar-super-bowl-ad-study-15-second-ads-match-30-second-spots)).
  A portrait interstitial is seen for about that long, so the brand must be in
  the frame, not implied.
- Ipsos x JKR tested 5,000+ assets: only 19% of logos reached "gold"
  distinctiveness, and brands underperform on intangible assets like colour
  and slogans ([Campaign Asia](https://www.campaignasia.com/article/jkr-x-ipsos-85-of-marketing-spending-on-brand-assets-are-not-distinctive/485599),
  [Marketing Week](https://marketingweek.com/15-brand-assets-truly-distinctive-finds-research)).
  An academic study of UK auto brands found logos the most ownable asset;
  fonts, slogans and colours had low uniqueness
  ([Bournemouth manuscript](https://eprints.bournemouth.ac.uk/38862/1/Revised%20Manuscript%20-%20Clean%20Copy.pdf)).
  Implication: **logo is must-have**; colors help consistency but rarely
  identify a small brand alone; fonts are weakest as a brand cue.
- Kantar: logos and slogans are the most helpful way consumers link ads to one
  brand across places ([Kantar on slogans](https://www.kantar.com/inspiration/advertising-media/long-live-slogans-why-a-slogan-revival-on-the-way)).
  Shopify's `slogan` field is worth reading when present.

**Message: one idea, short, product-led.** Practitioner guidance (vendor
blogs, not controlled studies) agrees that the best static ads lead with the
product and carry one short benefit or offer line
([HubSpot](https://blog.hubspot.com/marketing/facebook-text-overlay),
[Madgicx](https://madgicx.com/blog/meta-ad-creative-best-practices)). So the
kit needs **headline raw material** (value prop, proof points, offer), not
long brand essays. Voice shapes how that line is written.

**Placement constraints.** Story/interstitial UI covers roughly the top 14%
and bottom 20-35% of a 9:16 frame; keep logo, headline and CTA out of those
bands ([Billo](https://billo.app/blog/meta-ads-safe-zones),
[Madgicx](https://madgicx.com/answers/meta-ad-creative-safe-zone); figures
vary by source). Not a kit field, but it decides where kit elements go.

**Model failure modes decide how fields are used.** Diffusion models
routinely garble text and wordmarks; the common workflow is to generate the
scene and **overlay the real logo and typeset copy**
([Picsart](https://picsart.com/tutorials/how-to-generate-ai-images-with-readable-text-and-logos/),
[CapCut guide](https://www.capcut.com/create/brand-consistency-in-ai-design)).
No source tested hex-code prompt adherence; treat "colors via prompt" as
approximate and verify in S2. Even Meta's own branded generation is
criticised for ignoring fonts and layout rules
([Celtra, vendor](https://celtra.com/blog/why-brands-need-more-than-metas-built-in-ai-for-facebook-ads/)).

### Verdict per field

| Field | Effect on our ad | Why |
|---|---|---|
| Product images + details | **Highest** | The brief requires the real product; not a kit field (lives on `products`) |
| Logo | **High** | Fastest brand cue; must be pixel-exact, so composited |
| Value prop / proof points | **High** | Source of the headline; one idea per ad |
| Current offer | **High when present** | Strongest CTA/headline lever; wrong offer is a real-world liability |
| Audience | **Medium-high** | Picks the angle (gift vs. self, protection vs. style) and scene |
| Primary/accent colors (2-3) | **Medium** | Backgrounds, CTA button, overlays; consistency more than recognition |
| Voice / tone | **Medium** | Changes headline wording and CTA phrasing |
| Imagery style | **Medium** | Steers generated scene (studio vs. lifestyle, mood) |
| Banned words / claims | **Low effect, high risk** | Prevents unusable ads (e.g. "unbreakable") |
| Fonts | **Low**, **medium if we typeset** | Models can't reliably render a named font; only matters if we draw text |
| Slogan | Low-medium | Useful optional line; often absent |
| Semantic/UI colors, spacing, components, layout, animations | **None** | Web UI data; ignore |

## 3. Proposed minimum schema

Legend: **S** = scrape, **I** = infer (LLM/vision over scraped content),
**A** = ask the user. Every inferred field is shown to the user for a single
confirm/edit step; "ask" means we can't fill it at all without them.

| Field | Type | Example (made-up values, NOT scraped from loopycases) | Source | Reason |
|---|---|---|---|---|
| `name` | string | "Loopy Cases" | S | og:site_name / Firecrawl `brandName` / Shopify shop name; reliable |
| `domain` | string | "loopycases.com" | S | From the input URL |
| `logo` | `{url, kind: 'wordmark'\|'mark', on: 'light'\|'dark', width, height}` | `{url: ".../logo.png", kind: "wordmark", on: "light"}` | S, A fallback | Firecrawl `logo`/`images.logo`, Shopify `brand.logo`. Can be an inline SVG `data:` URI or a wrong image; if missing or under ~200px wide, ask for an upload. Composited, never generated |
| `colors` | `{primary, accent, background, text}` hex | `{primary: "#FF5DA2", accent: "#1A1A1A", background: "#FFFFFF", text: "#111111"}` | S, then I | Scrape candidates (Firecrawl `colors`, Shopify `brand.colors`); infer roles, since sites often report link-blue or white as "primary". Cap at 4 |
| `fonts` | `{heading?, body?}` family names | `{heading: "Poppins"}` | S | Free with Firecrawl. Only used if we render text ourselves; else stored for later |
| `one_liner` | string ≤ 120 chars | "Phone cases with a built-in loop so you never drop your phone" | I | From homepage hero, meta description, Shopify `shortDescription`; LLM condenses |
| `proof_points` | string[] (≤ 5) | ["Built-in finger loop", "MagSafe compatible", "Free US shipping"] | S + I | Scrape claims from homepage/PDP (shipping, warranty, review count); LLM keeps the concrete ones. Headline material |
| `audience` | `{summary, segments: string[]}` | `{summary: "Young, style-conscious phone users", segments: ["gift buyers", "clumsy droppers"]}` | I | Nobody writes this on their site; infer from copy, products, imagery, price. Confirm, since it picks the angle |
| `voice` | `{adjectives: string[3], sample_lines: string[], avoid: string[]}` | `{adjectives: ["playful", "bold", "casual"], sample_lines: ["Hold on tight"], avoid: []}` | I (+ A for `avoid`) | Infer from site copy; sample lines are real quotes so the model imitates actual style. `avoid` is the user's banned words/claims |
| `imagery_style` | string | "Bright pastel lifestyle shots, hands holding phone, clean studio backgrounds" | I | Vision model over homepage and product images. Steers generated scenes |
| `offer` | `{text, code?, ends_at?}` \| null | `{text: "20% off bundles", code: "LOOP20"}` | A | Time-sensitive and a promise to customers; scraped banners may be stale. Optional, default none |
| `slogan` | string \| null | null | S | Shopify `brand.slogan` if public; skip otherwise |
| `default_cta` | string | "Shop now" | I | Pick from voice; user can change per ad |
| `provenance` | map field → `'scraped'\|'inferred'\|'user'` + source URL | `{colors: "scraped"}` | system | Lets the UI highlight what to check, and lets user edits win over re-scrapes |

Deliberately **left out**: secondary/semantic colors, spacing, components,
layout, animations, typography scale, competitors, mission/values, long brand
story. They don't change a single 9:16 image. Products, campaigns and ads are
separate tables, not kit fields.

### Why this scrape / infer / ask split

- **Scrape** what is literally on the page and verifiable (name, logo,
  colors, fonts, factual claims). Cheap, and wrong values are visible at a
  glance in the confirm step.
- **Infer** interpretation (value prop, audience, voice, imagery style).
  Asking a marketer to write these from scratch is the friction the product
  is meant to remove; editing a good draft is fast. Pomelli and AdCreative
  both take this "extract then let the user edit" route.
- **Ask** only for things the site can't tell us or where a wrong guess costs
  money or trust: the current offer and banned claims. Plus a logo upload
  when scraping fails, so a bad logo never blocks generation silently.

This gives a natural human-in-the-loop pause the brief requires: after
research, show the kit with inferred fields flagged, ask "any offer to
feature?", and continue on confirm. Whether that pause is blocking or
skippable is a product decision for D1 (#10).

## 4. Open questions for D1 / S1 / S2

1. **Who renders text and logo?** Model-rendered headline (simpler, risk of
   typos) vs. overlay we typeset (legible, uses `fonts`), or model + verify.
   Logo should be composited either way. (D1, S2)
2. **Are colors-by-prompt good enough?** S2 ablation: same product, with and
   without kit colors in the prompt; check hex drift.
3. **What's actually scrapeable on loopycases?** Firecrawl `branding` vs.
   Shopify `Shop.brand` (needs Storefront token?) vs. HTML meta. (S1)
4. **Confirm step: blocking or skippable?** Recommend blocking but one screen,
   prefilled, with only `offer` as an empty field.

## Sources

- Firecrawl scrape docs, branding format: https://docs.firecrawl.dev/features/scrape
- Firecrawl Branding Format v2 blog: https://www.firecrawl.dev/blog/branding-format-v2
- Shopify Storefront API `Brand`: https://shopify.dev/docs/api/storefront/latest/objects/brand
- Canva Brand Kit best practices: https://www.canva.com/help/brand-kit-best-practices/
- Google Pomelli announcement: https://blog.google/innovation-and-ai/models-and-research/google-labs/pomelli/
- Pomelli setup guide (third party): https://www.mindstudio.ai/blog/google-pomelli-business-dna-setup-guide
- Meta Advantage+ branding (Jon Loomer): https://www.jonloomer.com/define-branding-in-ads-manager/
- Meta gen-AI branding announcement (Search Engine Land): https://searchengineland.com/meta-generative-ai-tools-automated-video-branding-creative-ads-457221
- Meta restrict terms (MediaPost): https://www.mediapost.com/publications/article/408674/meta-allows-advertisers-to-restrict-terms-from-ai-.html
- AdCreative.ai brand setup (Semrush KB): https://www.semrush.com/kb/1424-adcreative-ai
- Nielsen creative effectiveness: https://www.nielsen.com/insights/2017/when-it-comes-to-advertising-effectiveness-what-is-key/
- MarketingCharts on Nielsen: https://www.marketingcharts.com/television-80662
- Kantar Super Bowl 2026 study: https://www.kantar.com/north-america/company-news/kantar-super-bowl-ad-study-15-second-ads-match-30-second-spots
- Kantar on slogans: https://www.kantar.com/inspiration/advertising-media/long-live-slogans-why-a-slogan-revival-on-the-way
- Ipsos x JKR distinctiveness (Campaign Asia): https://www.campaignasia.com/article/jkr-x-ipsos-85-of-marketing-spending-on-brand-assets-are-not-distinctive/485599
- Marketing Week on the same study: https://marketingweek.com/15-brand-assets-truly-distinctive-finds-research
- Bournemouth distinctive assets manuscript: https://eprints.bournemouth.ac.uk/38862/1/Revised%20Manuscript%20-%20Clean%20Copy.pdf
- HubSpot on text overlays: https://blog.hubspot.com/marketing/facebook-text-overlay
- Madgicx creative best practices: https://madgicx.com/blog/meta-ad-creative-best-practices
- Safe zones (Billo): https://billo.app/blog/meta-ads-safe-zones
- Safe zones (Madgicx): https://madgicx.com/answers/meta-ad-creative-safe-zone
- Text and logos in AI images (Picsart): https://picsart.com/tutorials/how-to-generate-ai-images-with-readable-text-and-logos/
- Brand consistency in AI design (CapCut): https://www.capcut.com/create/brand-consistency-in-ai-design
- Celtra on Meta AI limits (vendor): https://celtra.com/blog/why-brands-need-more-than-metas-built-in-ai-for-facebook-ads/

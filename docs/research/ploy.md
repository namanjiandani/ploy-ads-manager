# R1: Ploy (ploy.ai)

Issue #6. Desk research from live pages, read 2026-12-04. Every claim links to its source.

## What Ploy is

- An "all-in-one marketing platform built around your website", where agents run the operational side of growth channels (pages, copy, campaigns, optimisation, CRM sync) "continuously, in the background". GA and a $27M seed (First Round, Y Combinator) announced 2026-06-15; CEO Bryant Chou co-founded Webflow and was its CTO. [Funding post](https://ploy.ai/blog/ploy-raises-27m)
- Three engines: **Web** (site builder, landing pages, analytics), **Grow** (visitor de-anonymisation, outreach, CRM), **Ads** ("Ad library intelligence", "Automated ad creative at scale", impression-to-close attribution, "Meta campaign management"). The pitch is that the three "act on what the others find". [Homepage](https://ploy.ai/)
- Interaction model: one chat per goal with "Ploy's Agent", which dispatches specialist agents (design, code, research, copy). Reusable workflows are **Ploybooks**, run on demand or on a schedule. Brand = design system + logo + company info, extracted from a live site or Figma. Generated images land in a workspace **Assets** library. [Core concepts](https://docs.ploy.ai/core-concepts), [Assets](https://docs.ploy.ai/assets)
- Onboarding starts from a URL: "Paste your URL", then "Approve the plan... Nothing changes until you say so"; Ploy claims to "slurp your whole site in 60 seconds". [Homepage](https://ploy.ai/) The slurp is a "deterministic (no-AI) pass" that pulls "structure, identity, design tokens". [Pricing](https://ploy.ai/pricing)
- Pricing is credits-based: Free ($0), Starter ($50/mo), Pro ($300/mo), Enterprise. Image generation draws from the same credit balance. Ad integrations need Pro. [Pricing](https://ploy.ai/pricing) The Meta Ads integration itself is listed on all plans; Google Ads and Reddit Ads are Pro+. [Integrations](https://docs.ploy.ai/integrations)

## Who it serves

- Named segments: founders and early-stage operators, agencies, and marketing teams. [Funding post](https://ploy.ai/blog/ploy-raises-27m) The site's "Who's Ploy for?" section lists Enterprise, Agencies and Startups. [Homepage](https://ploy.ai/)
- Logos are mostly B2B software (Clay, Hex, Together AI, Banyan Software, Attention). [Homepage](https://ploy.ai/) Hero use cases are B2B: ABM pages for Hex, programmatic SEO for Clay. [Funding post](https://ploy.ai/blog/ploy-raises-27m)
- Ecommerce is a supported but secondary case: a Shopify integration builds campaign pages linked to a Shopify store, or puts a Shopify cart on a Ploy page, and the agent can create products and "Replace product photos" when given access. [Shopify docs](https://docs.ploy.ai/integrations/shopify) Klaviyo, Square and Stripe are also in the catalog. [Integrations](https://docs.ploy.ai/integrations)
- Inference: an ecommerce image-ad feature extends Ploy toward a segment it touches (Shopify) but doesn't yet lead with. Our user (a marketer at a store, per the brief) is close to Ploy's "founder wearing every hat" persona: knows the product, lacks design bandwidth.

## Voice and visual tone

- **Copy:** short, confident, slightly cheeky declaratives in all caps: "YOUR WEBSITE SHOULD BE WORKING HARDER THAN YOU ARE.", "YOU SLEPT 8 HOURS. PLOY DIDN'T.", "STOP MAINTAINING YOUR WEBSITE." Recurring ideas: autopilot, an employee that never sleeps, agents that "act", not just report. [Homepage](https://ploy.ai/)
- **But careful about trust:** Ploybook descriptions stress "real assets", "honest tradeoffs", "sourced" claims, and review before sending ("staggered for review before a single send"). [Homepage](https://ploy.ai/) Publishing is gated: "Ploy's Agent publishes only with your OK." [Shopify docs](https://docs.ploy.ai/integrations/shopify)
- **Visuals (observed on the homepage):** near-white background `rgb(244,244,244)` with near-black text `rgb(33,33,33)`; headlines in a heavy condensed display face (FK Screamer, 700); body in Geist; black pill buttons; braille-dot glyphs as icons; mostly monochrome with photographic imagery. Read via computed styles on [ploy.ai](https://ploy.ai/).
- **How they want users to prompt:** "Be specific and scoped", "Reference real examples", "Iterate in layers, one goal per chat", "ask for options ('give me 2 headline variants') instead of re-rolling the whole thing", and change the design system rather than one-off hex codes. [Tips & tricks](https://docs.ploy.ai/tips-and-tricks)

## Where an image-ad feature sits

- It is the **Ads engine's** "Automated ad creative at scale". [Homepage](https://ploy.ai/) A close existing analogue is the **Social Ad Asset Generation** Ploybook: it studies a reference ad, builds a "fixed-size composition" with "your real logo, fonts, imagery, and colors", checks the render against the reference and fixes "composition or brand mismatches", then exports "feed or story sizes" with variants to Assets. [Ploybook](https://ploy.ai/ploybooks/social-ad-asset-generation)
- Downstream: Meta campaign management and attribution of ads to pipeline. [Homepage](https://ploy.ai/), [Ad Campaign ROI Report](https://ploy.ai/ploybooks/ad-campaign-roi-report)

## Implications for this feature (proposals, for #10 / #4)

1. **URL in, agent does the work, user approves.** Mirror Ploy's onboarding ("paste URL, approve the plan, nothing changes until you say so"). Natural human-in-the-loop pause: confirm the extracted brand kit and chosen products before generating.
2. **Brand kit = Ploy's "Brand".** Store it as tokens (colors, fonts, logo, voice) and let feedback change the kit, not just one ad, matching "change the design system, not individual pages".
3. **Real assets, verified.** Use the store's real product photos and logo, and add a check step (product looks like the real one, text legible), like the Ploybook's review-and-refine phase.
4. **Variants and scoped iteration.** Default to a few variants per concept; feedback edits one thing per turn ("new headline", "warmer background") instead of re-rolling everything.
5. **Chat + artifacts layout.** Chat with the agent on one side, ads as reviewable artifacts on the other; approved ads land in an asset library with status.
6. **Copy tone.** UI copy short, direct, a little bold; ad copy follows the *store's* voice, not Ploy's. Avoid hype claims the store can't back ("sourced", "honest" is part of Ploy's posture).
7. **Visual tone of our app.** Light, near-monochrome UI with one heavy display face for headings would feel at home in Ploy without copying its marks; let the ads carry the colour.
8. **Credits-aware.** Generation costs credits in Ploy; showing rough cost or counting generations is consistent with how Ploy talks about spend.

## Open questions

- No public docs page for the Ads engine was found (docs nav has no Ads section as of 2026-12-04), so how Ploy currently generates and hands off ad creative beyond the Ploybook above is unknown.
- Whether Ploy wants to lead with ecommerce is not stated anywhere public; treat that as a question for the note, not a fact.
- Brand assets (logo, FK Screamer) are Ploy's; we should not reuse them in our app.

# Submission note: draft of the product decisions and the reasons behind them.

- Architecture diagram (Excalidraw): [PNG](architecture.png), editable scene [architecture.excalidraw](architecture.excalidraw) (open it at excalidraw.com; the PNG also carries the scene, so it can be dropped back into Excalidraw)
- Wireframes and system diagrams for the whole v1 flow: [Ads Manager Wireframes](https://claude.ai/artifact/YZgghX2e62uHREuSX2pVA4) (Claude artifact, 2026-12-05; needs claude.ai sign-in)

## Text models: one per job
Brand research, brief writing and chat are different jobs, so each uses a different model:
- **Brand research**: a flagship (Claude Fable). It runs once per brand, and it was best at telling the brand apart from whatever promotion was on the site that day. That matters because every later ad builds on the brand kit. A bake-off on the research eval (5 real stores frozen in time plus a planted prompt injection, 3 runs each) kept it: Fable passed every check and scored highest against hand-written brand summaries (0.91). Sonnet 5.5 came close (0.88) at a fifth of the cost, GPT-6.2 Astra scored 0.81, and GPT-6 Luna 0.75, with one call that hung. Fable is also the slowest (about 45 s) and costs about 23 cents a call, which is fine for something that runs once per brand.
- **Briefs**: Claude Sonnet 5.5, falling back to GPT-6.2 Astra. In blind pairs the owner preferred Sonnet's headlines over Astra's 3 to 0 (one tie); Sonnet is also faster. Astra passed every code check with no timeouts, so it's the fallback.
- **Chat**: Claude Haiku 5.5, with GPT-6 Luna as its fallback. In a bake-off on the agent eval (342 chat turns per model), Haiku passed every turn; Luna passed 98.5% at a similar speed and lower cost. Sonnet 5.5 cost about 17 times as much and scored lower, because it can't be made to call a specific tool, which the app relies on to keep the steps in order. Gemini 3.5 Flash-Lite scored 81%.
- **Fallback**: a model from a different provider, used when a primary one is rate-limited. Research falls back to GPT-6.2 Astra, the best non-Anthropic model in its bake-off; briefs fall back to GPT-6.2 Astra; the other text calls fall back to GPT-6 Luna.

All six models we tested were reliable on structure and tool use, and none invented claims. So we chose on judgment, variety, speed and cost. Each model is a one-line config change, and copy quality will be re-tested against the app's real prompts.

## Image ads: the model draws the text, code checks it
The brief asks for the headline and call to action "rendered inside the image". We tested three ways to do that across six image models:
- the model draws the text
- the model leaves space and code adds the text
- code puts text on top of an ordinary image

The models spelled the copy exactly in every one of 60 images. They often failed to leave clean space, and sometimes faked it with a pasted band.

So the model draws the text. After every image we read the text back with a vision model, and check it is exact and sits where it should. If not, we retry.

**Where the ad runs is a choice.** Creating an ad asks "Where it runs": **Website** (the default) or **Instagram**. A website ad is a studio-grade 9:16 display ad for the brand's own product and landing pages: a clean editorial layout with the headline at the top, the product large in the middle and the price and button at the bottom, all inside a clean 6% margin. An Instagram ad keeps text clear of what Stories and Reels cover: the top bar, the bottom buttons and the side buttons. The text check, the warnings and the review overlay follow the choice, so a website ad never warns about Instagram.

Models:
- **New ads**: GPT Image 2.6 Sunburst. It always got the text and the product right.
- **Edits**: the same model that made the ad. Sunburst's own edits changed only what was asked. We then tested Nano Banana editing Sunburst's ads: it got the text right, but on one of two edits it first moved the button out of the margin and needed the retry, so edits still don't switch models.
- **Text check**: Claude Sonnet 5.5. Cheaper readers (Haiku, Luna) agreed with it on good ads, and Haiku briefly replaced it at a twelfth of the cost. Then we tested 26 ads with deliberate mistakes: Sonnet caught all 26, while Haiku and Luna each "read" one misspelled headline as the right word ("momings" as "mornings"). A silently passed typo is the failure this check exists for, so Sonnet reads the text, at about 0.7 cents a check.
- **No model picker.** The marketer judges ads, not models. A faster draft model (Flux, 5 seconds and 2 cents) is set up but not used, because it often put text where Instagram's buttons cover it.

Each model is a config change. Taste gets re-tested once the real prompts exist.

**We tried art direction and kept it out.** A planning step that picks a shot type for each ad (lifestyle, close-up, flat lay, colour block) before drawing it sounded like an easy win for variety. In a blind test I preferred the plain prompt 16 to 7: it looked cleaner and more professional, and kept the product in focus. Art direction only won on lifestyle shots for problem-solution ads, and two of its wide lifestyle shots pushed the button out of the margin. So ads use the plain prompt; a narrower version is the next thing to try.

**Where this is going: the model makes the photo, code designs the ad.** The text was right, but the ads still looked AI-made: every one used the same centred layout and a generic font, there was no logo, the scenes were stock clichés, and the product was redrawn rather than photographed. A marketer wouldn't run them. So we're changing who does what:
- The image model makes only the photo, with no text in it.
- The real product photo is cut out, placed in the scene and relit, so its details are the real ones.
- Code sets the headline, price, button and logo in the brand's own font, so the text is always exact and editing it is instant.
- The brief writer picks one of 6-8 ad formats per brief (a colour panel, a review card, feature callouts and so on), so a set reads like a campaign rather than nine copies of one layout.

We rejected this hybrid at first because models don't leave clean space. Formats that bring their own space (a colour panel, a scrim, a card) fix that. A blind side-by-side test against today's ads decides whether it ships. The handoff stays a 9:16 image.

## Research: Shopify for facts, Firecrawl for the brand
v1 supports Shopify stores, as the brief allows. Every Shopify store exposes its whole catalog at public URLs: exact prices, sale prices, variants, stock and every product photo, free and in about a second. Firecrawl renders the site, so it sees the colours and fonts the brand actually uses, and it reads the voice, value proposition and product copy. Its product extraction gave different prices and variants on two runs of the same page, so we don't use it for facts an ad states. A store that isn't on Shopify gets a clear message. Supporting other stores is a fallback we can add behind the same interface.

## Brand kit: scrape, infer, ask
- **Scraped**: name, logo, colours, fonts, concrete proof points (review count, warranty).
- **Inferred**: the one-liner, audience, voice, imagery style and default call to action. A marketer would rather edit a good draft than write these from scratch.
- **Asked**: the current offer (it's a promise to customers and changes often, so it belongs to the campaign, not the brand), words or claims to avoid, and a logo if we can't find a good one.

The agent stops once, on one prefilled screen, until the user confirms the kit. Inferred fields are flagged. This matters: on Loopy the holiday campaign leaked into the inferred voice and audience, and a wrong kit would spoil every ad after it. Each field remembers where it came from, so a re-scrape never overwrites the user's edits.

v1 ads carry no logo. Meta already shows the brand's name and avatar above every ad. The model draws the layout, so a logo added by code risks looking pasted on.

## Generating: three ads, three angles, briefs first
Each run makes three ads per product, each built on a different selling angle (the offer, a problem it solves, social proof, lifestyle, a gift, a feature). The agent only picks angles the brand can back: no offer ad unless the user gave an offer. Before any image is made, the user sees the three briefs (angle, headline, call to action, scene) and can edit them or ask for more or fewer. That is the second pause, and it catches a wrong angle before it costs an image. Edits save as you type, and Generate approves the briefs exactly as you left them. Every field looks like text you can click into, not like a control: the call to action used to be drawn as the ad's dark pill button, and the owner didn't realise it could be typed in, so it is now a plain field with a small pill preview beside it. "Add angle" has the model write one more brief for an angle you pick, checked like the others, rather than handing you an empty card to fill in. Prices are never written by the model: the price line comes straight from Shopify, and the brief only decides whether to show it.

While the briefs are being written, progress shows in one place: placeholder cards shaped like the briefs to come. The run's chat appears once there are briefs to talk about, since there is nothing to say to it before then.

Briefs are written for 9:16 product ads on the brand's own site (product, collection and landing pages), not for social feeds, so the copy aims at a shopper who is already there. We measure brief quality with a local eval of 29 frozen cases from five real stores. Its judge is a model from a different family than every model we compare, briefed as a DTC creative director. Before trusting it, the owner labelled 15 blind pairs. The judge agreed with them only 40 % of the time at best (target 85 %): it liked dense or poetic lines, while the owner picked short, warm, concrete ones. So the owner's picks decided the model and the copy rules instead: witty two-beat headlines, proof stated plainly, no AI clichés or mood poetry.

Why not 20? Reviewing 20 ads is triage, not steering. Three ads that each make a different argument are more useful to a marketer than many that only look different.

Images take about 30 seconds each, so they run in the background, one job per ad. Each card shows its own progress, the page survives a reload, and if one ad fails it gets its own retry button while the others finish.

## Feedback changes the next ad, not just this one
The agent reads each piece of feedback and decides what it needs:
- **A small fix** (new headline, warmer light) is an edit of the current image by the model that made it, so it still looks like the same ad.
- **A new idea** ("show it in use", "lead with the sale") rewrites that ad's brief and generates fresh.

Every version is kept, so the user can always go back. When feedback is a rule rather than a fix ("never say 'grip'"), the agent offers to save it to the brand kit. Once the user agrees, every later brief and image follows it.

## Products and campaigns: the agent suggests, the user steers
Loopy sells 238 products, so an empty product picker is a chore. Research suggests three, each with a one-line reason (on sale, a bestseller, new this month). They appear on the same screen as the brand kit, where the user can swap, add or remove them before anything is generated.

A campaign is a named run with an optional goal and offer: "Loopy · December, holiday gifting, 20% off bundles". Offers and goals end, like campaigns do, so they live on the campaign rather than the brand. A brand can have many campaigns, and a rule can apply brand-wide or to one campaign only.

A new campaign skips the brand (it's already confirmed) and suggests products the last campaign didn't use, because a second campaign on the same three products is rarely what a marketer wants. A switcher at the top of the ads panel moves between campaigns, and the open one is in the URL so a reload or a shared link lands on it.

## Looks like it belongs in Ploy
The app borrows Ploy's look, not its brand:
- **Colours.** A light grey page, white cards and near-black text. The app chrome stays monochrome, so the ads carry the colour.
- **Buttons.** Pill buttons appear only on the step that moves you forward: confirm the brand, generate, approve.
- **Display font.** One heavy condensed face (Archivo) for the big headlines on the home page and in empty states. It gives Ploy's feel without using Ploy's own font.
- **A first page that reads like a Ploy product.** A new visitor lands on a page laid out like Ploy's own feature pages: a big hero with the URL box, Ploy's scroll-fill line ("The first ad is the starting line, not the finish.") over Ploy's balloon, how it works in five steps, a strip of real ads made in the app, who it's for, and an FAQ. It pitches the tool as if it were already part of Ploy, and every claim on it is something the app does today. Returning users skip it and see their brands.
- **Badges.** Small pastel badges say where each brand fact came from (scraped, inferred, yours, missing) and what state each ad is in.

When you review an ad, you can see where text is safe. A website ad shows **Margins**, the clean 6% frame. An Instagram ad shows:
- **Safe area**: the exact band where text is safe. It also keeps text out of the corner where Reels put their like, comment and share buttons.
- **Story preview**: a simple mock-up of a Story or Reel with the brand name, "Sponsored", a button and the side icons, so you see roughly what a customer will see.

Margins and Safe area turn on by themselves when the text check flags something.

## Approve means "ready to run"
No tool we studied had an approval state; they stop at download. Here, approving an ad locks the version that was approved, so nothing changes it by accident, and approved ads can be downloaded as full-size PNGs, one at a time or as a zip of the campaign. The agent can't approve anything. That is the marketer's call.

## Every visitor gets their own workspace
There is no login screen. The first visit quietly creates an anonymous account, so two people trying the demo never see or change each other's brands. Because anyone can generate images, each visitor is capped at 60 images a day.

For now, that is switched off: every visitor is signed in, on the server, as one shared demo user, so any browser opens the same brands and ads. That makes the demo easy to pass around and test from several browsers. The cost is no privacy between visitors, and the 60 images a day is one cap for everyone. Per-visitor workspaces and Save your work come back by removing two settings.

## Failures end in a button, not a dead end
Each ad renders on its own, so one failure never blocks the batch. When the main image model refuses a brief or is overloaded, the ad is tried once on a second model, and is checked the same way. If that also fails, the card says why in plain words and offers Retry or Rewrite brief. Edits never switch models, because an edit must still look like the same ad; a failed edit keeps the current image. If research can't read the site's styling, it carries on from Shopify data and asks the user to pick colours. If a job is lost (a crash or a deploy mid-run), the card turns into a failed card with Retry within about five minutes instead of spinning forever. The same goes for runs: one that stops writing briefs opens with Retry, and one whose first message never went out (a double click, a tab closed right away) is quietly cancelled after a minute rather than showing "Writing briefs…" forever. Write briefs can't make two runs from one double click, and every "Writing briefs…" row opens its run.

## Brands, campaigns and approved ads (R7)
Research: [organization-ux.md](research/organization-ux.md).
- **The brand is the home of everything.** Its card on Home starts a new campaign. Inside a brand, three tabs sit next to the chat: Campaigns, Approved (approved ads from every campaign) and Brand kit. Approved ads and the kit used to be reachable only from inside a campaign.
- **The brand kit is approved once.** After that, a new campaign goes straight to products and offer. One line says which kit it uses, with an Edit link. Before this, the new-campaign screen led with the brand summary, so it felt like redoing the brand step every time.
- **The kit stays in view without getting in the way.** A chip in the brand header (logo, name, colours) opens the kit. The new-campaign screen just says which kit it uses.
- **Editing the kit never rewrites history.** Approved ads stay exactly as approved. Ready ads made with the old kit get a label and a one-click offer to regenerate. A timestamp is enough to tell old from new, because every image already stores the prompt that made it.
- **No per-campaign overrides yet.** A campaign that needs a different tone gets a note scoped to that campaign ("for this campaign, more playful"), so the brand kit stays one thing.
- **Prices stay current, research stays a one-off.** Starting a campaign quietly re-reads the Shopify catalog if it's more than a day old, which is free. Re-reading the brand from the website costs real money, so it only happens when you ask, and you approve each change.
- **One place for everything approved.** The Approved tab collects approved ads from every campaign of a brand, with filters, zip download and a way back into chat to iterate. Each campaign still has its own Approved filter.
- **"Approved" means one thing per object.** The brand kit is draft or approved. An ad is approved when a version is locked. A campaign can be archived to tidy the list. Before, "kit approved" was guessed from whether research had finished.
- **The code decides when to show the brand step, not the AI.** The agent knows whether the kit is approved. Whether setup shows the brand step comes from the kit's saved state, so a misread chat message can't reopen it. The agent never changes the kit itself.
- **Your workspace can follow you.** The app still opens with no login screen. "Save your work" adds an email and password, and signing in with them opens the same brands, kits and ads in any browser. It's a password, not an emailed link, because sending email needs a mail provider and a domain, which a demo doesn't need. The trade-off: the email isn't verified and there's no password reset yet. Without it, a new browser was a new anonymous visitor who had to research and approve the brand all over again.
- **What we cut:** per-campaign overrides, kit version history, a library across brands, teams, and a research cache shared between visitors.

## Reviewing a campaign (R8)
Research: [campaign-flow-ux.md](research/campaign-flow-ux.md).
- **Every ad gets a yes or a no.** Approve and Reject sit on each card. Rejected ads disappear from the campaign and the downloads but can be restored at any time. Before, an ad you didn't want looked the same as one you hadn't seen.
- **The campaign opens on what's left.** "To review" is the default view, with "4 of 9 reviewed" at the top. Reviewing many images works like culling photos: a key approves or rejects and jumps to the next one.
- **One click for the leftovers.** Once you've approved what you want, "Reject the rest" clears the remainder, with Undo instead of an "are you sure?".
- **Products can leave a campaign.** Removing one keeps its approved ads and rejects the others, and it can be undone.
- **Campaigns finish.** A campaign is done when nothing is left to review and something is approved. It then shows a summary with the download.
- **The download is ready to hand off.** One folder per product and a spreadsheet with each ad's headline, button text, offer and product link.
- **Saying no can lead to a better one.** Rejecting offers "Make another", which goes through the same brief check as everything else, so nothing is paid for without a click.
- **What we left out:** kanban boards, ratings, multi-person approval and permanent delete.


## Campaign products (R9)
Research: [campaign-products.md](research/campaign-products.md).
- **Say what you're promoting, or let us pick.** If you name a product in chat, the new campaign starts with exactly that product. Otherwise the products start empty, with "What are you promoting?" and a "Suggest products for me" button that picks three with reasons. We used to preselect three. That suited someone who wanted ads for anything, but made someone launching one product undo our picks, and no research said three was right.
- **Find products your way.** Search when you know the name; browse a grid with filters (on sale, new, bestsellers, type) when you don't. One card per product, never one per colour or size.
- **Products that can't make a good ad are handled, not hidden.** Gift cards don't appear. Sold-out and photo-less products show why they can't be picked, and a small photo gets a warning.
- **Big campaigns ask first.** Up to 10 products. Briefs are cheap text, so they always come first. Above 12 ads, Generate says how many, what it costs and how much of today's limit it uses.
- **Three ideas per product, really different.** Each on its own angle, with scenes in different settings. You can rewrite one, change its photo or write your own.
- **Add a product later.** Adding a product writes briefs for just that product and adds its ads to the campaign; nothing else changes.

## Brand → Product → Ad (R10)
Design: [brand-product-ad.md](research/brand-product-ad.md). This replaces the campaign model described in R7–R9 above.
- **Campaigns got in the way of the actual job.** Making on-brand ads for a product meant going brand → campaign → products → ads, and naming, switching and finishing campaigns. Now you approve the brand kit once, land on your products, open one and click Create ad.
- **The agent sits where the work is, not in a side pane.** The screens already walk you through each step, so a chat that tried to do everything was rarely used. Now each Create ad has its own agent session beside the briefs ("make the gift one punchier"), and each ad has its own in its detail view ("warmer light"). The agent still writes the briefs, routes feedback to an edit or a new image, and pauses for your Generate.
- **Reuse a setup instead of a campaign.** Anything you set up for one product (an offer, a goal, angles, extra direction) can be saved as an artifact and applied to any other product in one click. That's the reusable part of a campaign; the brief's "persist campaigns" is met by saved artifacts plus a record of every run and its settings.
- **One product at a time.** Each Create ad is for one product and always starts in the composer, so you set the goal, offer and number of ads before any brief is written. We tried selecting several products at once, but that skipped the composer and wrote briefs on default settings. Want ads for more products? Come back and click Create ad on the next one; a saved artifact makes that one click. Several runs can still wait for review at the same time.
- **The products grid tells you where things stand.** Each card shows pills for approved ads, ads to review (click to jump to them) and anything still being written or drawn. Every card has Create ad. Sold-out products are hidden unless you ask for them, and you can sort by activity, what needs review, price or name.
- **Rules are brand-wide; direction for one batch lives on its artifact.** "Never say wild" applies everywhere; "warmer, festive" belongs to the holiday artifact.
- **Making an ad gets its own screen.** Create ad opens a full-page view for that run: set it up, check the briefs with the agent, Generate. The product page stays a list of that product's ads, so a new draft never stacks on top of finished ones. Drafts you haven't generated yet are listed under "In progress" on the product page and on the Ads tab (handy when you've started several), counted apart from ads to review, since nothing has been drawn yet.
- **See the photos properly.** Wherever you pick a product photo (setting up an ad, on a brief, on a finished ad), it's the same picker: big, uncropped tiles and a large preview, then "Use this photo". The small cropped thumbnails we had made it hard to tell photos apart.
- **Pick the photo, and the scene follows.** Each brief shows the product photo its ad will be drawn from, large, and any of the product's photos can be picked. The scene is rewritten to fit the new photo (the person and the variant in it); the headline, CTA and angle stay. A finished ad can swap its photo too: that draws a new version from the same brief (one image of the day's limit), and the old version stays in the history to restore. A scene written for one photo and drawn from another gave ads that contradicted themselves, so the photo and the scene always change together.
- **After Generate you land where the new ads are.** Wherever you started the run from, Generate takes you to the Ads tab's To review, where its ads draw in at the top. Going back to the Products grid left you looking at something else while the ads you just asked for were being made. Discard still takes you back where you came from, since nothing was drawn.
- **What we cut:** the campaign switcher, archiving, the "done" summary, adding or removing products from a campaign, and asking one message to change many ads.
- **A brand can be deleted.** Brand kit tab → Delete brand. The confirm says how many ads (and approved ads) go with it; the images go too, so nothing is left behind in storage. It waits while an ad is still being drawn.
- **We can see what the agent was told and what it said.** Every model call is traced to Braintrust (text only, never the pictures), so a bad brief or a wrong tool call can be read back step by step instead of guessed at.
- **Each visitor gets their own workspace in production.** The shared demo workspace (one login everyone sees) is built and works locally, but production runs without its credentials for now, so a reviewer starts from a clean Home and adds a store.

## Campaigns, the way Pomelli does them (R11)
Design: [pomelli-teardown.md](research/pomelli-teardown.md), [features-to-keep.md](research/features-to-keep.md). This replaces the products screen and runs described in R10 above.

Google's Pomelli does the same job as this product, so we ran the same store through both apps. We draw ads faster (5 in 44 s against 6 in 86 s), but Pomelli feels faster: its first ads are waiting when the user leaves the brand screen, while ours are about 75 s of waiting away.

So campaigns come back, in Pomelli's form. We had removed them because they were something to set up and manage before making an ad. In this form the campaign is the idea: the agent proposes it, and its ads come with it.

One thing we don't copy: the agent chat beside the brand profile. The brand kit is edited directly.

What that means for the flow:
- **Ads are ready before the user asks.** Each brand gets 3 campaign ideas with 4 finished ads each, made while the user checks the brand. That costs about $0.70 a brand even if they leave. We accept it, because the wait after the brand screen was the biggest gap.
- **Fewer stops.** Confirming the brand is still a pause. A suggested idea opens straight to its ads, and only the user's own prompt gets a brief, one per campaign.
- **Text becomes its own layer, in a minimal version first.** Changing a headline shouldn't mean redrawing the picture (31 s today). We polish it once the new flow works.
- **What we keep.** The agent on each ad, approve and reject, and Ploy's own look.
- **No default button text on the brand.** A button belongs to an ad, not to a brand, so each ad gets its own and you can edit it.
- **Sources stay.** Voice lines and facts still show the sentence they came from. "Left out of your brand" now turns a promotion into a campaign.
- **Changing the brand is safe.** Headlines of ads you haven't approved are rewritten for free, with Undo. New pictures cost money, so we show the price and ask. Approved ads and words you typed never change.
- **The approved ad is one image.** The words are a layer while you edit and are drawn into the picture when you approve or download, which is what the assignment asks for.

**Making it feel quick (R12).** Every click changes the screen at once, and the saving happens behind it. Enter a store and the research checklist appears straight away, then stays until the brand is ready, so there is never an empty page. After the brand kit we ask one question, "What do you want to make?". You can start a campaign by picking a product and typing nothing; we suggest the idea and you check one short brief. We copied Pomelli's flow and pacing, and kept Ploy's look, a headline and button on every ad, and approve and reject.

## Product ads: templates, but finished ads (R13)
Pomelli's Photoshoot asks for a product and up to six templates and returns plain photos; turning one into an ad is another step. Our users came for ads, so each template gives a finished 9:16 ad with its own headline and button. Six templates are picked for them, so the shortest path is one product and one button. There is no brief to confirm, because the templates already say what each picture will show. We drew every template on real products before shipping it, since a template that leaves no room for a headline would fail every time it's used. One of them, In use, is offered but never suggested: in two blind tests the owner would run 7 of 18 of its ads, because many look staged, and two rewrites didn't fix that.

## Your photo: the brand's own shoot, as the ad
Brands on Shopify have already paid a photographer. So when a product has a photo with room for a headline, we offer it as it is and only add the words. We tested this blind before building it. Photos that fill the frame did about as well as drawn ads, and a photo with a coloured panel round it did badly, so we only offer the first kind. In five real stores that was 17 of 40 products, and for the rest the templates draw a picture as before. A model says what is in each photo; plain rules in code decide if it fits, so we can explain every yes and no.

## Your own campaign: say who it's for (#311)
We tested the prompt box with 13 realistic ideas. The best ads came from a customer and their moment ("commuters who are tired of dropping their phone"), so that is what the box now asks for, with examples to click. The test also showed three quieter failures that a better hint would only have exposed more: a sale never appeared on the ads, a named product was often missed, and remarks meant for the user ended up in the ad copy. Now the offer is printed on every ad by code, exactly as confirmed. The brief searches the whole catalog. If the store doesn't sell the product, the brief says so and leaves the choice to the user instead of quietly advertising something else.

## A dark theme
Ads are pictures, and a dark page lets them stand out. The theme borrows Pomelli's olive black and serif titles, and keeps Ploy's lime for the one button that matters on each screen. It follows the device by default, so nobody has to find a setting. The ads themselves never change with it: what you approve is what you download.

# R6: Ploy-native UI craft and split-pane UX

Issue #57. Research done 2026-12-06. It used three sources:
- live pages from Ploy, v0, Lovable, Bolt, Replit, Linear, Higgsfield, Google Pomelli, Meta, shadcn/ui and AI Elements;
- Ploy's own CSS bundle, fetched and grepped;
- a full run through our own app on `localhost` (loopycases.com: research, then setup, then briefs, then 3 generated ads, the drawer and the phone layout).

How to read it:
- **Observed** marks what a source or our running app actually shows.
- **Proposal** marks what we think we should do. Proposals only. Nothing here changes `spec.md` or `decisions.md`, and anything adopted goes through an eng issue that logs a decision.
- **Unverified** marks a claim that comes only from a search snippet or a third-party summary.

- Explainer: [UI Craft Research](https://claude.ai/artifact/93Jmm1qSnn4H5twGYq9JGF) (Claude artifact, 2026-12-06)
- Mocks: [UI Craft Before/After](https://claude.ai/artifact/Wy4e4DnW7e3TkyuS2fK83r) (Claude design canvas, 2026-12-06): low-fidelity before/after for home, workspace, research wait, setup, brief editor, ad states, drawer and phone

Related: [ploy.md](ploy.md) (R1, the Ploy aesthetic), [image-ad-ux.md](image-ad-ux.md) (R2, ad-tool UX), [safe-zones.md](safe-zones.md), [ad-anatomy.md](ad-anatomy.md).

---

## 0. Where the app stands today (observed, our build at `e77c9ce`)

E2-E7 have shipped, so this is a polish pass, not a greenfield design. The walkthrough ran in an 800 px-wide desktop pane and at a 375 px phone width.

**What already works**
- **The overall structure.** The 400 px chat, the work panel and the phone tabs all work. The research checklist explains itself well. The sticky Confirm and Generate footers keep the main action reachable.
- **The brief editor's totals bar.** It reads "3 ads · about 30 s · about $0.18", which matches Higgsfield's "total shown before the batch runs".
- **The safe-area view.** The overlay dims what lies outside a dashed band, which reads clearly, and it links to `/safe-area`.

**Friction we saw**

| # | Where | What we saw |
|---|---|---|
| A1 | Chat during research | The chat repeats the panel. One message lists every step with raw hex codes (`#8FE8B3 #8FE8B3 #FFFFFF #000000 · Exo2 / Roboto`), then a paragraph restates the products. Meanwhile the panel already shows the same checklist. |
| A2 | Research panel | A step's timer starts at "0 s" and there is no total elapsed time. "About a minute" is the only expectation the user is given. |
| A3 | Setup screen | One long column with 11 brand fields, five "Left out of your brand" items, and only then the products. The most important choice, the products, is about 5 screens down. Six fields have a full-width amber tint and one a pink tint, so the highlighting stops meaning anything. |
| A4 | Setup screen | At this pane width the product cards' square packshots take most of the screen height. |
| A5 | Brief editor | Each card is mostly the 400-700 character Scene textarea. Headlines (the thing to scan) are 14 px inputs, the same weight as everything else. |
| A6 | Ads grid | The "Drawing the ad · 0:03" label is left-aligned and wraps over two lines inside a 100 px card. The shimmer is a full-card `animate-pulse` with no hint of how long it usually takes. |
| A7 | Ads grid | The headline under each card repeats the headline that is already rendered large in the image. |
| A8 | Chat after Generate | The last message is "rendering on the right, about a minute each", and nothing in the chat says when all of them are ready. |
| A9 | Drawer | It is a modal `Dialog` up to `max-w-4xl` (896 px) wide (`ad-drawer.tsx`). So it overlaps the chat whenever the window is under about 1300 px wide, and its modal overlay dims and blocks the chat at any width. The spec puts it over the work panel (§1.1, §1.7). As a result, the agent's answer to "Send to the agent" arrives behind the overlay. |
| A10 | Drawer | **Approve** sits between the edit fields and Feedback, styled like a secondary button. Nothing visually says "this is the finish line". |
| A11 | Phone | The header wraps ("← Brands" splits over two lines and the brand name is cut off). The filter chips wrap to two rows. The Ads tab shows no badge when a pause is waiting there. |
| A12 | Everywhere | Pure white canvas, Geist only, default shadcn neutral tokens. It is clean but generic. Nothing reads as Ploy. |

---

## 1. Ploy-native visual direction

### 1.1 Observed: Ploy's tokens

All values come from `:root` in Ploy's production CSS bundle ([CSS](https://www.ploy.ai/_ploy_static/_astro/website-growth-scorecard-sprint-1x1.D--VZ5JV.css)) and from the markup of [ploy.ai](https://ploy.ai/), [/pricing](https://ploy.ai/pricing) and a [Ploybook page](https://www.ploy.ai/ploybooks/social-ad-asset-generation).

| Token | Value | Notes |
|---|---|---|
| Page background | `#f4f4f4` | `--ploy-background-primary` |
| Surface (cards) | `#fff` | White cards on a grey page |
| Text primary / secondary | `#212121` / `#555` | Tertiary text is `#212121` at about 68% |
| Border | `#e3e3e3`, subtle `#212121` at 8% | Most of the UI uses 1 px `primary/10` borders |
| Hover fill | `#212121` at 4% | |
| Primary button | `#212121` fill, white Geist 600, pill (`--radius-button: 100rem`), 46-48 px tall, `active:scale-[0.98]`, 200 ms | |
| Secondary button | White, `#212121` 15% border, pill | |
| Radius | `--radius .625rem`, card `.75rem` (12 px), input `.375rem` | The base radius is the same as shadcn's default |
| Shadow | Cards: `0 2px 8px #21212114`. Lifted: two layers, `0 4px 12px` plus `0 20px 44px` | Close to flat |
| Focus / selected ring | `0 0 0 3px bg, 0 0 0 5px #212121` | An offset black ring, not a blue glow |
| Display type | FK Screamer 700, uppercase, `leading-[0.86]`, 56-144 px | Marketing headers only |
| Working headings | Geist semibold, `tracking-[-0.04em] leading-[1.08]`, h2 36 px / h3 22 px / 16 px | Tight negative tracking is the signature |
| Eyebrow labels | `11px semibold uppercase tracking-[0.06em]`, 50% opacity | |
| Category pills | `rounded-[44px] px-3 py-2 text-sm font-semibold` with a pastel fill and dark "ink" text | Pastels: yellow `#fffa64`, pink `#ffb8fc`, blue `#c3dbff`, green `#d1f48c` |
| Loading | Animated braille-dot glyphs, no spinners | A recognisable Ploy motif |

- **App copy.** In-app labels are plain and calm. Agents have `@handles`. An activity-feed row reads "@grow drafted a new landing page variant … ready for review" ([homepage](https://ploy.ai/)).
- **Labels from the docs.** "Queued" sits above the composer, next to "Stop" and "Send" ([Ploy chat docs](https://docs.ploy.ai/ploy-chat)). Projects carry "Needs input", "Draft" and "Review and publish" labels, and "The tab icon animates while Ploy works" ([Projects](https://docs.ploy.ai/projects)).
- **No public screenshots.** None of these pages, nor any we could find elsewhere, shows Ploy's app itself. The layout above is read from the docs text only.

### 1.2 Observed: shadcn "nova" and our tokens

- **What nova is.** It is one of the five `shadcn create` styles, described as "Reduced padding and margins for compact layouts" ([changelog](https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create)). In our repo that means buttons are `h-8` (sm `h-7`, lg `h-9`) and inputs are `h-8` (`src/components/ui/button.tsx`, `input.tsx`).
- **What is still at the default.** `src/app/globals.css` has the stock neutral theme: white `--background`, `--foreground oklch(0.145 0 0)`, `--border oklch(0.922 0 0)`, `--radius .625rem`. `--font-heading` points at Geist ([theming docs](https://ui.shadcn.com/docs/theming)).
- **How to change it in Tailwind 4.** Change the `:root` variables. `@theme inline` already maps them to utilities, so every component picks the change up with no component edits.

### 1.3 Proposal: token changes (globals.css only)

The aim is "feels like it lives inside Ploy" without Ploy's marks (no FK Screamer, no braille glyphs, no logo).

| shadcn var | Today | Proposed | Why |
|---|---|---|---|
| `--background` | `oklch(1 0 0)` | `oklch(0.968 0 0)` (≈ `#f4f4f4`) | Ploy's grey page. White cards and white 9:16 ad edges then stand out from it. |
| `--card`, `--popover` | white | white (unchanged) | Ploy's surfaces are white |
| `--foreground` | `oklch(0.145 0 0)` | `oklch(0.247 0 0)` (≈ `#212121`) | Softer near-black, like Ploy's |
| `--primary` | `oklch(0.205 0 0)` | `oklch(0.247 0 0)` | Same ink as text |
| `--muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.45 0 0)` (≈ `#555`) | Ploy's secondary text has more contrast than shadcn's |
| `--border`, `--input` | `oklch(0.922 0 0)` | `oklch(0.917 0 0)` (≈ `#e3e3e3`) | Nearly the same. Use `border-foreground/10` for in-card dividers |
| `--ring` | `oklch(0.708 0 0)` | `oklch(0.247 0 0)` | Gives the black offset ring (`ring-2 ring-offset-2`) instead of a grey glow |
| new `--status-check` / `-ink` | n/a | `#fffa64`-ish yellow / dark olive ink | "Inferred: check this", warnings |
| new `--status-missing` / `-ink` | n/a | `#ffb8fc`-ish pink / dark plum ink | "Missing", failed |
| new `--status-ok` / `-ink` | n/a | `#d1f48c`-ish green / `#273416` | "Approved" |
| new `--status-info` / `-ink` | n/a | `#c3dbff`-ish blue / dark navy ink | "You" (edited) or "running" |

- **Pick our own pastels.** Shift each hue a little so we don't copy Ploy's swatches exactly. The idea of pastel fills with ink text is a pattern, not a brand mark.
- **Where colour lives.** The chrome stays monochrome. Colour appears only in status pills and in the ads themselves.
- **Radius.** Keep `--radius .625rem`. Use pills (`rounded-full`) **only** on the primary action of each pause: "Looks right: write briefs", "Generate" and "Approve". Cards use `rounded-xl` (14 px). That way the pill shape itself says "this moves you forward".
- **Shadow.** One token, `shadow-[0_2px_8px_0_rgb(33_33_33/0.08)]`, used for cards on the grey canvas and nowhere else. The drawer and popovers keep shadcn's own.
- **The chat pane.** Make it white (`bg-card`) and leave the work panel on the grey canvas. That separates the two panes without a heavy rule and makes the panel read as the "stage".

### 1.4 Proposal: type hierarchy

| Role | Classes | Used for |
|---|---|---|
| Display | Condensed heavy face, uppercase, `leading-[0.86] tracking-[-0.01em]`, 40-64 px | Home hero, empty states. Optionally the pause titles ("CHECK YOUR BRAND", "CHECK THE BRIEFS") |
| Title | Geist 600, `text-xl tracking-[-0.03em] leading-tight` | Panel titles, drawer title |
| Section | Geist 600, `text-base tracking-[-0.02em]` | "Brand", "This campaign", product group headers |
| Eyebrow | `text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground/50` | "STEP 2 OF 3 · YOUR INPUT", field-group labels, "CAMPAIGN" |
| Body | Geist 400, `text-sm`, `tracking-[-0.01em]` | Everything else |
| Numbers | `tabular-nums` | Timers, counters, cost |

**The display face** (decided 2026-12-06: Archivo, see §6).
- We checked what `next/font/google` offers against our installed `font-data.json`.
- **Archivo** has a `wdth` axis from 62 to 125 and weights 100-900. At width 62 and weight 800-900 it is heavy and condensed like Screamer, but it is clearly a different typeface, and it is one variable file.
- Runners-up: **Anton** (the closest outline, but it comes in only one weight) and **Barlow Condensed 800**.
- **Don't use Geist 900.** It isn't condensed, so it reads as Vercel, not Ploy.
- It adds no npm dependency: `next/font` is already in use. It still needs a line in `decisions.md`.

### 1.5 Proposal: density

- **Keep nova's compact sizes for the controls.** Marketers will scan many fields.
- **Give the content more air.**
  - Panel padding: `p-6 lg:p-8`.
  - Card padding: `p-4`.
  - Gap between field groups: `gap-6`.
  - Gap inside a group: `gap-2`.
- **Spacing scale.** Ploy's marketing site uses 8, 16 and 24 px steps ([homepage](https://ploy.ai/)). Using the same steps keeps the rhythm.
- **Linear's 2026 refresh points the same way.** "Structure should be felt not seen", softer borders, fewer and smaller icons, and the main work area "doesn't compete for attention you haven't earned" ([Linear](https://linear.app/now/behind-the-latest-design-refresh)). Its 2024 redesign cut accent chrome and moved metadata into side panels ([Linear](https://linear.app/now/how-we-redesigned-the-linear-ui)).

---

## 2. Split-pane choreography

### 2.1 Observed: how agentic workspaces split chat and work

- **Lovable:**
  - The chat shows compact activity cards (file edits, commands, searches, browser tests) and an edit card per change with a **Details** link.
  - Details opens the full step timeline *in the preview area*, so the long log never sits in the chat.
  - Background subagents show as a count above the input, with Stop.
  - Source: [Lovable chat docs](https://docs.lovable.dev/features/projects/chat).
- **v0:** each message that changes code becomes a version card with inspect, diff and restore controls. The chat holds pointers, and the preview holds the work ([v0 versions](https://v0.app/docs/versions)).
- **Claude artifacts:** the artifact "opens in its own window beside your conversation" ([Claude help](https://support.claude.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them)).
- **Approvals live in the chat as one card with one main button.**
  - Replit: a "task plan is ready for review" banner with **Review now** ([Replit](https://docs.replit.com/learn/build-with-agent)).
  - Lovable: a **Start building** card ([Lovable](https://docs.lovable.dev/features/projects/chat)).
  - AI Elements: a `Confirmation` component, "alert-based … approval workflows with request, accept, and reject states" ([AI Elements](https://elements.ai-sdk.dev/components/confirmation)).
  - None of the tools we read documents switching tabs or moving focus on its own.
- **Attaching a selection to the prompt:**
  - v0 Design Mode auto-attaches a screenshot of the selected element ([v0](https://v0.app/docs/design-mode)).
  - Lovable's selected elements "attach to your message", and its docs recommend shorter prompts once something is selected ([Lovable](https://docs.lovable.dev/features/preview-toolbar)).
  - Bolt stacks selections above the chat box with a count and a trash icon per item, and Esc reverts ([Bolt](https://support.bolt.new/building/chat-tools), [visual edits](https://support.bolt.new/building/visual-edits)).
  - Cursor uses `@` mentions ([Cursor](https://cursor.com/help/customization/context)).
- **Phones get one pane at a time:**
  - Lovable mobile uses swipe between chat and preview (unverified, [Lovable mobile](https://docs.lovable.dev/integrations/lovable-mobile-app)).
  - Claude mobile has a separate Artifacts tab ([Claude help](https://support.claude.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them)).
  - Precision editing is often desktop-only.

### 2.2 Proposal: the "chat points, panel shows" rule

1. **One line per tool in the chat, never the data.**
   - Research collapses to one card: "Researched loopycases.com · 5 steps · 1:12", with an expandable `Task` list.
   - Drop hex codes, font names and product lists from the chat (A1). The panel shows them better.
   - Product names can stay as one short clause.
2. **The agent's prose answers "what next", not "what is there".**
   - Proposed: "Check the brand and products on the right. Two fields need a look."
   - Instead of today's paragraph that restates the one-liner and every product.
   - This needs a prompt change in the chat model's instructions.
3. **Each pause gets exactly one card in the chat.**
   - The card has an eyebrow, a one-line summary and a **Review →** button.
   - **Review →** focuses the panel's pause and, on a phone, switches to the Ads tab.
   - The pause-2 card already has Generate and Cancel. Keep them, since they mirror the panel, but make the panel the main place to act.
4. **Close the loop when background work ends** (A8).
   - When the last ad of a batch reaches `ready` or `failed`, add a status line to the chat on the client: "3 ads ready · 0 failed. Open one to approve it or tell me what to change."
   - It comes from the Realtime data, so it needs no extra model call.
5. **The work panel never shows chat prose.** It shows state, controls and the occasional one-line hint.

### 2.3 Proposal: focus when a pause opens

When `confirmSetup` or `generateAds` starts waiting:
- **Panel header.** It gets an eyebrow, `STEP 1 OF 3 · YOUR INPUT` or `STEP 2 OF 3 · YOUR INPUT` (step 3 is reviewing ads), and a title in the Title or Display role.
- **Panel attention cue.** The panel scrolls to the top, and its border pulses once in the `ring` colour (`ring-2 ring-foreground` for 600 ms, then fades). Skip the pulse when `prefers-reduced-motion` is set.
- **The pause's main button.** It is a pill in the sticky footer, as now. It gets a keyboard shortcut shown with `Kbd` (⌘↵).
- **Chat input.** The placeholder changes to "Or tell the agent what to change…", so chat becomes the secondary route.
- **Phone.** The spec already switches to the tab that holds the pause. Add a dot on the **Ads** tab whenever a pause is waiting and the user is on Chat (A11).
- **Busy state.** While the agent works, Linear-style quiet: the switcher and header actions dim (`opacity-50`, disabled), and nothing else moves.

### 2.4 Proposal: showing the attached ad

- **The chip in the input.**
  - A 16×28 px 9:16 thumbnail, then "Blonde Tortoise · Problem → solution", then ×.
  - It replaces today's text-only chip.
  - AI Elements `Attachments` already renders image attachments as chips ([AI Elements](https://elements.ai-sdk.dev/components/attachments)).
- **In the grid.** While an ad is attached, its card gets the black offset ring, so the chip and the card it came from read as the same thing.
- **Detaching.** Esc or × detaches.
- **The sent message.** The thumbnail stays on the user message in the chat history, so the conversation shows which ad each piece of feedback was about.
- **The drawer** (A9). Put it over the work panel only, as the spec says: a non-modal sheet sized to the panel, or `max-w-[calc(100vw-400px)]`. Then "Send to the agent" shows the agent's reply live in the visible chat.

---

## 3. High-friction moments

### 3.1 Research wait (E3, 60-90 s)

**Observed**
- **ChatGPT deep research.** It offers an editable plan up front, live progress with interrupt, and "you can step away … you'll get a notification" ([OpenAI](https://openai.com/index/introducing-deep-research/), [help](https://help.openai.com/en/articles/10500283-deep-research-in-chatgpt)). Users complain when long tasks show only a generic "Thinking…" ([community](https://community.openai.com/t/feature-request-show-meaningful-task-progress-instead-of-a-generic-thinking-state/1400024)).
- **Pomelli's wait screen.** It shows "Analyzing your website" with a countdown ("About 10 minutes left") and "Feel free to come back later" (third-party, [pomelli.help](https://pomelli.help/how-to-use/)).
- **Ploy.** The tab icon animates while Ploy works ([Projects](https://docs.ploy.ai/projects)).

**Proposal (layout)**
```
RESEARCHING LOOPYCASES.COM                        0:42 · usually about 1:10
[====================--------------]  (determinate: done steps / 5)
✓ Store found        Shopify · 238 products · 106 on sale        0.4 s
✓ Catalog            [5 tiny packshots appear here]               1.1 s
● Brand look         reading colours and fonts…                  0:12
○ Brand voice
○ Picking products
You can leave this page. It keeps going.
```
- **Show results as they land.**
  - Catalog shows a strip of 5 packshot thumbnails.
  - Brand look shows the swatches and the font names, set in their own fonts.
  - Brand voice shows the one-liner.
  - This makes the wait feel productive and previews the setup screen. The data is already on `brands` through Realtime.
- **Timers.** Show a total elapsed time against "usually about 1:10" in the header. A running step counts up `0:12`, a finished step shows `1.1 s` (A2).
- **The Firecrawl-skipped notice.** Replace it with a calm pill row, not an error tone: "Skipped · We couldn't read the site's styling. You'll pick colours on the next screen." Use `status-check` (yellow) and never red, because the flow still continues.
- **Browser tab.** Change the title to "Researching… · Ploy Ads" while research runs, the same idea as Ploy's animated tab icon.
- **Loading motif.** No braille dots, since that is Ploy's. Use the existing `Spinner`, or AI Elements `Shimmer` on the running step's label ([AI Elements](https://elements.ai-sdk.dev/components/shimmer)).

### 3.2 Setup screen (E4, pause 1)

**Observed**
- **Higgsfield.** Kit review is one card of about 9 fields: Name, Selling points, Aesthetics, Tone, Audience, and colour swatches labelled "Main" ([intro](https://higgsfield.ai/ads-studio-intro), [blog](https://higgsfield.ai/blog/higgsfield-ads-studio)).
- **Pomelli.**
  - Each field type has its own editor: chips with Enter for values, short phrases for tone, a paragraph for the overview, a picker plus hex for colours, and a font preview against the logo.
  - A single **Looks Good** confirms it all.
  - Source: third-party, [MindStudio](https://www.mindstudio.ai/blog/google-pomelli-business-dna-setup-guide).
  - We found no source for R2's "Keep / Update / Merge" card, so treat it as unconfirmed.
- **Clay** builds trust with a source link per answer, not a confidence score ([Clay](https://www.clay.com/guides/ai-lead-enrichment)).
- **Human-verified values are locked against overwrite** (a third-party Airtable pattern, unverified: [gravity.fast](https://gravity.fast/blog/ai-agent-for-airtable-record-enrichment/)). That is our "You" badge.

**Proposal**
- **A summary bar under the title.** "4 to check · 1 missing", where each count is a link that scrolls to the next such field. It turns a long form into a short to-do list.
- **Make badges carry the state, not the fields.**
  - Drop the full-field amber and pink tints (A3). Instead show:
    - a 2 px left rule in the status colour;
    - the pill badge;
    - a one-line "why" for inferred fields ("Written from your About page"), using the source link where we have one, the way Clay does.
  - The four badges:

  | Badge | Look |
  |---|---|
  | **Scraped** | Neutral outline pill, with an external-link icon when a URL exists |
  | **Inferred: check this** | Yellow pastel pill with ink text. Clicking it (or editing the field) turns it into **You** |
  | **You** | Blue pastel pill |
  | **Missing** | Pink pastel pill, and the empty input gets a dashed border |

  - Badges are 11 px semibold, pill-shaped, sitting right of the label, as now.
- **Two columns from `lg` up.**
  - Left, "Brand" (sticky): logo, name, colours, fonts. These are the visual identity, which a marketer checks in two seconds.
  - Right: the text fields (one-liner, audience, voice, imagery, CTA, proof, avoid).
  - Under `lg`, one column in that order.
- **Logo comparison.**
  - Keep the two candidates side by side, as now. Show each on a checkerboard **and** on the brand background colour, because a white logo can vanish on white.
  - Add the pixel size ("1000 × 200") with a warning pill when it is under 200 px wide.
  - Selected state: the black offset ring plus a check in the corner, not just a thicker border.
- **"Left out of your brand".**
  - Collapse it to the first 2 items plus "Show 3 more" (`Collapsible`).
  - Each item is one line with the date range as a muted suffix ("Toys for Tots drive · Dec 1-16") and a small **Use as offer** button.
  - Choosing one fills the Offer field and scrolls to it, showing a "You" badge.
- **Products higher up** (A3, A4).
  - On wide panes, show "This campaign" right after the Brand column. Phones keep the spec's order.
  - Product cards become horizontal `Item` rows: a 64 px packshot, the title, the price with a struck-through compare price, the reason, and **Swap** and **Remove**. Then 3-5 products fit on one screen.
- **Copy.** Keep the friendly, direct button label ("Looks right: write briefs"). Disabled-state hint: "Add a one-liner to continue".

### 3.3 Brief editor (E5, pause 2)

**Observed**
- **Higgsfield.** It shows the angle as the organising idea ("Benefit. Pain point. Real-life use.") and the batch cost before running ([intro](https://higgsfield.ai/ads-studio-intro), [blog](https://higgsfield.ai/blog/higgsfield-ads-studio)).
- **Pomelli.** It writes a campaign brief that the user edits and then confirms ([help](https://support.google.com/labs/answer/17090961?hl=en)).

**Proposal**
- **Lead with the headline.** Show the headline in the Title style (`text-lg font-semibold`) as an inline-editable field: it looks like text and turns into an input on focus. The angle pill goes above it, and the CTA goes below as a pill-shaped preview of the button.
- **Collapse the Scene.** Show it as a 2-line muted preview with **Edit scene**, which expands the textarea (A5). Most marketers judge the headline and angle, and the scene is for the few who care.
- **Layout.** A product header row (packshot, name, price, "3 briefs", **Add angle**), then the briefs in a responsive grid of `grid-cols-[repeat(auto-fill,minmax(260px,1fr))]`. At 880 px of panel width that gives 3 across, so one product's 3 angles sit side by side for comparison.
- **The price line.** Keep the `Switch` "Show price" toggle and the struck-through price, styled as a small read-only chip.
- **Validation.** Keep the current counters. Move the limit message into the counter itself ("43/40 · too long") so it doesn't push the layout around.
- **Totals bar.** Keep "3 ads · about 30 s · about $0.18", already good. Make Generate a pill and add **⌘↵** via `Kbd`.

### 3.4 Ads library (E6)

**Observed**
- **Higgsfield Ads Studio.** It shows results per product in a horizontal carousel ("drag horizontally or use the arrow keys"), with "Generating" placeholders and **Generate more** per product ([intro](https://higgsfield.ai/ads-studio-intro)).
- **Midjourney web.** It lets you "watch your images generate in real-time" ([docs](https://docs.midjourney.com/docs/create-page), unverified).
- **Variant grids.** Variant-grid tools put "more like this" and "pick this" on each tile (Midjourney V/U, [docs](https://docs.midjourney.com/docs/variations), unverified).

**Proposal: grid sizing**
- `grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4`, so a 9:16 card is at least 168×299 px. That is enough to read a 40-character headline in the image.
  - At 1280 px with chat open: 4 or 5 per row.
  - On a phone: 2 per row.
- Keep the grouping by product. Make the product header row sticky inside the panel scroll, with the packshot, name, "3 ready · 1 approved" and **More for Blonde Tortoise** at the right.
- **Below the image:** the angle pill and a status pill only. Drop the repeated headline (A7), or show it as `title`/hover text for accessibility.
- **Filters.** Use a `ToggleGroup` (segmented control) with counts: All 3 · In progress · Ready 3 · Approved · Failed. On phones it scrolls horizontally instead of wrapping (A11).

**Proposal: state cards**

| State | Treatment |
|---|---|
| `queued` | `Skeleton` card with a centred muted pill: "Queued" |
| `generating` | Diagonal shimmer (CSS keyframe on a `bg-gradient` with `background-position`) with a centred `whitespace-nowrap` pill: "Drawing · 0:14", and below it in muted text "usually about 30 s". No fake percentage (A6) |
| `checking_text` | First draw: same shimmer, pill "Checking text · 0:31". Edit: the current image at 50% opacity with the same pill |
| `ready` | The image fades in over 300 ms. A warning shows as a yellow pastel pill in the top-left corner |
| `failed`, no version | Pink pastel card with the reason in one line, and **Retry** and **Rewrite brief** as small buttons |
| `failed`, with a previous version | The previous image, plus a pink bottom strip: "Edit didn't work · Retry · Dismiss" |
| Approved | Green pastel pill top-right "✓ Approved". The card border becomes the ink colour, so approved ads stand out when scanning a long grid |
| Updating | The current image, dimmed, with "Updating · 0:08" |

- All timers use `tabular-nums` so the pill width doesn't jitter.
- The pill sits centred on a `bg-background/90 backdrop-blur-sm` chip, so it is readable over any image.

### 3.5 Ad detail drawer (E7)

**Proposal: layout**
- Image on the left at `h-[min(80vh,720px)]`.
- Right column, top to bottom:
  1. title and version ("Blonde Tortoise · Problem → solution · v2 of 3");
  2. a status pill;
  3. Headline and CTA (inline Apply);
  4. Feedback;
  5. Versions.
- A **sticky footer** holds `Download PNG` (secondary) and **Approve** (primary pill). That puts the finish line in the same spot as Confirm and Generate on the other screens (A10).

**Proposal: approve lock**
- **When approved:**
  - Headline, CTA and Feedback become read-only text with a `Lock` icon.
  - The footer pill becomes a green pastel pill reading "✓ Approved v2", next to a small **Unapprove to edit** text button.
- **No confirmation dialog.** Approving is reversible (spec §1.7), and dialogs are friction.
- **When a job is running:** the footer shows "Updating · 0:12" and Approve is disabled, with a tooltip saying why.

**Proposal: version strip**
- A horizontal `ScrollArea` of 56×100 px 9:16 thumbnails, oldest left and newest right, auto-scrolled to the current one.
- **Under each thumbnail:** "v2" and a kind icon (`Sparkles` generated, `PenLine` edit, `RefreshCw` regenerated).
- **The current version** gets the black offset ring. The approved version gets a small green dot.
- **Hover or focus** shows a `Tooltip` with the feedback text ("Edit: warmer light"). That way labels don't eat space when there are 6 or more versions.
- **Restore.** Clicking a thumbnail previews it in the large image without restoring it. A "Viewing v1 · Restore · Back to current" bar then appears over the image. This avoids accidental restores, and `Restore` stays explicit (spec §1.7: restore generates nothing).
- **Note.** v0 and Lovable make restore *add* a new version rather than move a pointer ([v0](https://v0.app/docs/versions)). Our spec moves `current_version_id`, which is simpler and fine as long as the strip clearly marks the current version.

**Safe band: dashed lines vs. a realistic Stories/Reels mock-up**
- **Observed: Meta's numbers.**
  - Meta's official Reels guidance is about 14% top, 35% bottom and 6% each side ([Meta](https://www.facebook.com/business/ads-guide/update/video/facebook-facebook-reels)).
  - Adkit's Reels template also marks a **right-hand rail 227 px wide from y = 1152** (the bottom 40%) for like, comment and share ([Adkit](https://adkit.so/tools/safe-zones/meta)).
- **Observed: tooling.**
  - Meta's media editor reportedly has a "Safe Zone Guardrail" toggle that shades danger zones yellow (unverified: [Billo](https://billo.app/blog/meta-ads-safe-zones), [AdsUploader](https://adsuploader.com/blog/meta-ads-safe-zones)).
  - Tools such as Adkit offer *both* a zone overlay (Show zones, Opacity, Buffer) and a separate realistic ad preview ([Adkit](https://adkit.so/tools/safe-zones/meta)).
- **Observed: no evidence either way.** We found no study showing that realistic chrome helps users more than dashed lines.
- **Finding for the spec owner.**
  - Our band is `side: 0.06`, so text is allowed out to x = 1015, and it ends at y = 1248.
  - The Reels rail covers x ≥ 853 from y = 1152.
  - So the lower-right corner of our band, x 853-1015 and y 1152-1248, can sit under the rail on Reels.
  - Not a code change here. Flagged for a follow-up.
- **Proposal: a 3-way `ToggleGroup` under the image: Off · Safe area · Story preview.**
  - **Safe area** (today's view): dashed band with the outside dimmed. This is the precise tool, and it pairs with the OCR warning and "Fix text placement". It turns on by itself when the ad has a placement warning.
  - **Story preview** is a schematic, brand-neutral mock-up drawn in CSS over the image. It has no Instagram logos or glyphs:
    - top: 3 thin progress bars, then a circle with the brand's logo, the brand name and "Sponsored";
    - bottom: a white pill CTA using the brand's default CTA ("Shop now");
    - right: a rail of 4 outlined lucide icons (`Heart`, `MessageCircle`, `Send`, `Bookmark`) inside the 227 px rail area.
  - Story preview answers "what will my customer actually see", which marketers understand at a glance. Safe area answers "why is this flagged".
  - It is cheap: absolutely positioned divs in fractions of the image box, using the numbers already in `SAFE_BAND`.
  - Keep "What's the safe area?" next to the control.

---

## 4. Component mapping

Already installed: `button`, `button-group`, `command`, `dialog`, `dropdown-menu`, `hover-card`, `input`, `input-group`, `select`, `separator`, `spinner`, `textarea`, `tooltip`. AI Elements installed: `conversation`, `message`, `prompt-input`, `image`.

- **shadcn components.** All the components below are shadcn copy-in source built on the `radix-ui` package we already have. None adds an npm dependency except the two flagged in the table.
- **AI Elements components.** They are copy-in source too. Check each one's imports before adding it.

| Recommendation | Component | Status | New npm dep? |
|---|---|---|---|
| Provenance, status and angle pills (§1.3, §3.2, §3.4) | shadcn [`badge`](https://ui.shadcn.com/docs/components/badge) plus 4 `status-*` variants via `cva` | add | no |
| Cards on the grey canvas | shadcn [`card`](https://ui.shadcn.com/docs/components/card) | add | no |
| Phone Chat / Ads tabs with a pending dot (§2.3) | shadcn [`tabs`](https://ui.shadcn.com/docs/components/tabs) | add (replaces hand-rolled buttons) | no |
| Queued cards, writing-briefs placeholder | shadcn [`skeleton`](https://ui.shadcn.com/docs/components/skeleton) | add | no |
| Library filters; safe-area Off · Safe area · Story preview | shadcn [`toggle-group`](https://ui.shadcn.com/docs/components/toggle-group) | add | no |
| Version strip, filter row on phones | shadcn [`scroll-area`](https://ui.shadcn.com/docs/components/scroll-area) | add | no |
| Research progress bar | shadcn [`progress`](https://ui.shadcn.com/docs/components/progress) | add | no |
| Firecrawl-skipped notice, drawer OCR warning | shadcn [`alert`](https://ui.shadcn.com/docs/components/alert) | add | no |
| "Left out of your brand" (show 2 + more), Edit scene | shadcn `collapsible` | add | no |
| Product rows in setup | shadcn [`item`](https://ui.shadcn.com/docs/components/item) | add | no |
| Field label, badge, hint and error layout | shadcn [`field`](https://ui.shadcn.com/docs/components/field) | add (could replace `setup/fields.tsx` markup) | no |
| Empty filter and no-campaign states | shadcn [`empty`](https://ui.shadcn.com/docs/components/empty) | add | no |
| ⌘↵ hints on Confirm, Generate, Approve | shadcn [`kbd`](https://ui.shadcn.com/docs/components/kbd) | add | no |
| Show price toggle | shadcn `switch` (today a checkbox) | add | no |
| Drawer over the work panel only (§2.4) | Existing `dialog` with `modal={false}` and panel-relative sizing, or shadcn `sheet` (same Radix Dialog) | restyle | no |
| Research card in chat (collapsed step list) | AI Elements [`Task`](https://elements.ai-sdk.dev/components/task) ("collapsible task list … with status indicators") | optional. Decision log entry 2026-12-05 chose hand-written tool cards, and a hand-written collapsible is equally fine | no (uses `collapsible`) |
| Pause cards in chat | AI Elements [`Confirmation`](https://elements.ai-sdk.dev/components/confirmation) | optional. Today's `setup-tool-card` and `brief-tool-cards` already do this. Restyle with an eyebrow and a pill button instead | no |
| Attached-ad chip with thumbnail | AI Elements [`Attachments`](https://elements.ai-sdk.dev/components/attachments) or extend the existing `AdChip` | extend | no |
| Shimmer text on running steps | AI Elements [`Shimmer`](https://elements.ai-sdk.dev/components/shimmer) | **check**: if it imports `motion`, use a CSS `@keyframes` in `globals.css` instead | possibly (`motion`) |
| Toasts | shadcn `sonner` | **avoid**. It adds the `sonner` package, and chat status lines plus inline errors cover our cases | yes |
| Resizable chat width | shadcn `resizable` | **avoid**. It adds `react-resizable-panels`, and a fixed 400 px is in the spec | yes |
| Display font | `next/font/google` Archivo (`axes: ["wdth"]`) | decided (§6), logged in decisions.md | no |

---

## 5. Suggested eng follow-ups (small, ordered by impact for the effort)

Opened 2026-12-06 as #62 (theme), #63 (chat), #64 (drawer), #65 (grid and versions), #66 (setup), #67 (brief editor), #68 (research wait), #69 (Story preview and Reels rail) and #70 (pause focus and phone).

1. **Theme tokens and type roles** (§1.3-1.5): grey canvas, ink, status pastels, eyebrow, pill primaries. It touches `globals.css` and a handful of class names, and every screen picks it up.
2. **Chat diet** (§2.2): a collapsed research card, no hex codes in tool lines, shorter agent prose, and a "batch finished" status line. This is the biggest win for the feeling of a cohesive studio.
3. **Drawer over the work panel plus a sticky Approve footer** (A9, A10, §3.5). This fixes a spec divergence.
4. **Ads grid polish** (§3.4): centred no-wrap state pills, "usually about 30 s", no repeated headline, segmented filters.
5. **Setup: summary bar, badge-not-tint, product rows** (§3.2).
6. **Brief editor: headline-first cards, collapsed scene** (§3.3).
7. **Research wait: results as they land, total elapsed time** (§3.1).
8. **Story preview mode and a Reels-rail check** (§3.5). The rail finding needs a spec look first.
9. **Phone header and tab badge** (A11).

## 6. Decisions (answered by Naman, 2026-12-06)

These are logged in `docs/decisions.md` ("Ploy-native look and the safe-area preview") and summarised in `docs/note.md`.

1. **Display face: yes.** Archivo at width 62, weight 800, uppercase, for the home hero and empty states only. Pause titles stay Geist.
2. **Grey canvas: yes.** `#f4f4f4` page, white cards, white chat pane, plus the ink, focus ring and status pastels from §1.3.
3. **Story preview: yes.** Three quiet text options under the drawer's image: Off · Safe area · Story preview.
4. **Reels side buttons: enforce.** `SAFE_BAND` gains a rail exclusion: no text in x ≥ 0.79 for y ≥ 0.60. Spec §6.3 changes in the eng PR that builds it.

**Note on main since this research.** PR #61 already moved Download PNG next to Approve and made the safe-area toggle quiet text under the image. That covers part of A10 and sets the style for the Story preview control. What is left of A10 is making Approve a sticky pill footer.

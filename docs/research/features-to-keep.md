# What to keep from our app in the campaign flow

Written 2026-12-24, after the owner approved the direction of the
[prototype](https://claude.ai/artifact/4V7cuJPtNpRHScQLYR79ZZ)
(code: `spikes/pomelli-flow/`, needs claude.ai sign-in). It goes through every
feature in `docs/spec.md` §1 and says where it fits. The owner
approved the list on 2026-12-24; `docs/spec.md` (R11) is the source of truth.

"In prototype" means you can click it. "Spec only" means it belongs in the flow
but the prototype doesn't show it.

## Brand kit

| Feature today | Proposal | Where |
|---|---|---|
| Voice lines quoted from the site | **Keep**, on the voice card. New: each links to the site | In prototype |
| Source quote behind "what you do" and audience | **Keep**, behind a quote icon | In prototype |
| Proof points that open the site at the line | **Keep** | In prototype |
| Audience segments | **Keep** as chips | In prototype |
| Two logo candidates plus upload | **Keep**, in the logo card's editor | In prototype |
| Words to avoid, and saved rules (brand notes) | **Keep, merged** into one "Never say" card | In prototype |
| Left out of your brand | **Keep, and improve**: "Make a campaign" replaces "Save as artifact" | In prototype |
| Refresh from site, with a change list | **Keep**, Brand kit tab only | Spec only |
| Delete brand | **Keep**, Brand kit tab only | Spec only |
| Yellow "Inferred: check this" badges, "5 to check" | **Drop.** The quotes do this job without reading as homework. Missing fields still get marked | |
| Default CTA | **Drop** (below) | |

### Why the default CTA goes
- **Pomelli doesn't have it.** Its Business details tab has "Call To Action
  Links", such as "Shop Online". Those are named links, kept off the main brand
  page. Button text is set on each ad.
- **It asks the wrong question.** The button depends on the ad's message. "Gift
  the print" and "See why" can both be right for one brand.
- **We barely use it.** The brief prompt says to vary CTAs across a set and "use
  the default CTA at most once" (`src/lib/briefs/prompt.ts`).
- **The case for keeping it:** it fills an empty button in "Write my own" and the
  Instagram story preview. The ad's own button, or "Shop now", covers both.

## Making ads

| Feature today | Proposal | Where |
|---|---|---|
| A different selling angle per ad | **Keep.** Shown under each ad in plain words | In prototype |
| A button on every ad, written per ad | **Keep.** The assignment asks for it | In prototype |
| Goal and offer | **Keep**, in the campaign brief | In prototype |
| Choose the product photo | **Keep**, in the editor | In prototype |
| Product search, On sale, New, Bestsellers | **Keep**, in the product picker | Spec only |
| Show price | **Keep** as a switch on the ad | Spec only |
| Website or Instagram, and the safe area | **Keep** as one choice in the brief, default Website | Spec only |
| A brief card per ad, Write my own, Add angle | **Drop.** Editing the finished ad replaces them | |
| The run's chat | **Drop.** The prompt box replaces it | |
| Saved artifacts | **Drop.** A campaign now holds the offer and direction. "Reuse this campaign" can come later | |
| Products tab | **Drop as a tab.** The picker and the Ads tab's product filter cover it | |

## Reviewing ads

| Feature today | Proposal | Where |
|---|---|---|
| Approve, reject, restore, undo | **Keep** | In prototype |
| Keys, moving between ads | **Keep** | In prototype |
| Reject the rest | **Keep**, per campaign | In prototype |
| Hold to compare, versions | **Keep** | In prototype |
| "Never…" becomes a rule for every new ad | **Keep.** Feedback changes the next ads, which the assignment asks for | In prototype |
| Download approved ads with the spreadsheet | **Keep** | Spec only |
| Filter by product and angle | **Keep**, and add campaign | Spec only |
| Failed ad keeps its picture and gets Retry | **Keep** | Spec only |
| Text check on each image | **Change.** Code sets the text, so the check becomes "no stray text in the picture, and the headline is readable on it" | Spec only |

## Two things to get right in the spec
- **The assignment asks for the headline and CTA "rendered inside the image".**
  As a layer they are live only while editing. The saved and downloaded file has
  to be one finished image with both in it.
- **Our default image model struggles to leave room for a headline.** In the
  image spike, most of its attempts put a flat, pasted-looking band at the top.
  Nano Banana did it more naturally. Test this before building the layer. The
  prototype's pictures were hand-picked from the good ones.

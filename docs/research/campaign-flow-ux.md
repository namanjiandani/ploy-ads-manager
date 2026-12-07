# R8: The campaign review flow (generate → review → approve → hand off)

Desk research and code audit done 2026-12-07 for #116. No app code was
changed. Step 1 cites this repo at commit 04dbc77 (all of R7 merged). Step 2
cites vendor help centres and UX research; a claim marked "Unverified" came
from a search excerpt or a third-party write-up, not a page we read.

**The question:** a campaign's page works for generating ads, but not for
finishing a campaign. After one ad is approved, it's unclear what to do with
the rest. There's no way to drop an ad you don't want or a product you
changed your mind about, and approved output isn't organised for handing off.

---

## Step 1: Audit of today

### 1.1 What an ad can be

`ads.status` is only about the job: `queued`, `generating`,
`checking_text`, `ready`, `failed`. Approval is a separate column,
`approved_version_id` (with `approved_at`). There is no other review state.

| What the marketer thinks | What the app stores | Problem |
|---|---|---|
| "Haven't looked at this yet" | `ready`, not approved | Same row as the next line |
| "Looked, it's fine but not the one" | `ready`, not approved | Can't be told apart from unseen |
| "Don't want this" | `ready`, not approved | No reject or delete. It stays in the grid, the counts and the zip-able set forever |
| "This is the one" | approved | Fine |
| "Broken" | `failed` | Retry, Rewrite brief; Dismiss only clears a failed *edit* |

So once some ads are approved, the rest don't move anywhere. "Ready 6" after
approving 3 of 9 means the same as "Ready 9" did before. There's no sense of
progress and no end.

### 1.2 The campaign page

- `ads-library.tsx`: products as sticky sections, each a grid of 9:16 cards.
  Filters **All · In progress · Ready · Approved · Failed** with counts.
  Each product header shows "3 ready · 1 approved" and a **More** button that
  asks the agent for another set of briefs.
- Approving happens only in the drawer: open a card, then **Approve** in the
  drawer footer. Two clicks plus a wait per ad, no keyboard shortcut, no
  approve from the card, no bulk action, no "next ad" in the drawer.
- An approved card gets a check badge and its edit controls lock. It stays in
  place among the unapproved ones.
- **Download approved (.zip)** in the campaign header; the brand-level
  Approved tab (R7) has filters, select and zip across campaigns.
- The campaign switcher shows "9 ads · 2 approved · 1 rendering". A campaign
  has no status beyond `archived_at`. Nothing says "done" or "3 left to
  review".

### 1.3 Products in a campaign

- `campaign_products` is written once, by Confirm on the setup screen. No UI
  or tool changes it later.
- Deleting a `campaign_products` row wouldn't touch the product's briefs or
  ads: `briefs` and `ads` reference `campaigns` and `products` directly, not
  the join row. So "remove a product" needs a decision about its briefs, ads
  and approved ads, not just a delete.
- **More** for a product reopens pause 2 (the brief editor) over the whole
  panel, mid-review.

### 1.4 The agent

Tools: `generateAds`, `editAd`, `regenerateAd`, plus notes and `askUser`.
None removes, rejects or approves (approving is a human act, D2.3). "Get rid
of the bad ones" in chat has nothing to call.

### 1.5 Cost

Each image is a paid call and counts toward the daily limit. An unwanted ad
costs nothing more by staying, but regenerating it to "replace" it keeps the
old version history attached to the same ad.

### 1.6 Not checked in the browser

The test workspace has no rendered ads, and image generation was not run for
this audit. Step 1 is from the code and spec §1.6, §1.7.

---

## Step 2: How other tools do it

Ten tools and two UX references, grouped by pattern. Researched by a
subagent on 2026-12-07. Pages it couldn't open are marked.

### 2.1 A small set of decisions, with "no" as its own decision
- Review tools separate "approved" from "needs changes" and from "not
  wanted":
  - Ziflow: Approved / Approved with changes / Changes required / Not
    relevant ([Ziflow](https://help.ziflow.com/hc/en-us/articles/38343701869204)).
  - Filestage: Approve / Request changes, optionally Reject
    ([Filestage](https://help.filestage.io/en/articles/2562896-submit-your-review-decision)).
  - Air: Needs Approval / Approved / Changes Needed / Final
    ([Air](https://help.air.inc/en/articles/11464157-setting-up-an-approval-workflow-on-air)).
  - Creatopy: Draft / In Review / Approved / Changes Requested
    ([The Brief](https://www.thebrief.ai/features/design-approval-workflow/)).
- The closest analogue, Adobe GenStudio for Performance Marketing (an AI ad
  generator), has Needs work and Approved, and you drop unwanted variants by
  deleting them. "Delete needless variants so that the working Canvas shows
  only the variants you are actively refining" ([GenStudio variants](https://experienceleague.adobe.com/en/docs/genstudio-for-performance-marketing/user-guide/create/manage-variants)).
  Only approved content can be saved to its shared library
  ([GenStudio approve](https://experienceleague.adobe.com/en/docs/genstudio-for-performance-marketing/user-guide/approve/overview)).
- Omneky: an approval dashboard with accept and reject; approved ads launch
  ([Omneky](https://www.omneky.com/creative-generation-and-approval)). The
  reject detail is unverified (third-party listing).

### 2.2 Reject hides first; deleting is a separate, later step
- Lightroom Classic: Pick / Unflagged / Rejected. Rejected photos stay in the
  grid until Delete Rejected Photos, which asks whether to remove them or
  delete them from disk
  ([Adobe](https://helpx.adobe.com/lightroom-classic/help/flag-label-rate-photos.html);
  the page returned 403 to the agent, so the details are from Adobe's search
  snippet and [a third-party guide](https://havecamerawilltravel.com/lightroom/delete-rejected-photos/)).
- Midjourney lets you hide images but not delete them
  ([Midjourney](https://docs.midjourney.com/hc/en-us/articles/33329462451469)).
- Google Photos keeps trash for 60 days (unverified, third-party).

### 2.3 "What's left" is a queue, not a filter you have to think of
- In Lightroom, the Unflagged filter is the "not reviewed yet" queue.
  Shift+P or Shift+X flags a photo and moves to the next one
  ([Adobe filters](https://helpx.adobe.com/lightroom-classic/help/metadata-filters-in-lightroom-classic.html),
  [shortcuts](https://helpx.adobe.com/lightroom-classic/desktop/introduction-to-lightroom-classic/keyboard-shortcuts.html)).
- Lightroom's "Refine Photos" sweeps what's left: unflagged photos become
  rejected and picks become unflagged. The source is a community thread, so
  this is unverified.
- Air and Frame.io use saved views per stage (To Review, Approved…)
  ([Air kanban](https://air.inc/features/kanban),
  [Frame.io V4 collections](https://blog.frame.io/2024/04/23/frame-io-v4-beta-metadata-collections/)).
- NN/g: a percent-done indicator tells people "how much work is complete and
  how much remains" ([NN/g](https://nngroup.com/articles/progress-indicators)).

### 2.4 Bulk actions, undo and confirmation
- NN/g on bulk actions: offer Select All, a contextual action bar, and "clear
  feedback with the option to undo"
  ([NN/g](https://www.nngroup.com/videos/bulk-actions-design-guidelines/)).
- NN/g on confirmation dialogs: use them only "before actions that cannot be
  undone", and name the action on the button
  ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/)).

### 2.5 Removing a source item
- Google Performance Max asset groups can be enabled, paused or removed.
  Each group needs a minimum number of assets
  ([Google Ads API](https://developers.google.com/google-ads/api/performance-max/asset-groups)).
- Google advises replacing Low-rated assets, not just removing them
  ([Google Ads Help](https://support.google.com/google-ads/answer/10725056)).
- Whether removing a group deletes its assets from the library is
  unverified; they appear to be unlinked.

### 2.6 What "done" looks like
- Air has a Final status, then share
  ([Air](https://help.air.inc/en/articles/11464157-setting-up-an-approval-workflow-on-air)).
- Filestage: Approved closes the round
  ([Filestage](https://help.filestage.io/en/articles/9112719-how-to-track-the-progress-of-your-projects-and-files)).
- Creatopy blocks publishing until Approved; GenStudio only saves approved
  content to its library.
- Pencil sells export-ready formats per channel after sign-off
  ([Pencil](https://trypencil.com/the-platform)).

### 2.7 What argues against
- Multi-reviewer states ("Approved with changes", per-reviewer votes) are too
  much for one user. For us, "needs changes" is just editing the ad.
- Hiding instead of deleting lets the library grow forever.
- Auto-advancing shortcuts can surprise people (Lightroom users report Caps
  Lock and locale mix-ups). Shortcuts should be shown, not hidden.
- No study found compares kanban columns with status filters. For many 9:16
  cards, a grid with filters looks more practical, but this is our judgement,
  not evidence.

---

## Step 3: Suggestions

Each one is a decision for the owner. Nothing here is in the spec yet.

### S1. Every ready ad gets a decision: Approve, Reject, or not yet
- Add **Reject** as a soft state on the ad (`rejected_at`), next to
  Approve. "Needs changes" isn't a state: it's the feedback, edit and
  regenerate we already have.
- Rejected ads leave the grid, the counts and every zip. A "Rejected (n)"
  filter brings them back, with Restore. Nothing is deleted.
- Reject shows an Undo toast, not a confirm dialog (NN/g).

### S2. "To review" is the default view, with progress
- The campaign opens on **To review**: ready ads with no decision yet.
- Filters become **To review · Approved · Rejected · All**. In progress and
  failed ads show inside To review, since they still need you.
- The header says "4 of 9 reviewed · 3 approved". Each product header says
  "1 approved · 2 to review".

### S3. Fast triage: decide from the card, and in the drawer
- On each card: ✓ Approve and ✕ Reject as small buttons, always visible on
  touch and shown on hover on desktop.
- In the drawer: **A** approves, **X** rejects, **←/→** move between ads.
  Deciding moves to the next ad to review (Lightroom's Shift+P/X). The keys
  are printed next to the buttons.

### S4. "Reject the rest"
- Once you've approved what you want, one action rejects every ad still to
  review, for one product or the whole campaign. It shows an Undo toast.
- This answers "what do I do with the others?" in one click.

### S5. Remove a product from a campaign
- Product header menu: **Remove from campaign**.
- Its unapproved ads are rejected (restorable) and its briefs discarded.
  Running jobs finish, and the results land as rejected.
- Its **approved ads are kept**: they stay in the zip and the Approved tab.
  The dialog says so: "2 approved ads stay approved. 4 others will be
  rejected."
- Stored as `campaign_products.removed_at`, so it can be undone and old
  rows stay consistent.
- The other side, **Add product** to an existing campaign, opens the product
  picker and then writes briefs for it. It's a natural pair but can wait.

### S6. A campaign can be done
- Derived, not stored: done when nothing is in progress or to review, and at
  least one ad is approved.
- The switcher shows "Done · 4 approved" or "3 to review".
- A done campaign shows a summary card at the top: the approved ads per
  product, **Download (4)**, **Open in Approved** and **New campaign**.

### S7. A handoff package, not just a zip
- The zip has one folder per product, files named
  `product-angle-v2.png`, plus `ads.csv` with each ad's file name, product,
  product URL, angle, headline, CTA and offer code. That's what someone
  uploading to Meta needs next to the images.

### S8. Rejecting offers a replacement
- After a reject, the toast offers **Make another** for that product: one new
  ad from an angle not tried yet. It never runs on its own, since images cost
  money. Following Google's advice to replace rather than just remove.

### Out of scope for now
- Kanban columns: a grid with filters fits many 9:16 cards better.
- Ratings or "good / poor output" feedback.
- Multi-reviewer approval.
- Deleting ads for good.
- An agent tool that rejects ads: possible later, behind a confirm card,
  since rejecting is cheap to undo.

---

## Outcome (2026-12-07)

The owner accepted S1–S8 as proposed. They are logged as R8 D1–D8 in
`docs/decisions.md` and written into `docs/spec.md` §1.6, §1.7, §2.4, §3.2,
§3.3, §3.4 and §7.

# Dark theme: what Pomelli does, and what it takes here

- Mocks: [Ploy dark theme mocks](https://claude.ai/artifact/XLBCVnuN9yKg3y85zaGr44) (Claude artifact, 2026-12-25)
- **Status: built as C**, olive with Ploy's lime and serif italic titles (owner,
  2026-12-25). See "What was built" at the end; the sections before it are the
  research as it stood.

## TL;DR

1. Pomelli's dark look is an olive black, two steps of card, warm off-white
   text and **one** lime button colour. There are no visible shadows: depth
   comes from lighter surfaces and thin borders.
2. We already have a `.dark` block in `src/app/globals.css`, but nothing turns
   it on. It is shadcn's grey default, not a designed theme.
3. New colours do most of the work. Eight things break without a code change (below).
4. Three directions are mocked. **A. Olive** is close to Pomelli. **B. Ink** has
   the same structure in Ploy's own black and lime. **C** is A with Ploy's
   bright lime, the owner's idea. We recommended C with our current title
   font; the owner chose C with the **serif italic**.

## What Pomelli uses

Measured 2026-12-25. The landing page values are computed styles from
[labs.google.com/pomelli/about](https://labs.google.com/pomelli/about/). The
in-app values are sampled from the screenshots in
[Google's launch post](https://blog.google/innovation-and-ai/models-and-research/google-labs/pomelli/),
so they can be a shade off, and the live app may have changed since. We did
not sign in to the app for this.

| Part | Value | Source |
|---|---|---|
| Landing background | `#181D00` | Computed |
| App background | `#13140D` | Sampled |
| Card, input | `#1E1F18` | Sampled |
| Campaign card | `#36352F` | Sampled |
| Tonal button | `#48463B` | Sampled |
| Text | `#E5E3D9` | Computed |
| Main button | `#C1CD7D`, label `#2C3400` | Computed (about `#C2CC89` in the app) |
| Glow behind the brand panel | about `#2E301F` at its brightest | Sampled |
| Page titles | Serif italic (Playfair Display on the landing page) | Computed there, by eye in the app |
| Everything else | Google Sans Flex | Computed on the landing page |

Also seen: the logo sits on a light tile, so a black logo stays readable, and
lime is kept for the main action, small icons and the font sample.

## Proposed tokens

| Token | Light today | A. Olive | B. Ink |
|---|---|---|---|
| `background` | `#F5F5F5` | `#13140D` | `#121212` |
| `card` | white | `#1E1F18` | `#1E1E1E` |
| `popover`, `muted`, `secondary`, `accent` | white / light grey | `#2B2C24` | `#2B2B2B` |
| `foreground` | `#212121` | `#E5E3D9` | `#F2F2F2` |
| `muted-foreground` | mid grey | `#A9A89C` | `#A6A6A6` |
| `border` | light grey | `#3A3B31` | `#363636` |
| `input` (field outline) | light grey | `#6F7062` | `#707070` |
| `primary` / its label | `#212121` / white | `#C2CC89` / `#2C3400` | `#D1F48C` / `#212121` |
| `destructive` text / fill | red | `#FFB4A4` / `#4A1F16` | `#FFB3AB` / `#4A1D1A` |
| Page titles | Geist | Playfair Display italic | Geist |

**C. Olive, bright lime** is A with `primary` `#D1F48C` and its label `#2C3400`
(contrast 10.7; the lime is 13.5 on a card). It is mocked with the serif
titles, plus one Campaigns frame in Geist.

Status pills are the same in all three: a dark fill with light text, so
"Approved" doesn't look like a lime button.

| Pill | Fill | Text | Contrast |
|---|---|---|---|
| ok | `#37431A` | `#DDF0A8` | 8.6 |
| info | `#23364F` | `#C3DBFF` | 8.7 |
| check | `#45410F` | `#FFF38A` | 9.2 |
| missing | `#4E2549` | `#FFC9FB` | 8.9 |

Contrast, worst case across A and B: body text 11.0, quiet text 5.8, button
label 7.7, error text 9.7, field outline 3.3. WCAG AA asks for 4.5 for text and 3
for controls.

## What breaks without a code change

| Where | Problem | Fix |
|---|---|---|
| `ui/sonner.tsx` | Toasts are fixed to `theme="light"` | Follow the theme |
| `campaign-page.tsx`, `product-picker.tsx`, `product-ads-tab.tsx` | Product photos use `mix-blend-multiply`, which turns them almost black on a dark tile | A white tile behind the photo in dark. decisions.md (2026-12-08) says normal blend in dark; the code doesn't do it |
| `rail.tsx`, `brand-cards.tsx` | A black transparent logo disappears | A light tile behind logos |
| `shadow-card` and the `rgb(33 33 33/…)` shadows | Invisible on dark | A 1 px border on cards, a darker shadow on floating bars |
| `sweep` in `globals.css` | Its light is `--card`, which is darker than the placeholder in dark, so a dark band passes | A faint white in dark |
| `drift` and `tilt` in `globals.css` | The passing white light is 50%, a flash on dark | Lower it in dark |
| `ui/dialog.tsx` | The 10% black overlay barely shows | About 60% in dark |
| Landing page, `ploy-button.tsx` | `#212121` is written in directly, so text and buttons vanish | Keep the landing page light (recommended), or restyle it |

Also: set `color-scheme: dark`, so scrollbars and the colour picker match, and
make the rail's selected item a raised grey pill with a lime icon. The ads
themselves never change with the theme, nor does the file they download as.

## Switching it on

- The `dark` class goes on `<html>`. A few lines of inline script set it before
  the first paint, from the saved choice or the system setting, so there is no
  white flash. Not a cookie: reading one in the root layout would make every
  page wait for the request. No new library.
- A Light / Dark / System menu at the bottom of the rail, saved per browser.
  On a phone, where the rail is along the bottom, it goes on Home.

## Questions for the owner, answered

1. **Direction and title font**: C, with the serif italic. Logged in decisions.md.
2. **Who gets dark**: the device decides, with the menu (our recommendation).
3. **The landing page**: stays light (our recommendation).

## What was built

The colours are in `.dark` in `src/app/globals.css`. Changes from the proposal:
- `muted`, `secondary` and `accent` are `#32332A` and `popover` is `#24251E`
  (both were `#2B2C24`), so a highlighted row shows inside a menu. Quiet text
  is 5.3 on the lighter one.
- On a phone the theme menu is on the Brand kit page, not Home, because Home
  stays light.
- The passing light on `tilt` was left as it was: it falls on the ad, not the page.

Checked in the browser with sample data, dark: Campaigns, a campaign, the ad
editor, Ads, Product ads and its templates, the Brand kit with a dialog open,
research and the welcome steps, plus a campaign and the Brand kit at phone
width; light: Campaigns and the brand cards. Not checked: a real store's brand.

A white logo with no background colour in the kit can't be seen on the white
tile. It is just as hard to see in light today.

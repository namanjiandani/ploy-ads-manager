# Safe zones for 9:16 ads across placements

Checked 2026-12-06 for the `/safe-area` explainer page. Extends the Meta
findings in [ad-anatomy.md](ad-anatomy.md).

## TL;DR

- **Our band (top 14%, bottom 35%, sides 6%) matches Meta's official figures**
  for Instagram Reels, Instagram Stories and Facebook Stories
  ([IG Reels](https://www.facebook.com/business/ads-guide/update/image/instagram-reels),
  [IG Stories](https://www.facebook.com/business/ads-guide/update/image/instagram-story),
  [FB Stories](https://www.facebook.com/business/ads-guide/update/image/facebook-story)).
  The Marketing API's Reels doc repeats the bottom 35%
  ([Reels ads](https://developers.facebook.com/documentation/ads-commerce/marketing-api/creative/reels-ads)).
- **YouTube Shorts (official):** top 288 px (15%), bottom 672 px (35%),
  left 48 px (4.4%), right 192 px (17.8%) on 1080x1920, read off Google's
  vertical diagram ([PDF](https://services.google.com/fh/files/misc/universalsafezones-youtube.pdf)).
  Google says 9:16 image safe zones are similar to video
  ([Demand Gen specs](https://support.google.com/google-ads/answer/13704860?hl=en)).
- **TikTok publishes templates, not numbers**
  ([video ad specs](https://ads.tiktok.com/help/article/video-ads-specifications?lang=en)).
  Measured from those templates by a secondary source: top 240 px (12.5%),
  bottom 660 px (34%), sides 120 px (11%), right column 180 px (17%); with an
  anchor and a 4-line caption the bottom grows to 1014 px (53%)
  ([ManyPixels](https://www.manypixels.co/blog/social-media-design/tiktok-ad-specs)).
- **A shared band for Meta and YouTube:** top 15%, bottom 35%, left 6%,
  right 18%. TikTok's long-caption case still exceeds it.

## Gaps

- Meta's help article on text overlays and the safe zone
  ([980593475366490](https://www.facebook.com/business/help/980593475366490))
  renders only its title. Facebook Reels Ads Guide pages returned 404.
- No official Snapchat page loaded; third-party figures conflict, so none are
  used.
- [Billo](https://billo.app/blog/meta-ads-safe-zones) says Meta merged the
  Stories and Reels zones in March 2026; not confirmed by Meta.

## Secondary sources

- [Strike Social](https://strikesocial.com/blog/maximize-ad-visibility-and-cut-through-the-noise-with-safe-zone-guides/):
  Reels 269/672/65 px, Shorts 288/672/48/192 px.
- [House of Marketers](https://houseofmarketers.com/guide-to-safe-zones-tiktok-facebook-instagram-stories-reels/):
  same Meta numbers; says Reels ads with a disclaimer need 40% clear at the bottom.
- [Meta for Developers blog](https://developers.facebook.com/blog/post/2024/11/07/unlock-the-power-of-reel-ads/):
  keep the hook and CTA inside the Reels safe zone.

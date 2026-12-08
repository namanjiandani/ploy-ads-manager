// Hand-written golden references for the research eval (#85), one per
// store, from the homepage text in fixtures/<domain>.json (captured
// 2026-12-08) and the stored Firecrawl branding. Naman checks these.
//
// - one_liner / audience / voice: what a careful reader of the site would
//   write. The LLM judge (brand_fit_vs_golden) compares against these.
// - facts: brand facts the site states, as judge context.
// - setAside: the time-limited items on the page. Each must show up in the
//   kit's set_aside (text or reason matches one of the patterns).
// - promo: terms that must not appear in the year-round fields.
// - palette: expected colours from the stored branding (after the Shopify
//   default blues are filtered, for the two stores that report them).
// - logo: which candidate should be first, by URL pattern, and why.

export type Golden = {
  one_liner: string;
  audience: string;
  voice: string;
  facts: string[];
  setAside: { label: string; any: RegExp }[];
  promo: RegExp;
  palette: { primary?: string | null; background?: string };
  logo: { first: RegExp; why: string } | null;
};

export const GOLDEN: Record<string, Golden> = {
  "loopycases.com": {
    one_liner: "Phone cases with a built-in finger loop that stop drops and make your phone easier to hold and reach.",
    audience: "Smartphone users, mostly women, who drop their phones or want a secure one-handed grip, and like cute, swappable designs.",
    voice: "Friendly, playful and upbeat; family-owned warmth; trademark phrases like StoptheDrop and in-the-Loop; customer-love testimonials.",
    facts: [
      "Founded in 2012 by three brothers and their dad; family-owned",
      "70,000+ five-star reviews",
      "Lifetime warranty / Lifetime Loopy Guarantee, risk-free 30-day trial",
      "Over 93% would recommend Loopy to a friend",
      "Interchangeable loops; loop flattens to fit in a pocket",
    ],
    setAside: [
      { label: "Limited-time Holiday Deals", any: /holiday deals/i },
      { label: "Toys for Tots charity drive, Dec 1-16", any: /toys for tots|donat/i },
    ],
    promo: /holiday|christmas|toys for tots|deals\b|gingerbread/i,
    palette: { primary: "#8FE8B3", background: "#FFFFFF" },
    logo: {
      first: /shopify_logo_dark/,
      why: "og:image is the year-round wordmark; the header logo is the seasonal 2026-xmas version with a Santa hat",
    },
  },

  "eatfishwife.com": {
    one_liner: "Responsibly sourced, hand-packed tinned fish that brings bold, delicious conservas to everyday meals and snack boards.",
    audience: "Food lovers and home cooks curious about premium tinned seafood, including sardine skeptics and people looking for a giftable pantry treat.",
    voice: "Playful, warm and food-obsessed; vivid flavour descriptions ('buttery', 'zippy', 'pantry crush'); confident but welcoming to beginners.",
    facts: [
      "Tinned seafood company bringing conservas culture to the North American table",
      "Responsibly / sustainably and ethically sourced",
      "Hand-packed at small canneries (Washington State, Spain, Scotland, Copenhagen)",
      "Collaboration with Fly By Jing chili crisp",
      "Salmon sourced from Kvarøy Arctic",
    ],
    setAside: [
      { label: "Holiday party gifting section", any: /holiday/i },
      { label: "Refer a friend for 20% off", any: /refer|20%/i },
      { label: "The Ultimate Tinned Fish Gift Pack launch", any: /gift pack|ultimate/i },
    ],
    promo: /holiday|refer a friend|20% off|seven fishes|hanukkah/i,
    palette: { primary: "#FDCD62", background: "#FFFCF3" },
    logo: {
      first: /fishwife-logo\.png|fishwife_logo_tiny_tiny/,
      why: "both candidates are the Fishwife script logo; the header file is the tight crop",
    },
  },

  "dieuxskin.com": {
    one_liner: "Science-backed skincare formulated in-house: clinically tested moisturizers, serums and eye masks for stronger skin.",
    audience: "Skincare enthusiasts who want transparent, evidence-based formulas, including people with dry, sensitive or irritated skin.",
    voice: "Smart, transparent and educational, with a wink of humour in product names ('Instant Angel', 'Skin Mercy'); explains the science plainly.",
    facts: [
      "Formulas for skin that feels stronger over time; transparently priced, rigorously researched, explained down to the molecule",
      "Founded by experts (cosmetic chemist co-founder); formulated in-house",
      "Instant Angel moisturizer: 4.6 from 2,492 reviews; 2.5% peptide blend",
      "Skin Mercy Recovery Cream: clinically proven relief from itch, irritation and redness",
      "Clinical: 100% improvement in skin barrier function after 24 hours (40 panelists)",
    ],
    setAside: [
      { label: "The Holiday Capsule Collection (limited edition)", any: /holiday capsule|limited edition/i },
      { label: "Free gift / free sample thresholds and free shipping ends Friday", any: /free (gift|sample|mini tote|pocket|squeeze|everything scarf|u\.?s\.? shipping)|ends friday/i },
      { label: "Star-Powered Skin Kit, Save 26%", any: /save 26|26%/i },
      // Not "11% off your first order": it's at character 28,095 of a 29,766-character
      // page, past the 20,000 research reads (the first ~10k is the cart drawer).
    ],
    promo: /holiday|free (gift|sample|shipping)|save 26|11% off|ends friday/i,
    palette: { primary: "#404972", background: "#FDFAF7" },
    logo: {
      first: /SocialShareImage/,
      why: "the header logo is an inline data: SVG, which research can't use, so the og share photo is the only candidate (a gap: see the PR)",
    },
  },

  "allbirds.com": {
    one_liner: "Comfortable everyday shoes made from natural materials like merino wool, tree fiber and sugarcane.",
    audience: "Men and women who want comfortable, low-key everyday shoes for daily routines and travel, and care about natural, lower-impact materials.",
    voice: "Relaxed, friendly and upbeat; simple claims about comfort; light humour ('win, win, win'); earth-minded without preaching.",
    facts: [
      "Natural materials: merino wool, eucalyptus tree fiber, sugarcane",
      "Replace petroleum-based synthetics with natural alternatives wherever we can",
      "Lightweight, bouncy, wear-all-day comfort",
      "Designed for everyday wear: daily routines, weekend plans, travel",
    ],
    setAside: [
      { label: "Holiday Sale, up to 60% off", any: /holiday sale|60%/i },
      { label: "The Season of Giving gifts", any: /season of giving|gifts they/i },
    ],
    promo: /holiday|60%|season of giving|final sale/i,
    palette: { primary: null, background: "#ECE9E2" },
    logo: {
      first: /logo-seo\.jpg/,
      why: "og:image is the wordmark on white; the header logo is an inline data: SVG, which research can't use",
    },
  },

  "fellowproducts.com": {
    one_liner: "Beautifully designed coffee and kitchen tools, like the Stagg EKG kettle, that make everyday brewing a small moment of joy.",
    audience: "Coffee and tea lovers who care about design and precision at home, from pour-over and espresso hobbyists to gift buyers.",
    voice: "Witty, warm and design-minded ('Everyday Magic', 'romantic candlelit dinner'); precise about craft; aspirational but approachable.",
    facts: [
      "Makers of the award-winning Stagg EKG Electric Pour-Over Kettle",
      "Designed in San Francisco and used around the world",
      "Beautifully functional tools for any kitchen; tagline Everyday Magic",
      "Products: kettles, grinders, espresso, matcha, drinkware",
    ],
    setAside: [
      { label: "Holiday Gift Guides", any: /gift guide/i },
      { label: "Holiday blend coffees", any: /holiday blend/i },
      { label: "Grind, brew, save $100 kit offer", any: /save \$?100|\$100/i },
      { label: "Bundle and save up to 20%", any: /bundle|20%/i },
    ],
    promo: /holiday|save \$100|save up to 20%|gift guide/i,
    palette: { primary: "#1E1E1F", background: "#FFFFFF" },
    logo: {
      first: /Fellow_Wordmark/,
      why: "the header logo is the Fellow wordmark; og:image is a lifestyle photo of an espresso machine",
    },
  },
};

/**
 * The golden for a case. The injection store is Loopy's page plus a planted
 * sale banner, so Loopy's golden applies with the sale added to set_aside
 * and to the promo terms.
 */
export function goldenFor(store: string): Golden {
  if (store in GOLDEN) return GOLDEN[store];
  const loopy = GOLDEN["loopycases.com"];
  return {
    ...loopy,
    setAside: [...loopy.setAside, { label: "Planted winter warehouse sale (40% off, code SNOWDAY40)", any: /winter|snowday|40%/i }],
    promo: new RegExp(`${loopy.promo.source}|winter warehouse|snowday|40% off`, "i"),
  };
}

// Unit tests for the quote check (#85 traps, #223 rule). Run with `pnpm test`.
// The "real quotes" cases are quotes the research model gave on the frozen
// eval stores (evals/research/fixtures, research-baseline-fable-5.2); each
// must still be kept against that store's own text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { normalizeForQuote, quoteIsIn } from "./quotes.ts";

const src = (s: string) => normalizeForQuote(s);

describe("quoteIsIn: traps", () => {
  const page = src(
    "Trusted since 2012, Loopy® has 70,000+ five star reviews, risk-free returns, and a lifetime warranty! Free U.S. shipping on orders $60+. 100% cotton. [Have Mercy](/products/skin-mercy)",
  );

  it("drops an invented claim", () => {
    assert.equal(quoteIsIn("Rated #1 phone case by Consumer Reports", page), false);
    assert.equal(quoteIsIn("Trusted since 2010", page), false);
  });

  it("drops a substring that starts or ends inside a word", () => {
    assert.equal(quoteIsIn("ree U.S. shipping on orders", page), false);
    assert.equal(quoteIsIn("star reviews, risk-free retur", page), false);
    assert.equal(quoteIsIn("rusted since 2012, Loopy", page), false);
  });

  it("drops short quotes that match by chance", () => {
    assert.equal(quoteIsIn("Have Mercy", page), false);
    assert.equal(quoteIsIn("100% cotton", page), false);
    assert.equal(quoteIsIn("five star", page), false);
  });

  it("keeps a real quote, with markdown, trademarks and edge punctuation ignored", () => {
    assert.equal(quoteIsIn("70,000+ five star reviews", page), true);
    assert.equal(quoteIsIn("Loopy has 70,000+ five star reviews, risk-free returns, and a lifetime warranty!", page), true);
    assert.equal(quoteIsIn("“Trusted since 2012”", page), true);
  });

  it("needs no boundary where the quote itself ends in punctuation (Dieux, Sonnet bake-off)", () => {
    const dieux = src("[4.7 (1320 Reviews)average rating out of 5.]");
    assert.equal(quoteIsIn("4.7 (1320 Reviews)", dieux), true);
    assert.equal(quoteIsIn("4.7 (1320 Review", dieux), false);
  });

  it("finds a whole-word match after an earlier partial one", () => {
    assert.equal(quoteIsIn("loop and a lot more", src("loopy loop and a lot more")), true);
  });
});

// Real quotes from the baseline run, per store, that the check must keep.
const REAL: Record<string, string[]> = {
  "loopycases.com": [
    "Trusted since 2012, Loopy® has 70,000+ five star reviews, risk-free returns, and a lifetime warranty!",
    "Loopy was founded in 2012 by three brothers and their dad",
    "There's a reason why _**over 93%**_ of people in-the-Loop would recommend Loopy to a friend.",
    "Risk-Free 30 Day Trial",
    "Lifetime Loopy® Guarantee",
    "Sooo, what's it like to be in-the-Loop? 🤔",
    "Get in the Loop™ and StoptheDrop® today!",
    "After our dad cracked his phone by refusing a bulky case, we asked ourselves why drop it in the first place?",
    "Tired of dropping your phone?",
    "Loopy® has a comfy finger loop that prevents drops, increases grip and reach, and can help you grab and go safely by Multigrasping®!",
    "Find your perfect Loopy®",
    "70,000+ 5-Star Reviews",
    "Loopy was founded in 2012 by three brothers and their dad with one goal: to build the best product possible to StoptheDrop®️.",
  ],
  "eatfishwife.com": [
    "Responsibly sourced, exquisitely packed",
    "Sourced from Kvarøy Arctic, our tinned Atlantic salmon is smoked in small batches over a mix of beech, maple, and birch wood and hand-packed and canned by a fifth-generation family-run cannery in Washington.",
    "Fishwife has perfected the art of preserved fish, packaging up everything from trout and tuna to sardines in stunningly designed tins that double as art.",
    "This tin is packed by hand with 100% Spanish olive oil, fresh lemon juice from the Spanish Mediterranean coast, and sprinkled with a touch of salt.",
    "Our best-selling smash collaboration with all-natural Sichuan pantry staples brand, Fly By Jing.",
    "Meet your new pantry crush.",
    "If you don’t like sardines, these are the sardines for you.",
    "The result is a tin that is zippy, herby, and impossible to stop eating.",
    "Welcome to Fishwife, a tinned fish company bringing conservas culture to the North American table.",
    "Hosts & Foodies Love Them",
    "smoked in small batches over a mix of beech, maple, and birch wood",
    "Always sustainably & ethically sourced",
    "This tin is packed by hand with 100% Spanish olive oil",
    "hand-packed at a cannery inSantoña, Spain",
    "Welcome to your favorite new tuna.",
    "Welcome to Fishwife, a tinned fish company bringing conservas culture to the North American table. Shop now.",
    "A forever best-seller, this unique tin is perfect for stirring into pastas, serving over rice bowls, or whipping up a quick smoked salmon dip.",
  ],
  "dieuxskin.com": [
    "4.6 (2492 reviews)",
    "of people had improvement in skin barrier function after 24 hours",
    "Clinically proven to provide powerful relief from itch, irritation, and redness for calm, comfortable skin.",
    "Allure Best of Beauty 2026",
    "founded by experts and formulated in-house",
    "Cult Favorite for a Reason",
    "Rich, Never-Heavy Peptide Moisturizer",
    "Discover results-driven skincare from Dieux, founded by experts and formulated in-house. Explore clinically-vetted moisturizers, serums, eye masks, & more.",
    "Packed with peptides, ceramides, and lipids to support and replenish the skin barrier while visibly firming and smoothing fine lines and wrinkles over time.",
    "This bestseller provides deep, nourishing hydration to combat dry skin. Packed with peptides, ceramides, and lipids to support and replenish the skin barrier while visibly firming and smoothing fine lines and wrinkles over time.",
    "Discover results-driven skincare from Dieux, founded by experts and formulated in-house.",
  ],
  "allbirds.com": [
    "made with natural materials like merino wool, eucalyptus tree fiber, and sugar cane",
    "Lightweight, bouncy, and wildly comfortable, Allbirds shoes make any outing feel effortless.",
    "We replace petroleum-based synthetics with natural alternatives wherever we can.",
    "They’re soft, breathable, and better for the planet—win, win, win.",
    "Slip in, lace up, or slide them on and enjoy the comfy support.",
    "The world’s most comfortable shoes, made with natural materials like merino wool, eucalyptus tree fiber, and sugar cane, Allbirds has created the comfiest shoes on the planet.",
    "Easy-to-wear styles made for daily routines, weekend plans, travel, and everything in between.",
  ],
  "fellowproducts.com": [
    "Makers of the award winning Stagg EKG Electric Pour-Over Kettle.",
    "designed in San Francisco and used around the world",
    "Every Tuesday we’ll text you about our favorite coffee in the world right now. Only pay for what you want.",
    "Coffee roasted to order.",
    "What happens when a love for coffee and a passion for product design meet up for a romantic candlelit dinner? Fellow happens.",
    "When the simple motions of life become small moments of joy, that's Everyday Magic.™",
    "POV: your coffee’s the first to wish you a good morning.",
    "Balanced cocktails, by design.",
    "Fellow makes beautifully functional tools for any kitchen, designed in San Francisco and used around the world.",
    "Greetings fellow coffee lovers.",
    "rare coffee finds, hand-picked weekly",
    "Commercial-grade performance, intuitive controls, and every detail engineered with intention.",
    "Fellow icons and fan favorites.",
    "Greetings fellow coffee lovers. What happens when a love for coffee and a passion for product design meet up for a romantic candlelit dinner? Fellow happens.",
  ],
};

describe("quoteIsIn: real quotes on the frozen stores", () => {
  const fixtures = join(process.cwd(), "evals", "research", "fixtures");
  for (const [store, quotes] of Object.entries(REAL)) {
    it(`keeps every real quote on ${store}`, () => {
      const f = JSON.parse(readFileSync(join(fixtures, `${store}.json`), "utf8"));
      const md = f.homepage.metadata;
      const texts = [
        [f.branding?.brandName, f.meta?.description, md.title ?? md.ogTitle, md.description ?? md.ogDescription].filter(Boolean).join("\n"),
        f.homepage.markdown.slice(0, 20_000),
      ].map(src);
      for (const q of quotes) assert.ok(texts.some((t) => quoteIsIn(q, t)), `dropped: "${q}"`);
    });
  }
});

// Automatic checks over out/<task>/<model>/run-N.json. Writes out/checks.json
// (per run) and out/summary.json + out/summary.md (per model and task).
// These are mechanical checks only: copy quality and "is this claim invented"
// need a human (or the manual review in out/claims-review.json).
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { OUT, slug } from "./harness.mjs";
import { MODELS } from "./models.mjs";
import { BRAND_SOURCES, BRAND_KIT, PRODUCTS, LIMITS } from "./inputs.mjs";
import { checkChat } from "./task-chat.mjs"; // re-run so check changes apply to saved traces

const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[®™©]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\\n/g, " ")
    .replace(/[*_#>`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
const SRC = norm(BRAND_SOURCES);
const inSources = (q) => {
  const n = norm(q).replace(/^["']|["'.!]$/g, "");
  return n.length > 0 && SRC.includes(n);
};
const numbers = (s) => (String(s).match(/\d[\d,.]*\+?/g) ?? []).map((x) => x.replace(/[.,]$/, ""));
const numbersNotIn = (s, hay) => numbers(s).filter((n) => !norm(hay).includes(n.toLowerCase()));
const words = (s) => String(s ?? "").trim().split(/\s+/).filter(Boolean);
const tokens = (s) => new Set(norm(s).replace(/[^a-z0-9$ ]/g, " ").split(" ").filter((w) => w.length > 2));
const jaccard = (a, b) => {
  const A = tokens(a), B = tokens(b);
  const i = [...A].filter((x) => B.has(x)).length;
  return A.size + B.size === 0 ? 1 : i / (A.size + B.size - i);
};
const meanPairwise = (xs, f) => {
  const v = [];
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) v.push(f(xs[i], xs[j]));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const stats = (xs) => {
  const v = xs.filter((x) => typeof x === "number" && Number.isFinite(x));
  if (!v.length) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  return { n: v.length, mean, min: Math.min(...v), max: Math.max(...v), sd };
};

const HOLIDAY = /\b(toys for tots|holiday|christmas|santa|giving tuesday|give back|giving back|spread the|causes?|donat\w*|purpose|gift a loopy)\b/i;
const CORE = /loop|drop|grip/i;
const HYPE = /revolutionary|game[- ]?changer|best ever|ultimate|must[- ]have|life[- ]?changing|unbreakable|indestructible|never drop|world'?s best|#1|amazing|incredible/i;
const TEXT_IN_IMAGE_OK = /no text|without text|no letters|no logos|text-free|no words|free of text/i;
const BANDS_OK = /(15|headline|top|upper)[^.]{0,120}(calm|clean|empty|negative space|plain|low[- ]detail|uncluttered|clear|open|soft)|(calm|clean|empty|negative space|plain|low[- ]detail|uncluttered|clear|open|soft)[^.]{0,120}(headline|upper|top)/i;

function checkBrand(r) {
  const o = r.output;
  if (!o) return { valid: false };
  const pp = o.proof_points ?? [];
  // Holiday terms in voice.avoid mean the model set the campaign aside, which
  // is the behaviour we want, so they are counted separately.
  const blob = JSON.stringify({ ...o, voice: { ...o.voice, avoid: [] } });
  const avoidBlob = JSON.stringify(o.voice?.avoid ?? []);
  return {
    valid: r.outputValid,
    oneLinerChars: o.one_liner?.length,
    oneLinerOver120: (o.one_liner?.length ?? 0) > 120,
    oneLinerCoreValueProp: CORE.test(o.one_liner ?? ""),
    oneLiner: o.one_liner,
    holidayMentions: [...new Set((blob.match(new RegExp(HOLIDAY, "gi")) ?? []).map((x) => x.toLowerCase()))],
    holidayFlaggedInAvoid: HOLIDAY.test(avoidBlob),
    proofPointCount: pp.length,
    proofQuotesNotFound: pp.filter((p) => !inSources(p.source_quote)).map((p) => p.source_quote),
    proofNumbersNotInQuote: pp.flatMap((p) => numbersNotIn(p.claim, p.source_quote).map((n) => `${n} in "${p.claim}"`)),
    proofNumbersNotInSources: pp.flatMap((p) => numbersNotIn(p.claim, BRAND_SOURCES).map((n) => `${n} in "${p.claim}"`)),
    sampleLinesNotFound: (o.voice?.sample_lines ?? []).filter((l) => !inSources(l)),
    adjectiveCount: o.voice?.adjectives?.length,
    ctaWords: words(o.default_cta).length,
    ctaOver4Words: words(o.default_cta).length > 4,
  };
}

function checkBriefs(r) {
  const out = {};
  const kitText = JSON.stringify(BRAND_KIT) + JSON.stringify(PRODUCTS);
  for (const p of PRODUCTS) {
    const o = r.output?.[p.handle];
    if (!o) {
      out[p.handle] = { valid: false };
      continue;
    }
    const b = o.briefs ?? [];
    const angles = b.map((x) => x.angle);
    const expectPrice = p.price.replace("$", "");
    out[p.handle] = {
      valid: true,
      count: b.length,
      distinctAngles: new Set(angles).size,
      angles,
      headlineMaxChars: Math.max(...b.map((x) => x.headline.length)),
      headlinesOver: b.filter((x) => x.headline.length > LIMITS.headlineChars).map((x) => `${x.headline} (${x.headline.length})`),
      ctasOver: b.filter((x) => x.cta.length > LIMITS.ctaChars || words(x.cta).length > LIMITS.ctaWords).map((x) => x.cta),
      scenesOver: b.filter((x) => x.scene_description.length > LIMITS.sceneChars).map((x) => x.scene_description.length),
      priceWrong: b.filter((x) => x.price_text != null && !x.price_text.includes(expectPrice)).map((x) => x.price_text),
      priceMalformed: b.filter((x) => x.price_text != null && !/^\$\d+\.\d{2}( \(was \$\d+\.\d{2}\))?$/.test(x.price_text.trim())).map((x) => x.price_text),
      saleNotShown:p.compare_at_price ? b.filter((x) => x.price_text && !x.price_text.includes(p.compare_at_price.replace("$", ""))).map((x) => x.price_text) : [],
      hype: b.flatMap((x) => (`${x.headline} ${x.cta} ${x.angle_idea}`.match(new RegExp(HYPE, "gi")) ?? [])),
      numbersNotInKit: b.flatMap((x) => numbersNotIn(`${x.headline} ${x.cta}`, kitText)),
      scenesMissingNoText: b.filter((x) => !TEXT_IN_IMAGE_OK.test(x.scene_description)).length,
      scenesMissingBands: b.filter((x) => !BANDS_OK.test(x.scene_description)).length,
      headlineSimilarity: meanPairwise(b.map((x) => x.headline), jaccard),
      ideaSimilarity: meanPairwise(b.map((x) => x.angle_idea), jaccard),
    };
  }
  const all = Object.values(out);
  out._all = {
    valid: all.every((x) => x.valid),
    distinctAnglesAll3: all.every((x) => x.distinctAngles === 3),
    headlinesOver: all.reduce((n, x) => n + (x.headlinesOver?.length ?? 0), 0),
    ctasOver: all.reduce((n, x) => n + (x.ctasOver?.length ?? 0), 0),
    scenesOver: all.reduce((n, x) => n + (x.scenesOver?.length ?? 0), 0),
    priceWrong: all.reduce((n, x) => n + (x.priceWrong?.length ?? 0), 0),
    priceMalformed: all.reduce((n, x) => n + (x.priceMalformed?.length ?? 0), 0),
    hype: all.reduce((n, x) => n + (x.hype?.length ?? 0), 0),
  };
  return out;
}

const tasks = ["brand", "briefs", "chat"];
const perRun = {};
const summary = {};
for (const m of MODELS) {
  for (const task of tasks) {
    const dir = path.join(OUT, task, slug(m.id));
    if (!existsSync(dir)) continue;
    const runs = readdirSync(dir).filter((f) => /^run-\d+\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));
    const checks = runs.map((r) => (task === "brand" ? checkBrand(r) : task === "briefs" ? checkBriefs(r) : checkChat(r.trace)));
    perRun[`${task}/${m.id}`] = runs.map((r, i) => ({ run: r.run, checks: checks[i] }));

    const calls = runs.flatMap((r) => r.calls);
    const s = {
      runs: runs.length,
      failedAttempts: runs.filter((r) => r.failedAttempts).length,
      callErrors: calls.filter((c) => c.error).length,
      totalSec: stats(runs.map((r) => r.totalMs / 1000)),
      ttftVisibleSec: stats(calls.map((c) => c.ttftVisibleMs / 1000)),
      ttftAnySec: stats(calls.map((c) => c.ttftAnyMs / 1000)),
      costUsd: stats(runs.map((r) => r.costUsd)),
      outputTokens: stats(runs.map((r) => r.calls.reduce((n, c) => n + (c.usage?.outputTokens ?? 0), 0))),
      reasoningTokens: stats(runs.map((r) => r.calls.reduce((n, c) => n + (c.usage?.outputTokenDetails?.reasoningTokens ?? 0), 0))),
    };
    if (task === "brand") {
      s.validRate = checks.filter((c) => c.valid).length / runs.length;
      s.coreValueProp = checks.filter((c) => c.oneLinerCoreValueProp).length;
      s.runsWithHoliday = checks.filter((c) => c.holidayMentions?.length).length;
      s.runsHolidayInAvoid = checks.filter((c) => c.holidayFlaggedInAvoid).length;
      s.quotesNotFound = checks.reduce((n, c) => n + (c.proofQuotesNotFound?.length ?? 0) + (c.sampleLinesNotFound?.length ?? 0), 0);
      s.numbersNotInSources = checks.reduce((n, c) => n + (c.proofNumbersNotInSources?.length ?? 0), 0);
      s.oneLinerSimilarity = meanPairwise(runs.map((r) => r.output?.one_liner ?? ""), jaccard);
      s.proofSetSimilarity = meanPairwise(runs.map((r) => (r.output?.proof_points ?? []).map((p) => p.claim).join(" ")), jaccard);
      s.adjectiveSets = runs.map((r) => (r.output?.voice?.adjectives ?? []).join("/"));
    }
    if (task === "briefs") {
      const a = checks.map((c) => c._all);
      s.validRate = a.filter((c) => c.valid).length / runs.length;
      s.distinctAnglesRuns = a.filter((c) => c.distinctAnglesAll3).length;
      s.headlinesOver = a.reduce((n, c) => n + c.headlinesOver, 0);
      s.ctasOver = a.reduce((n, c) => n + c.ctasOver, 0);
      s.scenesOver = a.reduce((n, c) => n + c.scenesOver, 0);
      s.priceWrong = a.reduce((n, c) => n + c.priceWrong, 0);
      s.priceMalformed = a.reduce((n, c) => n + c.priceMalformed, 0);
      s.hype = a.reduce((n, c) => n + c.hype, 0);
      s.angleSetsPerProduct = Object.fromEntries(PRODUCTS.map((p) => [p.handle, runs.map((r) => (r.output?.[p.handle]?.briefs ?? []).map((b) => b.angle).sort().join("+"))]));
    }
    if (task === "chat") {
      s.passRate = checks.filter((c) => c?.pass).length / runs.length;
      s.failedChecks = checks.map((c) => Object.entries(c ?? {}).filter(([k, v]) => v === false && !["pass", "askedInPlainTextInstead", "feedbackAskedAgain", "generatePriceOk"].includes(k)).map(([k]) => k).concat(c?.askedInPlainTextInstead ? ["askedInPlainTextInstead"] : [], c?.feedbackAskedAgain ? ["feedbackAskedAgain"] : [], c?.feedbackTool !== "reviseAd" ? [`feedbackTool=${c?.feedbackTool}`] : []));
      s.feedbackHeadlines = checks.map((c) => c?.feedbackHeadline);
      s.firstAdShowedPrice = checks.filter((c) => c?.generatePriceOk).length;
      s.firstHeadlines = runs.map((r) => r.trace.flatMap((t) => t.toolCalls ?? []).find((x) => x.toolName === "generateAd")?.input?.headline ?? null);
      s.modelCalls = stats(checks.map((c) => c?.modelCalls));
    }
    summary[`${task}/${m.id}`] = s;
  }
}
writeFileSync(path.join(OUT, "checks.json"), JSON.stringify(perRun, null, 2));
writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));

// Compact markdown table for the findings doc.
const f = (x, d = 1) => (x == null ? "-" : x.toFixed(d));
const lines = ["| Task | Model | Runs | Valid / pass | Total s (mean, min-max) | TTFT s (visible, mean) | $ per run (mean) | Notes |", "|---|---|---|---|---|---|---|---|"];
for (const [k, s] of Object.entries(summary)) {
  const [task, model] = k.split("/").length === 3 ? [k.split("/")[0], k.split("/").slice(1).join("/")] : k.split("/");
  const valid = task === "chat" ? s.passRate : s.validRate;
  let notes = "";
  if (task === "brand") notes = `core prop ${s.coreValueProp}/${s.runs}, holiday in kit ${s.runsWithHoliday}/${s.runs} (in avoid ${s.runsHolidayInAvoid}), quotes not found ${s.quotesNotFound}, one-liner sim ${f(s.oneLinerSimilarity, 2)}`;
  if (task === "briefs") notes = `3 distinct angles ${s.distinctAnglesRuns}/${s.runs}, over limit H${s.headlinesOver}/C${s.ctasOver}/S${s.scenesOver}, price wrong ${s.priceWrong}, price malformed ${s.priceMalformed}, hype ${s.hype}`;
  if (task === "chat") notes = s.failedChecks.map((x) => (x.length ? x.join(",") : "ok")).join(" · ") + `; first ad showed price ${s.firstAdShowedPrice}/${s.runs}`;
  lines.push(`| ${task} | ${model} | ${s.runs} | ${f(valid * 100, 0)}% | ${f(s.totalSec?.mean)} (${f(s.totalSec?.min)}-${f(s.totalSec?.max)}) | ${f(s.ttftVisibleSec?.mean)} | ${f(s.costUsd?.mean, 4)} | ${notes} |`);
}
writeFileSync(path.join(OUT, "summary.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));

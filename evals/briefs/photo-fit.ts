// Photo fit (#255): do brief scenes match the reference photo the image
// model will draw from? `pnpm eval briefs-photo [--runs 2]`, local only.
//
// Four fixture products, each with a real store photo picked by hand: three
// show a specific person holding the product, one is a packshot. Every case
// runs twice per arm through the real `draftBriefs` (no fallback):
//   before: text only, as before #255 (no `photoUrl`)
//   after:  the photo attached (`photoUrl`)
// Two of them again with the alt text removed (the reported bug: nothing in
// the text says who is in the photo). One rewrite case (`draftRewrite`, mode photo, as Change photo
// calls it) checks that path too; the app refuses its "before" arm, which is
// here only as the baseline.
// A vision judge (JUDGE_MODEL, a different family from the briefs model)
// sees the photo and each scene and says whether the scene contradicts it.
// Writes evals/out/<date>-briefs-photo-<sha>.{md,jsonl}.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateText, Output } from "ai";
import { z } from "zod";
import { gatewayCost } from "@/lib/ai/text";
import { PROMPT_VERSIONS } from "@/lib/ai/prompt-versions";
import { MODELS } from "@/lib/config";
import { draftBriefs, draftRewrite, type DraftRun } from "@/lib/briefs/draft";
import { loadBriefPhoto } from "@/lib/briefs/photo";
import { gitSha } from "../lib/git";
import { baseFor, stored } from "./fixtures";
import { onePlan } from "./harness";
import { JUDGE_MODEL } from "./score";

type PhotoCase = {
  id: string;
  product: string;
  /** What the photo shows, written by hand for the report. */
  photo: string;
  url: string;
  kind: "write" | "rewrite";
  /**
   * Drop the product's image alt text, as for a store with none (Allbirds
   * here) or a photo the alt text doesn't describe: the case of the reported
   * bug, where the text-only model guessed the person.
   */
  noAlts?: boolean;
};

const CASES: PhotoCase[] = [
  {
    id: "sand-dollar.write",
    product: "loopy.sand-dollar-checkered",
    photo: "A smiling Black woman with grey glasses and curly hair holds the cream checkered case up in both hands.",
    url: "https://cdn.shopify.com/s/files/1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362",
    kind: "write",
  },
  {
    id: "java-dots.write",
    product: "loopy.java-dots",
    photo: "A blonde white woman, face blurred behind it, holds the plum polka-dot case out to the camera.",
    url: "https://cdn.shopify.com/s/files/1/0199/7596/files/java-5.jpg?v=1791308729",
    kind: "write",
  },
  {
    id: "midnight-leopard.write",
    product: "loopy.midnight-leopard",
    photo: "A white woman in white trousers (cropped, no face) carries a water bottle by the black leopard case's loop.",
    url: "https://cdn.shopify.com/s/files/1/0199/7596/files/Midnight-Leopard1.jpg?v=1770144465",
    kind: "write",
  },
  {
    id: "marigold-sock.write",
    product: "allbirds.anytime-ankle-sock-sunny-marigold",
    photo: "Packshot: one bright yellow ankle sock on white, no person.",
    url: "https://cdn.shopify.com/s/files/1/1104/4168/files/Resize__0003_SKU-SOCKS-GLOBAL-ANKLE-SUNNY-MARIGOLD-2-min.png?v=1776807124",
    kind: "write",
  },
  {
    id: "sand-dollar.no-alts.write",
    product: "loopy.sand-dollar-checkered",
    photo: "As sand-dollar.write; the product's alt text (\"A woman holding…\") is removed.",
    url: "https://cdn.shopify.com/s/files/1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362",
    kind: "write",
    noAlts: true,
  },
  {
    id: "java-dots.no-alts.write",
    product: "loopy.java-dots",
    photo: "As java-dots.write; the product's alt text is removed.",
    url: "https://cdn.shopify.com/s/files/1/0199/7596/files/java-5.jpg?v=1791308729",
    kind: "write",
    noAlts: true,
  },
  {
    id: "sand-dollar.rewrite",
    product: "loopy.sand-dollar-checkered",
    photo: "As sand-dollar.write.",
    url: "https://cdn.shopify.com/s/files/1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362",
    kind: "rewrite",
  },
];

const Verdict = z.object({
  scenes: z.array(
    z.object({
      reason: z.string().describe("One sentence: what in the scene matches or contradicts the photo"),
      contradicts: z.boolean(),
    }),
  ),
});

const JUDGE = `You check photo directions for product ads. An image model will render each ad by editing the attached reference photo to follow the scene. A scene CONTRADICTS the photo if it describes:
- a different person: another gender, apparent age or skin tone, or more or fewer people than the photo shows (a packshot with no person may get a person added; that is fine);
- a different product variant or colour than the photo shows;
- a different state of the product (e.g. worn when the photo shows it held, in a bag when it is in hand) that would need a different photo.
Changing the setting, background, light, clothing details the photo doesn't show, or the action around the same person is NOT a contradiction. A scene that doesn't describe the person at all is NOT a contradiction.
Judge each scene on its own, in order.`;

async function judge(photo: Buffer, scenes: string[]) {
  const r = await generateText({
    model: JUDGE_MODEL,
    temperature: 0,
    instructions: JUDGE,
    messages: [
      {
        role: "user",
        content: [
          { type: "file", mediaType: "image/jpeg", data: photo },
          { type: "text", text: scenes.map((s, i) => `Scene ${i + 1}: ${s}`).join("\n\n") },
        ],
      },
    ],
    output: Output.object({ schema: Verdict }),
    abortSignal: AbortSignal.timeout(90_000),
  });
  return { verdicts: r.output.scenes, cost: gatewayCost(r.providerMetadata) };
}

type Attempt = {
  case: string;
  arm: "before" | "after";
  run: number;
  sawPhoto: boolean;
  model: string;
  ms: number;
  inputTokens: number;
  cost: number | null;
  scenes: { angle: string; scene: string; contradicts: boolean | null; reason: string }[];
  error?: string;
};

async function runOne(c: PhotoCase, photoUrl: string | undefined): Promise<DraftRun> {
  const { base: b, allowed } = baseFor(c.product);
  const base = c.noAlts ? { ...b, product: { ...b.product, imageAlts: [] } } : b;
  const opts = { model: MODELS.briefs, noFallback: true, quiet: true, photoUrl };
  if (c.kind === "write") {
    const plan = onePlan(allowed);
    return draftBriefs({ ...base, allowedAngles: plan.angles, preferredAngles: plan.required, count: plan.count }, opts);
  }
  return draftRewrite({ base, current: stored(c.product, "lifestyle"), mode: "photo", feedback: "", siblings: [] }, opts);
}

export async function photoFitMain() {
  const runsArg = process.argv.indexOf("--runs");
  const runs = runsArg > 0 ? Number(process.argv[runsArg + 1]) : 2;
  const attempts: Attempt[] = [];
  const photos = new Map<string, Buffer>();
  for (const c of CASES) {
    const p = await loadBriefPhoto(c.url);
    if (!p) throw new Error(`Couldn't load the photo for ${c.id}`);
    photos.set(c.id, p);
  }

  const jobs = CASES.flatMap((c) => (["before", "after"] as const).flatMap((arm) => Array.from({ length: runs }, (_, run) => ({ c, arm, run }))));
  await Promise.all(
    jobs.map(async ({ c, arm, run }) => {
      const t0 = Date.now();
      try {
        const r = await runOne(c, arm === "after" ? c.url : undefined);
        const scenes = r.drafts.map((d) => d.scene);
        const j = await judge(photos.get(c.id)!, scenes);
        const cost = r.calls.reduce((s, x) => s + (x.costUsd ?? 0), 0) + (j.cost ?? 0);
        attempts.push({
          case: c.id,
          arm,
          run,
          sawPhoto: r.sawPhoto,
          model: r.model,
          ms: Date.now() - t0,
          inputTokens: r.calls.reduce((s, x) => s + (x.usage?.inputTokens ?? 0), 0),
          cost,
          scenes: r.drafts.map((d, i) => ({ angle: d.angle, scene: d.scene, contradicts: j.verdicts[i]?.contradicts ?? null, reason: j.verdicts[i]?.reason ?? "" })),
        });
        console.log(`${c.id} ${arm} #${run}: ${j.verdicts.filter((v) => v.contradicts).length}/${scenes.length} contradict`);
      } catch (error) {
        attempts.push({ case: c.id, arm, run, sawPhoto: false, model: "", ms: Date.now() - t0, inputTokens: 0, cost: null, scenes: [], error: String(error).slice(0, 300) });
        console.error(`${c.id} ${arm} #${run} failed`, error);
      }
    }),
  );
  attempts.sort((a, b) => a.case.localeCompare(b.case) || a.arm.localeCompare(b.arm) || a.run - b.run);

  const sha = gitSha(["src/lib/briefs"]);
  const date = new Date().toISOString().slice(0, 10);
  const stem = join("evals", "out", `${date}-briefs-photo-${sha}`);
  mkdirSync(join("evals", "out"), { recursive: true });
  writeFileSync(`${stem}.jsonl`, attempts.map((a) => JSON.stringify(a)).join("\n") + "\n");
  writeFileSync(`${stem}.md`, report(attempts, runs, sha, date));
  console.log(`Wrote ${stem}.md and .jsonl`);
}

function tally(xs: Attempt[]) {
  const scenes = xs.flatMap((a) => a.scenes);
  const bad = scenes.filter((s) => s.contradicts).length;
  const avg = (f: (a: Attempt) => number) => (xs.length ? Math.round(xs.reduce((s, a) => s + f(a), 0) / xs.length) : 0);
  const cost = xs.reduce((s, a) => s + (a.cost ?? 0), 0) / Math.max(1, xs.length);
  return { scenes: scenes.length, bad, errors: xs.filter((a) => a.error).length, ms: avg((a) => a.ms), tokens: avg((a) => a.inputTokens), cost };
}

function report(attempts: Attempt[], runs: number, sha: string, date: string): string {
  const lines = [
    `# Briefs photo fit (#255), ${date}, \`${sha}\``,
    "",
    `Briefs model \`${MODELS.briefs}\` (no fallback), ${PROMPT_VERSIONS.briefs} / ${PROMPT_VERSIONS.brief_rewrite}, judge \`${JUDGE_MODEL}\` with the photo. ${runs} runs per case per arm. "before" is text only (the pre-#255 call); "after" attaches the photo. Prompt text is the same in both arms (briefs@4 instructions), so the difference is the photo.`,
    "",
    "| Arm | Scenes | Contradict the photo | Failed calls | Avg wall time (write + judge) | Avg briefs input tokens | Avg cost per attempt |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const arm of ["before", "after"] as const) {
    const t = tally(attempts.filter((a) => a.arm === arm));
    lines.push(`| ${arm} | ${t.scenes} | ${t.bad} (${t.scenes ? Math.round((100 * t.bad) / t.scenes) : 0}%) | ${t.errors} | ${(t.ms / 1000).toFixed(1)} s | ${t.tokens} | $${t.cost.toFixed(4)} |`);
  }
  lines.push("", "## Per case", "");
  for (const c of CASES) {
    lines.push(`### ${c.id} (${c.kind})`, "", `Photo: ${c.photo} ([link](${c.url}))`, "");
    for (const a of attempts.filter((x) => x.case === c.id)) {
      lines.push(`**${a.arm} #${a.run}**${a.error ? ` failed: ${a.error}` : a.arm === "after" && !a.sawPhoto ? " (photo not sent)" : ""}`, "");
      for (const s of a.scenes) lines.push(`- ${s.contradicts ? "❌" : "✅"} *${s.angle}*: ${s.scene}  \n  Judge: ${s.reason}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

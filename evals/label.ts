// `pnpm eval:label images` (Track 5): blind pairs and sets of finished ads,
// see evals/images/label-server.ts.
//
// `pnpm eval:label briefs` (#226): a local page for labeling blind pairs of
// saved brief answers, to calibrate the briefs judge. No model calls.
//
//   pnpm eval:label briefs                       resume evals/briefs/calibration.json
//   pnpm eval:label briefs --new [--n 15] --pair old.jsonl new.jsonl [--pair ...]
//
// --new builds the pairs (default: the briefs@1 baseline vs the newest
// briefs run in evals/out). Then open http://localhost:4377: A / B / Tie
// (keys 1 / 2 / 3), a one-line reason, Enter to save. Every label is written
// to calibration.json at once, so closing the page loses nothing.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { imagesLabelMain } from "./images/label-server";
import { blindView, buildPairs, CALIBRATION_PATH, loadCalibration, saveCalibration, type Calibration, type Verdict } from "./briefs/calibration";

const PORT = 4377;
const OUT = join(process.cwd(), "evals", "out");
const BASELINE = join(OUT, "2026-12-08-briefs-65e5897.jsonl");

function argAll(name: string, width: number): string[][] {
  const out: string[][] = [];
  process.argv.forEach((a, i) => {
    if (a === `--${name}`) out.push(process.argv.slice(i + 1, i + 1 + width));
  });
  return out;
}

/** The newest full briefs run on the default model (no model or --only suffix). */
function newestRun(): string {
  const runs = readdirSync(OUT)
    .filter((f) => /^\d{4}-\d{2}-\d{2}-briefs-[0-9a-f]{7}\.jsonl$/.test(f) && !f.includes("65e5897"))
    .map((f) => join(OUT, f))
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);
  if (!runs.length) throw new Error("No briefs run to compare with the baseline; pass --pair old.jsonl new.jsonl");
  return runs[runs.length - 1];
}

function main() {
  if (process.argv[2] === "images") return imagesLabelMain();
  if (process.argv[2] !== "briefs") {
    console.error("Usage: pnpm eval:label briefs [--new] [--n 15] [--pair old.jsonl new.jsonl]...\n       pnpm eval:label images [--tally]");
    process.exit(1);
  }
  let cal = loadCalibration();
  if (process.argv.includes("--new") || !cal) {
    const given = argAll("pair", 2).filter((p) => p.length === 2) as [string, string][];
    const runPairs = given.length ? given : [[BASELINE, newestRun()] as [string, string]];
    const n = Number(process.argv[process.argv.indexOf("--n") + 1]) || 15;
    cal = { created: new Date().toISOString(), pairs: buildPairs(runPairs, n) };
    saveCalibration(cal);
    console.log(`Built ${cal.pairs.length} blind pairs from ${runPairs.map(([a, b]) => `${a.split("/").pop()} vs ${b.split("/").pop()}`).join("; ")}.`);
  }
  const state: Calibration = cal;
  const html = readFileSync(join(process.cwd(), "evals", "briefs", "label.html"), "utf8");

  const server = createServer((req, res) => {
    const send = (code: number, body: string, type = "application/json") => {
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    if (req.method === "GET" && req.url === "/") return send(200, html, "text/html; charset=utf-8");
    if (req.method === "GET" && req.url === "/api/pairs") return send(200, JSON.stringify(state.pairs.map(blindView)));
    if (req.method === "POST" && req.url === "/api/label") {
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        try {
          const { id, pick, reason } = JSON.parse(body) as { id: string; pick: Verdict; reason: string };
          const p = state.pairs.find((x) => x.id === id);
          if (!p || !["A", "B", "tie"].includes(pick)) return send(400, JSON.stringify({ error: "bad label" }));
          p.human = { pick, reason: String(reason ?? "").trim().slice(0, 500), at: new Date().toISOString() };
          saveCalibration(state);
          send(200, JSON.stringify({ ok: true, labeled: state.pairs.filter((x) => x.human).length, total: state.pairs.length }));
        } catch {
          send(400, JSON.stringify({ error: "bad json" }));
        }
      });
      return;
    }
    send(404, JSON.stringify({ error: "not found" }));
  });
  server.listen(PORT, "127.0.0.1", () => {
    const done = state.pairs.filter((x) => x.human).length;
    console.log(`Labeling ${state.pairs.length} pairs (${done} done) at http://localhost:${PORT}. Labels save to ${CALIBRATION_PATH.replace(process.cwd() + "/", "")}. Ctrl-C to stop.`);
  });
}

main();

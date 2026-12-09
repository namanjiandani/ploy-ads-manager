// `pnpm eval:label images` (Track 5): the blind image label page, the Track 3
// pattern (evals/label.ts) for finished ads. Serves evals/images/label.html,
// the opaque JPEGs in evals/images/label-set/img/, and saves every label to
// evals/images/labels.json at once, so closing the page loses nothing.
//
//   pnpm eval:label images            label at http://localhost:4378
//   pnpm eval:label images --tally    print the result so far and exit
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, normalize } from "node:path";
import { blindItems, LABEL_SET_DIR, LABELS_PATH, loadLabels, loadLabelSet, saveLabels, tally, type PairPick } from "./labels";

const PORT = 4378;

export function imagesLabelMain() {
  const set = loadLabelSet();
  if (!set) {
    console.error("No label set: run `pnpm eval art-images --plans <bakeoff.jsonl>` first (writes evals/images/label-set/).");
    process.exit(1);
  }
  const labels = loadLabels(set);
  if (process.argv.includes("--tally")) {
    console.log(tally(set, labels));
    return;
  }
  const html = readFileSync(join(process.cwd(), "evals", "images", "label.html"), "utf8");

  const server = createServer((req, res) => {
    const send = (code: number, body: string | Buffer, type = "application/json") => {
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    const url = req.url ?? "/";
    if (req.method === "GET" && url === "/") return send(200, html, "text/html; charset=utf-8");
    if (req.method === "GET" && url === "/api/items") return send(200, JSON.stringify(blindItems(set, labels)));
    if (req.method === "GET" && url.startsWith("/img/")) {
      const rel = normalize(url.slice(1).split("?")[0]);
      const path = join(LABEL_SET_DIR, rel);
      if (!rel.startsWith("img/") || !path.startsWith(LABEL_SET_DIR) || !existsSync(path)) return send(404, "not found", "text/plain");
      return send(200, readFileSync(path), "image/jpeg");
    }
    if (req.method === "POST" && url === "/api/label") {
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        try {
          const b = JSON.parse(body) as { kind: "pair" | "set"; id: string; pick?: PairPick; variety?: number; reason?: string };
          const reason = String(b.reason ?? "").trim().slice(0, 500);
          const at = new Date().toISOString();
          if (b.kind === "pair") {
            const p = set.pairs.find((x) => x.id === b.id);
            if (!p || !b.pick || !["left", "right", "tie"].includes(b.pick)) return send(400, JSON.stringify({ error: "bad label" }));
            const winner = b.pick === "tie" ? null : b.pick === "left" ? p.left.source : p.right.source;
            labels.pairs[p.id] = { id: p.id, sources: { left: p.left.source, right: p.right.source }, pick: b.pick, winner, reason, at };
          } else {
            const s = set.sets.find((x) => x.id === b.id);
            if (!s || ![1, 2, 3].includes(Number(b.variety))) return send(400, JSON.stringify({ error: "bad label" }));
            labels.sets[s.id] = { id: s.id, product: s.product, source: s.source, variety: Number(b.variety) as 1 | 2 | 3, reason, at };
          }
          saveLabels(labels);
          send(200, JSON.stringify({ ok: true }));
        } catch {
          send(400, JSON.stringify({ error: "bad json" }));
        }
      });
      return;
    }
    send(404, JSON.stringify({ error: "not found" }));
  });
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Labeling ${set.pairs.length} pairs and ${set.sets.length} sets at http://localhost:${PORT}. Labels save to ${LABELS_PATH.replace(process.cwd() + "/", "")}. Ctrl-C to stop.`);
    console.log(tally(set, labels));
  });
}

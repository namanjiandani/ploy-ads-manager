// Scores the pasted marks (out/marks.txt) against the hidden key in sheet.html.
import { readFileSync } from "node:fs";
const dir = new URL(".", import.meta.url);
const html = readFileSync(new URL("sheet.html", dir), "utf8");
const KEY = JSON.parse(html.match(/KEY\s*=\s*(\{.*?\})\s*[;\n]/s)[1]);
const kinds = {};
for (const line of readFileSync(new URL("out/marks.txt", dir), "utf8").trim().split("\n")) {
  const [id, rest] = line.split(": ");
  const k = KEY[id];
  const t = (kinds[k.kind] ??= { ads: 0, run: 0, dont: 0, blank: 0, best: 0 });
  t.ads++;
  t[rest.startsWith("yes") ? "run" : rest.startsWith("no") ? "dont" : "blank"]++;
  if (rest.includes("BEST")) t.best++;
  console.log(id.padEnd(13), rest.padEnd(9), k.kind.padEnd(7), k.label ?? "");
}
console.table(kinds);

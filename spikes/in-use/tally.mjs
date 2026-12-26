// Scores the pasted marks (out/marks.txt) against out/key.json.
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(`out/${f}`, import.meta.url), "utf8");
const key = JSON.parse(read("key.json"));
const t = {};
for (const line of read("marks.txt").trim().split("\n")) {
  const [id, rest] = line.split(": ");
  const v = (t[key[id]] ??= { ads: 0, run: 0, dont: 0, blank: 0, best: 0, fake: 0 });
  v.ads++;
  v[rest.startsWith("yes") ? "run" : rest.startsWith("no") ? "dont" : "blank"]++;
  if (rest.includes("BEST")) v.best++;
  if (rest.includes("FAKE")) v.fake++;
  console.log(id.padEnd(13), key[id].padEnd(9), rest);
}
console.table(t);

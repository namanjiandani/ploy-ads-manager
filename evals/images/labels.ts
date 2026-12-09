// The blind image label set (Track 5) and the owner's labels: what
// `pnpm eval art-images` writes and `pnpm eval:label images` serves. The
// page never sees `source`; labels.json records it next to each pick.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const LABEL_SET_DIR = join(process.cwd(), "evals", "images", "label-set");
export const LABELS_PATH = join(process.cwd(), "evals", "images", "labels.json");

type Side = { source: string; img: string };

/** Two finished ads for one brief, sides in random order. */
export type LabelPair = { id: string; product: string; brand: string; angle: string; left: Side; right: Side };
/** One product's 3 ads from one source, rated for variety (1-3). */
export type LabelSetItem = { id: string; product: string; brand: string; source: string; imgs: string[] };
export type LabelSet = { created: string; source: string; pairs: LabelPair[]; sets: LabelSetItem[] };

export type PairPick = "left" | "right" | "tie";
export type PairLabel = { id: string; sources: { left: string; right: string }; pick: PairPick; winner: string | null; reason: string; at: string };
export type SetLabel = { id: string; product: string; source: string; variety: 1 | 2 | 3; reason: string; at: string };
export type Labels = { set: string; pairs: Record<string, PairLabel>; sets: Record<string, SetLabel> };

export function loadLabelSet(): LabelSet | null {
  const p = join(LABEL_SET_DIR, "set.json");
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as LabelSet) : null;
}

export function loadLabels(set: LabelSet): Labels {
  if (existsSync(LABELS_PATH)) {
    const l = JSON.parse(readFileSync(LABELS_PATH, "utf8")) as Labels;
    if (l.set === set.source) return l;
    console.warn(`labels.json is for set ${l.set}, not ${set.source}: starting a fresh file (the old one is kept as labels-${l.set}.json).`);
    writeFileSync(LABELS_PATH.replace(/\.json$/, `-${l.set}.json`), JSON.stringify(l, null, 2) + "\n");
  }
  return { set: set.source, pairs: {}, sets: {} };
}

export function saveLabels(l: Labels) {
  writeFileSync(LABELS_PATH, JSON.stringify(l, null, 2) + "\n");
}

/** What the page sees: no sources. */
export function blindItems(set: LabelSet, labels: Labels) {
  return {
    pairs: set.pairs.map((p) => ({ id: p.id, product: p.product, brand: p.brand, angle: p.angle, left: p.left.img, right: p.right.img, label: labels.pairs[p.id] ? { pick: labels.pairs[p.id].pick, reason: labels.pairs[p.id].reason } : null })),
    sets: set.sets.map((s) => ({ id: s.id, product: s.product, brand: s.brand, imgs: s.imgs, label: labels.sets[s.id] ? { variety: labels.sets[s.id].variety, reason: labels.sets[s.id].reason } : null })),
  };
}

/** Wins per source and mean set variety per source, for the console and the PR. */
export function tally(set: LabelSet, labels: Labels): string {
  const wins = new Map<string, number>();
  let ties = 0;
  for (const l of Object.values(labels.pairs)) {
    if (l.winner) wins.set(l.winner, (wins.get(l.winner) ?? 0) + 1);
    else ties++;
  }
  const variety = new Map<string, number[]>();
  for (const l of Object.values(labels.sets)) variety.set(l.source, [...(variety.get(l.source) ?? []), l.variety]);
  const pairs = `${Object.keys(labels.pairs).length}/${set.pairs.length} pairs labeled: ${[...wins.entries()].map(([s, n]) => `${s} ${n}`).join(", ") || "no wins yet"}, ${ties} ties`;
  const sets = `${Object.keys(labels.sets).length}/${set.sets.length} sets rated: ${[...variety.entries()].map(([s, v]) => `${s} variety ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} (n=${v.length})`).join(", ") || "none yet"}`;
  return `${pairs}. ${sets}.`;
}

/** Fisher-Yates with the given random source. */
export function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

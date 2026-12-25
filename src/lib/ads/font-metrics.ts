// Reads letter widths out of a TrueType or OpenType file: just the four
// tables needed (head, hhea, hmtx, cmap format 4). The text layer breaks
// lines with these widths, so the browser and the finished PNG agree without
// a font library (spec §4.4, R11 D4). Pure, so it has unit tests.
import type { FontWidths } from "./text-layer.ts";

export function readFontWidths(file: ArrayBuffer): FontWidths {
  const v = new DataView(file);
  const tables = new Map<string, number>();
  const count = v.getUint16(4);
  for (let i = 0; i < count; i++) {
    const at = 12 + i * 16;
    const tag = String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
    tables.set(tag, v.getUint32(at + 8));
  }
  const table = (tag: string) => {
    const at = tables.get(tag);
    if (at === undefined) throw new Error(`font has no ${tag} table`);
    return at;
  };
  const unitsPerEm = v.getUint16(table("head") + 18);
  const metrics = v.getUint16(table("hhea") + 34);
  const hmtx = table("hmtx");
  const advance = (glyph: number) => v.getUint16(hmtx + Math.min(glyph, metrics - 1) * 4) / unitsPerEm;

  const cmap = table("cmap");
  let sub = -1;
  for (let i = 0; i < v.getUint16(cmap + 2); i++) {
    const at = cmap + v.getUint32(cmap + 4 + i * 8 + 4);
    if (v.getUint16(at) === 4) sub = at;
  }
  if (sub < 0) throw new Error("font has no format 4 cmap");
  const segX2 = v.getUint16(sub + 6);
  const glyphOf = (code: number): number => {
    for (let s = 0; s < segX2; s += 2) {
      if (code > v.getUint16(sub + 14 + s)) continue;
      const start = v.getUint16(sub + 16 + segX2 + s);
      if (code < start) return 0;
      const delta = v.getUint16(sub + 16 + segX2 * 2 + s);
      const rangeAt = sub + 16 + segX2 * 3 + s;
      const range = v.getUint16(rangeAt);
      if (range === 0) return (code + delta) & 0xffff;
      const glyph = v.getUint16(rangeAt + range + (code - start) * 2);
      return glyph ? (glyph + delta) & 0xffff : 0;
    }
    return 0;
  };

  const round = (n: number) => Math.round(n * 1000) / 1000;
  const ascii = Array.from({ length: 95 }, (_, i) => round(advance(glyphOf(i + 32))));
  // Accented letters and dashes: about as wide as a wide lowercase letter.
  return { ascii, other: round(Math.max(...ascii.slice(65, 91).filter((_, i) => i !== 12 && i !== 22), 0.5)) };
}

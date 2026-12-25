/* eslint-disable @typescript-eslint/no-require-imports */
// Contact sheets, one per model: 3 stores x 4 scenes.
const sharp = require("sharp");
(async () => {
  for (const m of ["sunburst", "nano"]) {
    const c = [];
    let i = 0;
    for (const b of ["loopy", "fishwife", "fellow"]) for (let n = 1; n <= 4; n++, i++) {
      const input = await sharp(`${__dirname}/out/${b}-${n}-${m}.jpg`).resize(300, 533, { fit: "fill" }).toBuffer().catch(() => null);
      if (input) c.push({ input, left: (i % 6) * 304, top: Math.floor(i / 6) * 537 });
    }
    await sharp({ create: { width: 1824, height: 1074, channels: 3, background: "#fff" } }).composite(c).jpeg({ quality: 80 }).toFile(`${__dirname}/out/sheet-${m}.jpg`);
  }
})();

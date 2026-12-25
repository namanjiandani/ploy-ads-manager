/* eslint-disable @typescript-eslint/no-require-imports */
// Contact sheets: the real products, and the thumbnails.
const sharp = require("sharp");
const fs = require("node:fs");
(async () => {
  const all = fs.readdirSync(`${__dirname}/out`).filter((f) => f.endsWith(".jpg") && !f.startsWith("sheet"));
  for (const [name, files] of [["products", all.filter((f) => !f.startsWith("thumb"))], ["thumbs", all.filter((f) => f.startsWith("thumb"))]]) {
    const c = await Promise.all(files.map(async (f, i) => ({ input: await sharp(`${__dirname}/out/${f}`).resize(240, 427, { fit: "fill" }).toBuffer(), left: (i % 6) * 244, top: Math.floor(i / 6) * 431 })));
    await sharp({ create: { width: 1464, height: Math.ceil(files.length / 6) * 431, channels: 3, background: "#fff" } }).composite(c).jpeg({ quality: 80 }).toFile(`${__dirname}/out/sheet-${name}.jpg`);
    console.log(name, files.map((f) => f.replace(".jpg", "")).join(" | "));
  }
})();

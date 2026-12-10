import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOGOS = [
  path.join(ROOT, "public/art/term logo 2027.png"),
  path.join(ROOT, "public/art/term bw logo 2027.png"),
];
const MAX_BYTES = 35_000;

for (const file of LOGOS) {
  const source = await sharp(file).metadata();
  if (source.format !== "png" || !source.hasAlpha) {
    throw new Error(`${path.basename(file)} must be a transparent PNG`);
  }

  const temporary = `${file}.optimized`;
  try {
    await sharp(file)
      .png({ palette: true, quality: 100, effort: 10, dither: 0 })
      .toFile(temporary);

    const optimized = await sharp(temporary).metadata();
    const size = (await fs.stat(temporary)).size;
    if (
      optimized.width !== source.width ||
      optimized.height !== source.height ||
      !optimized.hasAlpha
    ) {
      throw new Error(`${path.basename(file)} lost dimensions or alpha transparency`);
    }
    if (size >= MAX_BYTES) {
      throw new Error(`${path.basename(file)} is ${size} bytes; expected less than ${MAX_BYTES}`);
    }

    await fs.rename(temporary, file);
    console.log(
      `${path.relative(ROOT, file)}: ${size.toLocaleString()} bytes, ` +
        `${optimized.width}×${optimized.height}, alpha preserved`,
    );
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

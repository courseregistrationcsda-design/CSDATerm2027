/**
 * scripts/convert-art-to-webp.mjs
 *
 * Converts the uploaded CSDA artwork files to WebP at maximum quality,
 * saving them into the art/ directory for use by the landing page hero
 * loop and the term-1 gallery.
 *
 * Sources (in /tmp/arena-coding-uploads/):
 *   3D Showcase_CSDA.jpg
 *   AxeTransparent_3D Asset_CSDA.png
 *   IBAGA_Character Sheet 2_CSDA.png
 *   IBAGA_Character Sheet_CSDA.png
 *   PINNADING_Character Process_CSDA.png
 *   SEA SLUGS_Character Sheet_CSDA.png
 *
 * Notes:
 *   - PNG sources are converted with lossless WebP (quality: 100,
 *     effort: 6, near-lossless) to retain every pixel.
 *   - JPEG sources are converted at quality: 100, effort: 6 (near
 *     visually lossless).
 *   - Output file names are slugged: lowercased, spaces → hyphens,
 *     extension → .webp.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UPLOAD_DIR = "/tmp/arena-coding-uploads";
const ART_DIR = path.join(process.cwd(), "art");

const SOURCES = [
  "3D Showcase_CSDA.jpg",
  "AxeTransparent_3D Asset_CSDA.png",
  "IBAGA_Character Sheet 2_CSDA.png",
  "IBAGA_Character Sheet_CSDA.png",
  "PINNADING_Character Process_CSDA.png",
  "SEA SLUGS_Character Sheet_CSDA.png",
];

function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") + ".webp";
}

fs.mkdirSync(ART_DIR, { recursive: true });

for (const src of SOURCES) {
  const inPath = path.join(UPLOAD_DIR, src);
  const outName = slug(src);
  const outPath = path.join(ART_DIR, outName);

  const isPng = src.toLowerCase().endsWith(".png");
  const isJpg = src.toLowerCase().endsWith(".jpg") || src.toLowerCase().endsWith(".jpeg");

  console.log(`\n→ ${src}`);
  console.log(`  out: art/${outName}`);

  let pipeline = sharp(inPath);

  if (isPng) {
    // Lossless WebP for PNG sources: maximum fidelity, no generation loss.
    pipeline = pipeline.webp({ lossless: true, quality: 100, effort: 6 });
  } else if (isJpg) {
    // Near-visually-lossless WebP for JPEG sources.
    pipeline = pipeline.webp({ quality: 100, effort: 6, nearLossless: true });
  }

  const meta = await sharp(inPath).metadata();
  await pipeline.toFile(outPath);

  const inSize = fs.statSync(inPath).size;
  const outSize = fs.statSync(outPath).size;
  const pct = ((1 - outSize / inSize) * 100).toFixed(1);
  console.log(`  ${inSize.toLocaleString()} → ${outSize.toLocaleString()} bytes (${pct}% smaller)`);
  console.log(`  ${meta.width}×${meta.height} ${meta.format} lossless=${isPng}`);
}

console.log("\nAll artworks converted to WebP in art/");

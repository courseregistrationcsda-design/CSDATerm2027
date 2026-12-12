/**
 * scripts/build-gallery-thumbs.mjs — one-shot thumbnail pipeline.
 *
 * The Term-page drag strip must never pull multi-megabyte originals on first
 * paint. Every gallery artwork gets a 520px-max WebP at 0.68 quality written to
 * public/art/thumbs/<name>.webp (~25–55 KB), while the original stays the
 * `full` URL used only by the on-demand lightbox.
 *
 * Run: node scripts/build-gallery-thumbs.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "public", "art", "thumbs");
const MAX_W = 520;
const QUALITY = 68;   // 0.68 in the spec's 0–1 scale = 68 in sharp's 1–100

fs.mkdirSync(OUT, { recursive: true });

/* Every artwork the Term gallery / filmstrip can show. */
const SOURCES = [
  "art/ibaga-character-sheet-csda-png.webp",
  "art/pinnading-character-process-csda-png.webp",
  "art/sea-slugs-character-sheet-csda-png.webp",
  "art/3d-showcase-csda-jpg.webp",
  "art/inv-lou09-csda-png.webp",
  "art/axetransparent-3d-asset-csda-png.webp",
  "art/pose3-csda-png.webp",
  "art/art-cover.jpg",
  "art/art-splash.jpg",
  "art/art-23.jpg",
  "art/art-25.jpg",
  "art/art-pg01.jpg",
  "art/optimized/10.webp",
  "art/optimized/11.webp",
  "art/optimized/12.webp",
  "art/optimized/15.webp"
];

let total = 0;
for (const rel of SOURCES) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) { console.warn("skip (missing):", rel); continue; }
  const name = path.basename(rel).replace(/\.[^.]+$/, "") + ".webp";
  const dest = path.join(OUT, name);
  await sharp(src)
    .rotate()
    .resize({ width: MAX_W, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 5 })
    .toFile(dest);
  const kb = fs.statSync(dest).size / 1024;
  total += kb;
  console.log(`${name.padEnd(42)} ${kb.toFixed(1)} KB`);
}
console.log(`\n${SOURCES.length} thumbnails → public/art/thumbs (${total.toFixed(0)} KB total)`);

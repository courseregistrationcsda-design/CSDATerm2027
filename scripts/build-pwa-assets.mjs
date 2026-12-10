/**
 * scripts/build-pwa-assets.mjs — generate the PWA icon set + share it.
 *
 * Source of truth: icons/icon-source.png (the CSDA "2027 TERM" badge).
 *
 * Produces, for BOTH deployment targets:
 *   - icons/icon-192.png          192×192  "any"      (root, static SPA)
 *   - icons/icon-512.png          512×512  "any"      (root, static SPA)
 *   - icons/icon-maskable-512.png 512×512  "maskable" (root, static SPA)
 *   - icons/apple-touch-icon.png  180×180  iOS        (root, static SPA)
 *   - favicon.ico                 16/32/48 multi-size (root, static SPA)
 *   - public/icons/*              the same PNGs        (Next.js app)
 *   - public/favicon.ico          copy of the favicon  (Next.js app)
 *   - app/favicon.ico             copy of the favicon  (Next.js convention)
 *   - public/sw.js                copy of the root sw.js (Next.js app)
 *
 * The badge is a white disc with transparent corners, so every icon is
 * composed onto the brand charcoal (#231F20) — that keeps the disc edge
 * crisp on any launcher and gives iOS an opaque icon (iOS renders
 * transparency as black). The maskable variant is inset so the disc stays
 * inside the 80% maskable safe zone.
 *
 * Run: npm run pwa:assets
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "icons", "icon-source.png");

/** Brand charcoal — matches --charcoal / --brand in index.html. */
const BRAND = "#231F20";

/** Fraction of the canvas the badge disc fills. */
const FILL_ANY = 0.92; // "any" icons get a little breathing room.
const FILL_MASKABLE = 0.72; // inside the 80% maskable safe zone (disc radius 36%).
const FILL_APPLE = 0.78; // inside iOS' rounded-rect corner mask.
const FILL_FAVICON = 0.9; // browser tab icons are never masked.

/** Compose the badge disc onto a solid brand-coloured square. */
async function renderIcon(size, fill) {
  const inner = Math.round(size * fill);
  const badge = await sharp(SRC)
    .resize(inner, inner, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: BRAND,
    },
  })
    .composite([{ input: badge, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Wrap PNG buffers in a PNG-in-ICO container (supported by every browser). */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);

  const directory = Buffer.alloc(16 * entries.length);
  let offset = 6 + directory.length;

  entries.forEach((entry, i) => {
    const at = i * 16;
    directory.writeUInt8(entry.size >= 256 ? 0 : entry.size, at + 0);
    directory.writeUInt8(entry.size >= 256 ? 0 : entry.size, at + 1);
    directory.writeUInt8(0, at + 2); // palette size
    directory.writeUInt8(0, at + 3); // reserved
    directory.writeUInt16LE(1, at + 4); // colour planes
    directory.writeUInt16LE(32, at + 6); // bits per pixel
    directory.writeUInt32LE(entry.data.length, at + 8);
    directory.writeUInt32LE(offset, at + 12);
    offset += entry.data.length;
  });

  return Buffer.concat([header, directory, ...entries.map((e) => e.data)]);
}

async function main() {
  if (!fs.existsSync(SRC)) {
    throw new Error(`Missing source badge: ${SRC}`);
  }

  const iconsDir = path.join(ROOT, "icons");
  const publicIconsDir = path.join(ROOT, "public", "icons");
  fs.mkdirSync(publicIconsDir, { recursive: true });

  const plan = [
    { name: "icon-192.png", size: 192, fill: FILL_ANY },
    { name: "icon-512.png", size: 512, fill: FILL_ANY },
    { name: "icon-maskable-512.png", size: 512, fill: FILL_MASKABLE },
    { name: "apple-touch-icon.png", size: 180, fill: FILL_APPLE },
  ];

  const written = [];
  for (const item of plan) {
    const buf = await renderIcon(item.size, item.fill);
    fs.writeFileSync(path.join(iconsDir, item.name), buf);
    fs.writeFileSync(path.join(publicIconsDir, item.name), buf);
    written.push(`icons/${item.name} (${item.size}×${item.size})`);
  }

  // Multi-size favicon for the browser tab.
  const icoSizes = [16, 32, 48];
  const icoEntries = [];
  for (const size of icoSizes) {
    const buf = await renderIcon(size, FILL_ANY);
    icoEntries.push({ size, data: buf });
  }
  const ico = buildIco(icoEntries);
  fs.writeFileSync(path.join(ROOT, "favicon.ico"), ico);
  written.push(`favicon.ico (${icoSizes.join("/")})`);

  // The Next.js app serves /favicon.ico from app/favicon.ico (its own
  // convention) and /public is its static-asset folder.
  fs.writeFileSync(path.join(ROOT, "public", "favicon.ico"), ico);
  fs.writeFileSync(path.join(ROOT, "app", "favicon.ico"), ico);
  written.push("public/favicon.ico + app/favicon.ico (mirrors)");

  // The service worker is authored once at the root and mirrored into public/
  // so the Next.js app serves it from the same origin root scope.
  const sw = path.join(ROOT, "sw.js");
  if (fs.existsSync(sw)) {
    fs.copyFileSync(sw, path.join(ROOT, "public", "sw.js"));
    written.push("public/sw.js (mirror of sw.js)");
  }

  console.log("PWA assets written:");
  for (const line of written) console.log("  • " + line);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

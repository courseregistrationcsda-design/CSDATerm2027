/**
 * scripts/update-art-galleries.mjs
 *
 * Updates index.html so that:
 *   1. HERO_IMAGES uses all 6 converted WebP artworks and the December
 *      banner (random order) for the landing page hero loop.
 *   2. TERM_GALLERY includes all 6 WebP artworks under term 1.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const HTML = path.join(ROOT, "index.html");

const html = fs.readFileSync(HTML, "utf8");

// ------------------------------------------------------------------
// 1. HERO_IMAGES — use all uploaded artwork plus the December campaign banner
// ------------------------------------------------------------------
const ART_FILES = [
  "3d-showcase-csda-jpg.webp",
  "axetransparent-3d-asset-csda-png.webp",
  "ibaga-character-sheet-2-csda-png.webp",
  "ibaga-character-sheet-csda-png.webp",
  "pinnading-character-process-csda-png.webp",
  "sea-slugs-character-sheet-csda-png.webp",
  "december-banner.jpg",
].map((f) => `/art/${f}`);

// Shuffled copy for random order on every page load.
const shuffled = [...ART_FILES];
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}

const heroUrlsJson = JSON.stringify(shuffled, null, 2);

// HERO_IMAGES starts at "const HERO_IMAGES=[" and ends at `"];`.
const heroStart = html.indexOf("const HERO_IMAGES=[");
if (heroStart === -1) throw new Error("HERO_IMAGES declaration not found");
const heroEndMarker = `"];`;
const heroEnd = html.indexOf(heroEndMarker, heroStart);
if (heroEnd === -1) throw new Error("HERO_IMAGES array end not found");
const heroEndIdx = heroEnd + heroEndMarker.length;

const oldHeroBlock = html.substring(heroStart, heroEndIdx);

const newHeroBlock = `const HERO_IMAGES = ${heroUrlsJson};
// Landing page hero loop — all artworks shown in random order.
const _HERO_ORDER = HERO_IMAGES.map((_, i) => i);
for (let i = _HERO_ORDER.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [_HERO_ORDER[i], _HERO_ORDER[j]] = [_HERO_ORDER[j], _HERO_ORDER[i]];
}`;

let updated = html.slice(0, heroStart) + newHeroBlock + html.slice(heroEndIdx);

// Update the HERO_IMAGES.forEach loop to use the shuffled order.
const oldForEach =
  'HERO_IMAGES.forEach((src,i)=>{ const im=el("div"); im.className="hero-img"+(i===0?" active":""); im.style.backgroundImage=`url("${src}")`; imgs.appendChild(im); });';
const newForEach =
  '_HERO_ORDER.forEach((o,i)=>{ const src=HERO_IMAGES[o]; const im=el("div"); im.className="hero-img"+(i===0?" active":""); im.style.backgroundImage=`url("${src}")`; imgs.appendChild(im); });';

if (!updated.includes(oldForEach)) {
  throw new Error("HERO_IMAGES.forEach pattern not found — cannot patch loop");
}
updated = updated.replace(oldForEach, newForEach);

// Update HERO_TONES sampling to use shuffled indices.
const oldToneLoop = "await Promise.all(HERO_IMAGES.map((src,i)=>sampleHeroTone(src,i)));";
const newToneLoop =
  "await Promise.all(_HERO_ORDER.map((o,i)=>sampleHeroTone(HERO_IMAGES[o],i)));";
if (updated.includes(oldToneLoop)) {
  updated = updated.replace(oldToneLoop, newToneLoop);
}

// ------------------------------------------------------------------
// 2. TERM_GALLERY — append the 6 WebP artworks for term 1
// ------------------------------------------------------------------
const galleryStart = updated.indexOf("const TERM_GALLERY=[");
if (galleryStart === -1) throw new Error("TERM_GALLERY declaration not found");
const galleryEndMarker = "];\nlet galleryOrder";
const galleryEnd = updated.indexOf(galleryEndMarker, galleryStart);
if (galleryEnd === -1) throw new Error("TERM_GALLERY array end not found");
const galleryEndIdx = galleryEnd + galleryEndMarker.length;

// Build the new gallery items to insert before the closing ];.
const galleryItems = [
  { src: "/art/3d-showcase-csda-jpg.webp", cap: "3D Showcase — rigged character turntable", kind: "Artwork" },
  { src: "/art/axetransparent-3d-asset-csda-png.webp", cap: "Axe — 3D asset study", kind: "Artwork" },
  { src: "/art/ibaga-character-sheet-2-csda-png.webp", cap: "Ibaga — character sheet 2", kind: "Artwork" },
  { src: "/art/ibaga-character-sheet-csda-png.webp", cap: "Ibaga — character sheet", kind: "Artwork" },
  { src: "/art/pinnading-character-process-csda-png.webp", cap: "Pinading — character process", kind: "Artwork" },
  { src: "/art/sea-slugs-character-sheet-csda-png.webp", cap: "Sea Slugs — character sheet", kind: "Artwork" },
];

const itemBlocks = galleryItems.map(
  (it) =>
    `  {\n    src: "${it.src}",\n    cap: "${it.cap}",\n    kind: "${it.kind}"\n  }`
).join(",\n");

// galleryEnd points to the `];` in `];\nlet galleryOrder`.
// Replace those 2 chars with `,<items>\n];` using slicing.
const before = updated.slice(0, galleryEnd);
const after = updated.slice(galleryEnd + 2); // skip the old `];`
const newClosing = `,\n${itemBlocks}\n];`;

updated = before + newClosing + after;

fs.writeFileSync(HTML, updated);
console.log("index.html updated:");
console.log(`  HERO_IMAGES: ${shuffled.length} landing images (random order)`);
console.log(`  TERM_GALLERY: +${galleryItems.length} WebP artworks for term 1`);

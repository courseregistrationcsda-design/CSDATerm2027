import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import { buildQuote as serverBuildQuote } from "../lib/quote.js";
import { formatDateLong as serverFormatDate, termMilestones as serverMilestones } from "../lib/phase.js";
import { terms as serverTerms } from "../data/program.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const errors = [];
const vc = new VirtualConsole();
vc.on("jsdomError", (e) => { errors.push("jsdomError: " + e.message + " | " + (e.detail && e.detail.stack ? e.detail.stack.split("\n").slice(0, 4).join(" ⏎ ") : "")); });
const dom = new JSDOM(HTML, {
  runScripts: "dangerously",
  pretendToBeVisual: true,
  url: "http://localhost/",
  virtualConsole: vc,
  beforeParse(win) {
    win.scrollTo = () => {};
    win.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, reference: "X", emails: {} }) });
    win.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    win.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    win.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    // Pin "now" to 2026-12-07 — inside Term 1's early-bird window (enrollment
    // opened 2026-12-01, promo ends 2026-12-27). Matches the live date and makes
    // the active enrollment path (hero LIVE NOW, Reserve Seat, enroll wizard)
    // deterministic; Terms 2 & 3 remain upcoming ("Join the pool").
    const FIXED_NOW = new Date("2026-12-07T00:00:00");
    const RealDate = win.Date;
    win.Date = class extends RealDate {
      constructor(...a) { if (a.length === 0) super(FIXED_NOW.getTime()); else super(...a); }
    };
    const origErr = win.console.error;
    win.console.error = (...a) => { errors.push(a.join(" ")); origErr(...a); };
  },
});
const win = dom.window;
const doc = win.document;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log("✓ " + name); } else { fail++; console.log("✗ " + name); } };

await sleep(200);
const text = () => doc.querySelector("#app").textContent;

// ======================= HOME — clipped hero, crossfade, countdown =======================
ok("hero present (.hero)", !!doc.querySelector(".hero"));
ok("hero is FULL-BLEED (fixed, covers viewport, no clipping box)", /\.hero\{[^}]*position:fixed;inset:0/.test(HTML) && !/\.hero\{[^}]*border-radius/.test(HTML));
ok("hero has stacked image layers (.hero-imgs)", !!doc.querySelector(".hero .hero-imgs"));
ok("hero image layers show the whole artwork uncropped (contain, centered)", /background-size:contain;background-position:center/.test(HTML));
const UPLOADED_ART = [
  "10.webp",
  "11.webp",
  "12.webp",
  "15.webp",
  "1-cover-art-final.webp",
  "3dviewport1.webp",
  "6-background.webp",
  "8.webp",
  "alchemy-main-005.webp",
  "bar-coverart.webp",
  "cassandra-kellion-sheet.webp",
  "cover-final.webp",
  "cover-art-chelsea.webp",
  "final-cover-title.webp",
  "foundations-of-a-dream-page-5.webp",
  "ilu26-olea-charactersheet-cyniko.webp",
  "ilu26-olea-charactersheet-grant.webp",
  "illustration86.webp",
  "nicocka-v3.webp",
  "rend-posterbordered.webp",
  "sqntl-3.webp",
  "sqntl-5.webp",
  "story-pages-04.webp",
  "story-pages-05.webp",
  "story-pages-10.webp",
  "tba-props.webp",
  "martinez-characterkey.webp",
  "poster2.webp",
];
ok("hero keeps only the active and next artwork in the DOM", doc.querySelectorAll(".hero .hero-img").length === 2);
// The hero artwork loop keeps all artworks available while loading only two
// at a time, instead of requesting the complete gallery on mobile startup.
const EXISTING_HERO_ART = [
  "3d-showcase-csda-jpg.webp",
  "axetransparent-3d-asset-csda-png.webp",
  "ibaga-character-sheet-2-csda-png.webp",
  "ibaga-character-sheet-csda-png.webp",
  "pinnading-character-process-csda-png.webp",
  "sea-slugs-character-sheet-csda-png.webp",
];
ok("hero rotation can select every uploaded and existing artwork", (() => {
  const layers = [...doc.querySelectorAll(".hero .hero-img")].map((i) => i.style.backgroundImage || "");
  return EXISTING_HERO_ART.length === 6 && UPLOADED_ART.length === 28 &&
    EXISTING_HERO_ART.every((name) => HTML.includes(name)) &&
    UPLOADED_ART.every((name) => HTML.includes(name)) &&
    HTML.includes("HERO_IMAGES[_HERO_ORDER[(heroIdx+1)%_HERO_ORDER.length]]") &&
    layers.length === 2 && layers.every((layer) => /\/art\//.test(layer));
})());
ok("hero image rotation pauses when hidden or off the landing screen", /if\(document\.hidden\|\|!document\.body\.classList\.contains\("screen-home"\)\)return/.test(HTML));
ok("hero loop still includes the December banner", HTML.includes('"/art/december-banner.jpg"'));
ok("hero crossfade transition defined (opacity 1.4s)", /transition:opacity 1\.4s ease/.test(HTML));
ok("hero rotation interval is 7000ms (7s exposure)", /HERO_EXPOSURE_MS\s*=\s*7000/.test(HTML) && HTML.includes("}, HERO_EXPOSURE_MS)"));
ok("hero rotation crossfades by swapping active and next layers", /next\.classList\.add\("active"\);[\s\S]*?current\.classList\.remove\("active"\)/.test(HTML));
ok("hero artwork zooms in just 15% over the cycle", /HERO_ZOOM_MAX\s*=\s*0\.15/.test(HTML) && /\(1\+HERO_ZOOM_MAX\)/.test(HTML));
ok("hero assigns every artwork its own randomised drift", /function heroRandomZoom/.test(HTML) && /heroPickPattern\(\)/.test(HTML) && /dataset\.heroZoomTo/.test(HTML));
ok("hero drift runs on a 7s transform transition", /transition:opacity 1\.4s ease,transform 7s/.test(HTML));
ok("hero drift directions cover left-right, right-left and both diagonals", /HERO_PATTERNS/.test(HTML) && /name:"left-to-right"/.test(HTML) && /name:"right-to-left"/.test(HTML) && /name:"diagonal-down-right"/.test(HTML) && /name:"diagonal-up-left"/.test(HTML));
ok("hero drift direction is chosen at random per artwork", /function heroPickPattern\(\)/.test(HTML) && /Math\.random\(\)\*HERO_PATTERNS\.length/.test(HTML));
ok("hero multiply-blend tint overlay makes colours pop", /\.hero-tint\{[^}]*mix-blend-mode:multiply/.test(HTML) && /tint\.className="hero-tint"/.test(HTML));

ok("hero has no duplicate school-name eyebrow", !doc.querySelector(".hero-text .kicker"));
ok("the duplicate hero title is removed", !doc.querySelector(".hero-text h1"));
ok("hero stack is a centered lower-anchored 460px column", /body\.screen-home #app\{[^}]*justify-content:flex-end/.test(HTML) && /\.hero-text\{[^}]*display:flex;flex-direction:column;align-items:center;text-align:center;width:100%;max-width:460px/.test(HTML));
ok("term logo uses the static full-color asset above the description", doc.querySelector(".hero-text .hero-logo")?.getAttribute("src") === "/art/termlogo2027.png" && doc.querySelector(".hero-text .hero-logo")?.nextElementSibling?.tagName === "P");
ok("term logo fills the shared 460px column without a separate cap", /.hero-panel .hero-logo{[^}]*width:100%;max-width:none;height:auto/.test(HTML) && /\.hero-text\{[^}]*max-width:460px/.test(HTML));
ok("switching preloads are removed", !doc.querySelector('link[rel="preload"][as="image"]'));
ok("hero logo has async decoding, high fetch priority, and fixed dimensions", doc.querySelector(".hero-logo")?.getAttribute("decoding") === "async" && doc.querySelector(".hero-logo")?.getAttribute("fetchpriority") === "high" && doc.querySelector(".hero-logo")?.getAttribute("width") === "1471" && doc.querySelector(".hero-logo")?.getAttribute("height") === "459");
ok("term logo remains transparent and has no added shadow", doc.querySelector(".hero-logo")?.classList.contains("bg-transparent") && doc.querySelector(".hero-logo")?.classList.contains("mx-auto") && /.hero-panel .hero-logo{[^}]*background:transparent;filter:none/.test(HTML));
const failedLogo = doc.querySelector(".hero-text .hero-logo");
failedLogo?.dispatchEvent(new win.Event("error"));
ok(
  "landing replaces a failed logo with the scaled CSDA text fallback",
  doc.querySelector(".hero-logo-fallback")?.textContent === "CSDA 2027 TERM CLASSES" &&
    /aspect-ratio:1471\/459/.test(HTML) &&
    /max-width:none/.test(HTML),
);
ok("logo switching scripts and canvas sampling are removed", !/updateLogoContrast|sampleHeroTone|createElement\("canvas"\)|getImageData/.test(HTML));
ok("term logo has no opaque backing or padding", /.hero-panel .hero-logo{[^}]*padding:0[^}]*background:transparent/.test(HTML));
ok("hero description retained (Three 14-week terms)", /Three 14-week terms/.test(text()));
ok("CTA is 'Enroll now'", doc.querySelector(".hero-text .cta-box")?.textContent === "Enroll now");
ok("CTA pair uses equal-width columns and balanced padding", /.hero-panel .cta-row{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(HTML) && /.hero-panel .cta-row .cta-box{[^}]*padding:12px 16px/.test(HTML));

// Ordered block under the CTA: label -> countdown -> early bird
ok("countdown label text 'Term N starts in' under CTA (next upcoming term)", /Term \d+ starts in/.test(doc.querySelector(".hero-text .cd-label")?.textContent || ""));
ok("countdown present (.cd-big)", !!doc.querySelector(".hero-text .cd-big"));
ok("countdown is d/h/m/s (4 units)", doc.querySelectorAll(".hero-text .cd-big .u").length === 4);
ok("hero countdown fills the shared width with four equal columns", /.hero-panel .cd-big{[^}]*width:100%;max-width:100%/.test(HTML) && /.hero-panel .cd-big .cd-units{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:12px;width:100%\}/.test(HTML));
ok("countdown uses bordered white cards with full-width digits", /.hero-panel .cd-big .u{[^}]*background:#fff;border:1px solid #E2DDD3;border-radius:12px/.test(HTML) && /.hero-panel .cd-big .u b{[^}]*width:100%;min-width:0;padding:0/.test(HTML));
ok("promo footer line is centered across the shared width", /.hero-panel .eb-text{[^}]*width:100%[^}]*text-align:center/.test(HTML));
ok("countdown locked to next upcoming term start (Term 1 = 2027-01-11 on pinned date)", doc.querySelector(".hero-text .cd-big")?.dataset.cdBig === "2027-01-11");
ok("label sits directly below CTA", (() => {
  const cta = doc.querySelector(".hero-text .cta-box");
  const lbl = doc.querySelector(".hero-text .cd-label");
  return cta && lbl && (cta.compareDocumentPosition(lbl) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());
ok("countdown sits below the label", (() => {
  const lbl = doc.querySelector(".hero-text .cd-label");
  const cd = doc.querySelector(".hero-text .cd-big");
  return lbl && cd && (lbl.compareDocumentPosition(cd) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());

// Plain-text early-bird line (NOT in a box), below the countdown
ok("early-bird plain text present", /EARLY BIRD . 15%OFF. LIVE NOW/.test(doc.querySelector(".hero-text .eb-text")?.textContent || ""));
ok("landing announces the December 27 early-bird deadline", /ENDS DECEMBER 27, 2026/i.test(doc.querySelector(".hero-text .eb-text")?.textContent || ""));
ok("early-bird is plain text (no .tag box element)", !doc.querySelector(".hero-text .tag"));
ok("early-bird text is below the countdown", (() => {
  const cd = doc.querySelector(".hero-text .cd-big");
  const eb = doc.querySelector(".hero-text .eb-text");
  return cd && eb && (cd.compareDocumentPosition(eb) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());

// The original "Explore the masterclass roadmap" fab icon (circle-plus +
// info popup) has been removed entirely — the hero "Navigate Masterclass
// Roadmap" button is now the single entry point to the roadmap.
ok("landing: explore FAB icon removed (no .explore-fab)", !doc.querySelector(".explore-fab"));
ok("landing: explore info popup removed (no .explore-pop)", !doc.querySelector(".explore-pop"));

// The foreground stack, CTA row, and countdown share a centered axis.
ok("landing: CTA and countdown are centered under the logo", /\.hero-text\{[^}]*align-items:center;text-align:center/.test(HTML) && /.hero-panel .cd-label{[^}]*text-align:center/.test(HTML));
ok("landing: description, CTA row, countdown, promo, and footer fill the shared measure", /.hero-panel .hero-description{[^}]*width:100%;max-width:100%/.test(HTML) && /.hero-panel .cta-row{[^}]*width:100%;max-width:100%/.test(HTML) && /.hero-panel .cd-big{[^}]*width:100%;max-width:100%/.test(HTML) && /.hero-panel .eb-text{[^}]*width:100%/.test(HTML) && /.hero-panel .hero-footer{[^}]*width:100%/.test(HTML));
// Very small phones (≤480px): logo + CTA + countdown column centered.
ok("mobile-small: ≤480px centers the logo/CTA column", (() => {
  const i = HTML.indexOf("@media(max-width:480px){");
  if (i < 0) return false;
  let depth = 0, j = i, end = -1;
  for (; j < HTML.length; j++) {
    if (HTML[j] === "{") depth++;
    else if (HTML[j] === "}") { depth--; if (depth === 0) { end = j; break; } }
  }
  if (end < 0) return false;
  const block = HTML.slice(i, end + 1);
  return /align-items:center/.test(block)
    && /body\.screen-home \.hero-text\{[^}]*text-align:center/.test(block)
    && /\.cta-box/.test(block) && /\.cd-big/.test(block);
})());
// Recommendation #6 — absolute saving surfaced on the hero
ok("landing: early-bird absolute saving surfaced on hero", /EARLY BIRD . 15%OFF. LIVE NOW . SAVE/.test(doc.querySelector(".hero-text .eb-text")?.textContent || ""));

// Footer pinned to bottom on every screen (viewport-locked flex column)
ok("flex layout pins footer to bottom on every screen", /body\{[^}]*height:100dvh;display:flex;flex-direction:column/.test(HTML));
ok("app shell locks body height to viewport and contains overflow", /body\{[^}]*height:100dvh;display:flex;flex-direction:column;overflow:hidden/.test(HTML));
ok("render() toggles home and roadmap body classes", /classList\.toggle\("screen-home"/.test(HTML) && /classList\.toggle\("screen-roadmap"/.test(HTML));

// Schedule/Time/Mode/Program removed from the landing
ok("landing: schedule/time/mode/program boxes removed", doc.querySelectorAll(".facts .fact").length === 0 && !doc.querySelector(".facts-section"));
// "Try Week 1 · ₱1,500" button removed from the hero (Round 7)
ok("landing: 'Try Week 1' button removed (no .td-link)", !/\.td-link/.test(HTML) && !doc.querySelector(".td-link"));
ok("landing: hero has no Try Week 1 text", !/Try Week 1/.test(doc.querySelector("#app .hero-text")?.textContent || ""));

// ===== Hero readability scrim + fluid layout =====
/* Legacy directional scrim checks superseded by the universal-gradient assertion below.
ok("hero scrim combines subtle linear and center radial gradients", /\.hero::before\{[^}]*pointer-events:none;background:radial-gradient\(ellipse at center,rgba\(20,18,16,\.30\) 0%,rgba\(20,18,16,\.12\) 65%,transparent 100%\),linear-gradient\(180deg,rgba\(0,0,0,\.28\) 0%,rgba\(0,0,0,\.22\) 50%,rgba\(0,0,0,\.40\) 100%\)/.test(HTML));
ok("r8: hero scrim flips to vertical 180deg on small/portrait screens", /@media\(max-width:720px\){[\s\S]*?\.hero::before\{[^}]*linear-gradient\(180deg/.test(HTML));
*/
ok("hero scrim exists with no background overlay", /\.hero-scrim\{position:absolute;inset:0;z-index:10;pointer-events:none\}/.test(HTML) && /hero\.appendChild\(imgs\);[\s\S]*?hero\.appendChild\(scrim\)/.test(HTML));
const portraitMediaStart = HTML.indexOf("@media(max-width:1024px) and (orientation:portrait){");
const portraitMediaEnd = HTML.indexOf("/* Course-workflow + module-selection modals */", portraitMediaStart);
const portraitHeroCSS = HTML.slice(portraitMediaStart, portraitMediaEnd);
ok("portrait phones and tablets restore the vertical hero scrim and centered content", portraitMediaStart >= 0 && portraitMediaEnd > portraitMediaStart && /hero-text\{flex-direction:column/.test(portraitHeroCSS) && /hero-panel\{background:transparent/.test(portraitHeroCSS) && /hero-scrim\{display:block\}/.test(portraitHeroCSS));
ok("landscape tablet and desktop retain the split hero and hide the vertical scrim", /@media\(min-width:768px\)\{[\s\S]*?body\.screen-home \.hero-scrim\{display:none\}/.test(HTML));
ok("r8: hero text uses high-contrast dark ink over the scrim", /\.hero-text\{[^}]*color:#1E1C1A/.test(HTML));
ok("hero-specific title styling is removed", !/\.hero-text h1\{/.test(HTML));
ok("r8: hero description is centered, fluid, balanced, and fills the logo measure", /.hero-panel .hero-description{[^}]*font-size:clamp\(/.test(HTML) && /.hero-panel .hero-description{[^}]*max-width:100%/.test(HTML) && /.hero-panel .hero-description{[^}]*text-wrap:balance/.test(HTML));
ok("r8: hero countdown label fluid clamp()", /.hero-panel .cd-label{[^}]*clamp\(/.test(HTML));
ok("r8: hero early-bird text fluid clamp()", /.hero-panel .eb-text{[^}]*clamp\(/.test(HTML));
ok("r8: hero CTA fluid clamp()", /\.hero-text \.cta-box\{[^}]*clamp\(/.test(HTML));
ok("r8: hero countdown numbers fluid clamp()", /\.cd-big \.u b\{[^}]*clamp\(/.test(HTML) && /\.cd-big \.u\{[^}]*min-width:clamp\(/.test(HTML));
ok("r8: hero text block uses the shared 460px measure", /body\.screen-home \.hero-text\{width:100%;max-width:460px;margin:0 auto/.test(HTML));
ok("r8: hero landing container is bottom-aligned with compact padding", /body\.screen-home #app\{[^}]*justify-content:flex-end[^}]*gap:0[^}]*padding:0 20px 16px/.test(HTML));
ok("hero logo is unrestricted within the 460px column", /.hero-panel .hero-logo{[^}]*max-width:none/.test(HTML) && /\.hero-text\{[^}]*max-width:460px/.test(HTML));
ok("r8: desktop hero retains the shared 460px cap", /body\.screen-home \.hero-text\{width:100%;max-width:460px;margin:0 auto/.test(HTML));
// Landing "Enroll now" leads to the full syllabus page of the current active
// term (early-bird term), not straight into enroll. The syllabus page carries
// its own "Enroll now" CTA that starts the enrollment flow for that term.
ok("landing: Enroll now opens the active term's full syllabus page", /cta\.onclick=\(\)=>\{[^}]*openTermId=ebTerm\.id;[^}]*screen="terms"/.test(HTML));

// Footer always visible
ok("landing copyright is inside the hero stack and the external footer is hidden", /body\.screen-home \.footer\{display:none\}/.test(HTML) && /heroFooter\.textContent="Cordillera School of Digital Arts, Inc\. 2027 All Rights Reserved"/.test(HTML) && /.hero-panel .hero-footer{[^}]*color:#6E665C/.test(HTML));
ok("roadmap footer returns to normal flex flow", /body\.screen-roadmap \.footer\{position:static[^}]*flex:0 0 auto[^}]*text-align:center[^}]*font-size:11px/.test(HTML));
const footerText = doc.querySelector(".footer")?.textContent || "";
ok("footer: 'Cordillera School of Digital Arts, Inc. 2027 All rights reserved.'", /Cordillera School of Digital Arts, Inc\. 2027 All rights reserved\./.test(footerText));

// Theme — Warm Clay & Ink palette
ok("palette: warm clay background (#F5EFE6) in :root", /--bg:#F5EFE6/.test(HTML));
ok("palette: warm clay surface/card (#FFFDF9) in :root", /--paper:#FFFDF9/.test(HTML) && /--surface:#FFFDF9/.test(HTML));
ok("palette: espresso ink main-text (#231F20) in :root", /--charcoal:#231F20/.test(HTML) && /--ink:#231F20/.test(HTML));
ok("palette: taupe muted text (#736B62) in :root", /--ink6:#736B62/.test(HTML));
ok("palette: ochre amber accent (#D97706) in :root", /--accent:#D97706/.test(HTML) && /--focus:#D97706/.test(HTML));
ok("palette: warm dark theme cohesive (deep espresso + amber)", /--bg:#1C1917/.test(HTML) && /--accent:#F59E0B/.test(HTML));
ok("palette: hero text uses dark ink over the white readability scrim", /\.hero-text\{[^}]*color:#1E1C1A/.test(HTML));

// ======================= CORE FEATURES — live countdown, readable dates, fullscreen, responsive =======================
ok("countdown: counts against REAL current time (live d/h/m/s ticking)", /target\.getTime\(\)-now\.getTime\(\)/.test(HTML));
ok("countdown: no midnight-of-today reference (would freeze h/m/s at 00)", !/midnight=new Date\(now\.getFullYear/.test(HTML));
ok("dates: fmtDate readable-format helper present", /function fmtDate\(iso\)/.test(HTML));
ok("dates: helper produces 'Month D, YYYY' (en-US long month)", /month:"long",day:"numeric",year:"numeric"/.test(HTML));
ok("fullscreen: auto-fullscreen function defined", /function tryAutoFullscreen/.test(HTML));
ok("fullscreen: auto-fullscreen called on launch", /render\(\);\s*\ntryAutoFullscreen\(\);/.test(HTML));
ok("responsive: body fills viewport with viewport-locked flex column", /body\{[^}]*height:100dvh;display:flex;flex-direction:column;overflow:hidden/.test(HTML));
ok("responsive: footer pinned to bottom on every screen", /^\s*\.footer\{border-top:1px solid var\(--line\);background:var\(--footer-bg\);margin-top:0/.test(HTML) || /\.footer\{margin-top:0;flex:0 0 auto\}/.test(HTML));
ok("scrollbars are hidden without disabling scrolling", /html,body,\*\{scrollbar-width:none;-ms-overflow-style:none\}/.test(HTML) && /::-webkit-scrollbar\{display:none;width:0;height:0\}/.test(HTML));
ok("roadmap wrapper is fluid and capped at 1440px", /body\.screen-roadmap \.wrap\{width:100%;max-width:1440px/.test(HTML));
ok("desktop roadmap uses a viewport-locked three-zone grid", /@media\(min-width:1024px\)\{[\s\S]*?body\.screen-roadmap #app\{display:grid;height:100%;min-height:0;grid-template-rows:auto auto minmax\(0,1fr\)/.test(HTML));
ok("tablet roadmap scrolls naturally and uses a 2×2 module grid", /@media\(min-width:768px\) and \(max-width:1023px\)\{[\s\S]*?body\.screen-roadmap \.rm-mods\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(HTML));
ok("mobile roadmap restores normal document scrolling", /@media\(max-width:767px\)\{[\s\S]*?body\.screen-roadmap\{height:auto;min-height:100dvh;overflow-x:hidden;overflow-y:auto\}/.test(HTML));
ok("responsive: hero is fixed full-bleed background", /\.hero\{[^}]*position:fixed;inset:0/.test(HTML));
// Landing: logo/countdown column centered vertically and horizontally.
ok("landing: logo/countdown column is anchored at the lower center", /body\.screen-home #app\{[^}]*justify-content:flex-end/.test(HTML));
ok("landing: hero stack centered in the viewport", /body\.screen-home #app\{[^}]*align-items:center/.test(HTML));

// ======================= ROUND-12 — TABLET SAFE-ZONE LAYOUT =======================
// Rule 1: safe-zone custom properties (--footer-height, --safe-buffer 24-32px,
// env(safe-area-inset-bottom) for iPadOS gesture bars).
ok("r12: defines --footer-height and --safe-buffer CSS custom properties", /--safe-buffer:clamp\(24px,3vw,32px\)/.test(HTML) && /--footer-height:72px/.test(HTML));
ok("r12: safe-buffer is 24-32px explicitly on tablet (768-1024px)", /@media\(min-width:768px\) and \(max-width:1024px\)\{[^}]*--safe-buffer:clamp\(24px,3vw,32px\)/.test(HTML));
ok("r12: safe-zone bottom padding includes env(safe-area-inset-bottom)", /calc\(var\(--footer-height,72px\) \+ var\(--safe-buffer\) \+ env\(safe-area-inset-bottom\)/.test(HTML));
ok("r12: .wrap bottom clearance uses footer-height + safe-buffer + safe-area", /\.wrap\{[^}]*padding:18px 16px calc\(var\(--footer-height,72px\) \+ var\(--safe-buffer\) \+ env\(safe-area-inset-bottom\)\)/.test(HTML));
// Rule 2: viewport-locked app shell (100dvh flex column / grid).
ok("r12: body is a 100dvh flex-column shell (viewport-locked)", /body\{[^}]*height:100dvh;display:flex;flex-direction:column/.test(HTML));
ok("r12: .wrap is the flex:1 scroll region (min-height:0, overflow-y:auto)", /\.wrap\{[^}]*flex:1 1 auto;min-height:0;overflow-y:auto/.test(HTML));
ok("r12: home content uses compact bottom-centered padding", /body\.screen-home #app\{[^}]*padding:0 20px 16px/.test(HTML));
// Rule 3: proportional logo scaling on tablet.
ok("r12: tablet block keeps the hero logo proportional inside the 460px column", /@media\(min-width:768px\) and \(max-width:1024px\)/.test(HTML) && /.hero-panel .hero-logo{[^}]*width:100%;max-width:none/.test(HTML) && /\.hero-text\{[^}]*max-width:460px/.test(HTML));
// Rule 4: global box-sizing + contained scroll.
ok("r12: box-sizing border-box applied globally", /\*\{box-sizing:border-box\}/.test(HTML));
ok("r12: measureSafeZone publishes --footer-height from bottom chrome", /function measureSafeZone\(\)\{[^}]*setProperty\("--footer-height"/.test(HTML));
ok("r12: measureSafeZone only counts .foot when it is fixed", /getComputedStyle\(enrollBar\)\.position==="fixed"/.test(HTML));
ok("roadmap navigation resets document scrolling and app-shell scrolling", /function scrollTop\(\)\{[\s\S]*?window\.scrollTo\(0,0\)[\s\S]*?getElementById\("app"\)/.test(HTML));
ok("r12: measureSafeZone re-runs on resize and fullscreen change", /addEventListener\("resize",measureSafeZone\)/.test(HTML) && /onFsChange\(\)\{[^}]*measureSafeZone\(\)/.test(HTML));
ok("responsive: centered 460px landing hero, background only on home", /body\.screen-home \.hero-text\{width:100%;max-width:460px;margin:0 auto/.test(HTML) && /body:not\(.screen-home\) \.hero\{display:none\}/.test(HTML));

// Round-13: cross icon replaced by an explicit "Navigate Masterclass Roadmap"
// button beside "Enroll now" — to stop users confusing navigation with enrollment.
ok("r13: explore popup removed entirely (cross icon + popup element gone)", !/className="explore-pop"/.test(HTML) && !/className="explore-fab"/.test(HTML));
ok("r13: hero has a 'Navigate Masterclass Roadmap' button beside 'Enroll now'", /Navigate Masterclass Roadmap/.test(HTML) && /cta-row[\s\S]{0,300}?navCta[\s\S]{0,120}?Navigate Masterclass Roadmap/.test(HTML));
ok("r13: 'Navigate Masterclass Roadmap' button is styled identically to 'Enroll now' (both .cta-box)", /cta\.className="cta-box"/.test(HTML) && /navCta\.className="cta-box"/.test(HTML) && !/cta-nav/.test(HTML));
ok("r13: 'Navigate Masterclass Roadmap' button routes to the roadmap", /navCta\.onclick=\(\)=>\{[^}]*screen="roadmap"/.test(HTML));
ok("r13: duplicate school-name eyebrow is absent and copyright is in the hero", !doc.querySelector(".hero-text .kicker") && /Cordillera School of Digital Arts, Inc\. 2027 All Rights Reserved/.test(doc.querySelector(".hero-text .hero-footer")?.textContent || ""));
ok("r13: early-bird announcement (.eb-text) wraps + no ellipsis cut-off + hyphens prevented", /.hero-panel .eb-text{[^}]*white-space:normal/.test(HTML) && !/.hero-panel .eb-text{[^}]*text-overflow:ellipsis/.test(HTML) && /.hero-panel .eb-text{[^}]*hyphens:none/.test(HTML));
ok("r13: tablet hero uses the centered 460px cap", /body\.screen-home \.hero-text\{width:100%;max-width:460px;margin:0 auto\}/.test(HTML));
ok("r13: content-gap defined 16-24px (mobile/tablet clamp)", /--content-gap:clamp\(18px,1rem \+ 1vw,24px\)/.test(HTML));
ok("r13: desktop content-gap 24-40px", /@media\(min-width:1024px\)\{[^}]*--content-gap:clamp\(28px,1\.4rem \+ 1\.4vw,40px\)/.test(HTML));
ok("r13: .section spacing uses the fixed content-gap", /\.section\{margin-top:var\(--content-gap\)\}/.test(HTML));
ok("r13: home #app aligns the hero stack to the bottom", /body\.screen-home #app\{[^}]*justify-content:flex-end[^}]*gap:0/.test(HTML));

// ======================= ROUND-7 RESPONSIVE / A11Y FOUNDATION =======================
ok("r7: fluid type scale defined with clamp() (--fs-*)", /--fs-xs:clamp\(/.test(HTML) && /--fs-3xl:clamp\(/.test(HTML));
ok("r7: root font-size respects user setting (html 100%)", /html\{font-size:100%/.test(HTML));
ok("r7: compact phones scale the base down (≤480)", /@media \(max-width:480px\)\{ html\{font-size:93\.75%\}/.test(HTML));
ok("hero has no extra title below the logo", !/\.hero-text h1\{/.test(HTML));
ok("r7: body text uses fluid scale (text-wrap:pretty for 45–75 chars)", /body\{[^}]*text-wrap:pretty/.test(HTML));
ok("r7: headings balance line wraps (text-wrap:balance) + hyphens prevented", /h1,h2,h3,h4\{text-wrap:balance[^}]*hyphens:none/.test(HTML));
ok("r7: fluid container max-width ramp (.wrap)", /--container:min\(560px,100% - 2\.5rem\)/.test(HTML) && /--container-lg:min\(1040px,92vw\)/.test(HTML));
ok("r7: container ramp applies at desktop (1200/1600)", /@media\(min-width:1200px\)\{ \.wrap\{max-width:var\(--container-lg\)/.test(HTML) && /@media\(min-width:1600px\)\{ \.wrap\{max-width:var\(--container-xl\)/.test(HTML));
ok("r7: navigation adapts — .chrome cluster exists", /\.chrome\{display:contents\}/.test(HTML));
ok("r8: chrome reverted — no desktop top nav bar", !/@media\(min-width:880px\)\{[\s\S]*?\.chrome\{[^}]*position:fixed;top:0/.test(HTML));
ok("r8: chrome reverted — corner buttons stay floating (position:fixed)", /\.corner-btn\{[^}]*position:fixed/.test(HTML) && /\.home-icon\{[^}]*position:fixed/.test(HTML));
ok("r8: chrome reverted — fullscreen/theme are floating corner buttons", /#fs-btn\{bottom:72px\}/.test(HTML) && /#theme-btn\{bottom:20px\}/.test(HTML));

// ===== Round 9 — countdown compact, dark readability, explore FAB, tablet scale =====
ok("r9: countdown fits one line (no flex-wrap)", !/\.cd-big\{[^}]*flex-wrap:wrap/.test(HTML));
ok("r9: countdown numbers reduced to compact single-line size", /\.cd-big \.u b\{[^}]*font:800 clamp\(16px,2\.6vw,28px\)/.test(HTML));
ok("r9: countdown min-width compacted", /\.cd-big \.u\{[^}]*min-width:clamp\(32px,6vw,46px\)/.test(HTML));
ok("r9: ultra-wide countdown no longer oversized", !/@media\(min-width:1600px\)\{[\s\S]*?\.cd-big \.u b\{[^}]*clamp\(52px/.test(HTML));
ok("r9: light theme is the default on <html>", /<html lang="en" data-theme="light">/.test(HTML));
ok("r9: dark theme muted text brightened for AA (ink5 #A89B89)", /--ink5:#A89B89/.test(HTML));
ok("r9: dark theme secondary text brightened (ink6 #C2B6A3)", /--ink6:#C2B6A3/.test(HTML));
ok("r9: explore FAB icon removed (no .explore-fab CSS)", !/\.explore-fab\{/.test(HTML));
ok("r9: explore popup CSS removed (no .explore-pop)", !/\.explore-pop\{/.test(HTML));
ok("r9: tablet (880–1199) text scaled down ~20%", /@media\(min-width:880px\) and \(max-width:1199px\)\{ html\{font-size:80%\}/.test(HTML));
ok("r9: enrollment step-0 back button jumps to masterclass roadmap", /else back\.onclick=\(\)=>\{ screen="roadmap"; render\(\); scrollTop\(\)/.test(HTML));
ok("r12: 'View full syllabus' shows an Enroll-now / Join-the-pool CTA below the syllabus list", /renderTermTimeline\(app,t\);/.test(HTML) && /const ph=phaseForTerm\(t,new Date\(\)\)/.test(HTML) && /cta\.className="cta-box"/.test(HTML) && /cta\.textContent="Enroll now"/.test(HTML) && /cta\.textContent="Join the pool"/.test(HTML));

// ===== Round 11 — CTA button styling, roadmap stage spotlight =====
ok("r11: .cta-box has a real base CTA-button look (accent fill, white bold text)", /\.cta-box\{[^}]*cursor:pointer[^}]*background:var\(--accent\)[^}]*color:#fff[^}]*border-radius:12px[^}]*font-weight:800/.test(HTML));
ok("r11: roadmap stage rows are buttons linked to the active spotlight stage", /class="rm-mod\$\{i===spotlightIndex\?" active":""\}" data-spotlight-stage="\$\{i\}"/.test(HTML) && /button\.addEventListener\("click",\(\)=>updateSpotlight\(Number\(button\.dataset\.spotlightStage\)\)\)/.test(HTML));
ok("r11: the spotlight carousel supports swipe, keyboard, and arrow navigation", /rm-spotlight-prev[\s\S]*rm-spotlight-next/.test(HTML) && /event\.key==="ArrowRight"\?1:-1/.test(HTML) && /Math\.abs\(delta\)>=40/.test(HTML));
ok("r11: spotlight keeps a single contained image and minimum usable height", /\.rm-spotlight\{[^}]*min-height:160px/.test(HTML) && /\.rm-spotlight-image\{[^}]*object-fit:contain/.test(HTML));
ok("r11: only the explicit syllabus button opens the full syllabus", /left\.querySelector\("#rm-syllabus"\)\.onclick=/.test(HTML) && !/modsEl\.addEventListener\("click"/.test(HTML));
ok("tuition summary uses compact vertical spacing without auto-pushing checkout", /\.rm-est\{[^}]*display:flex;flex-direction:column;gap:12px/.test(HTML) && !/rm-est-checkout\{margin-top:auto/.test(HTML));
ok("promo pills expose warm detail strips and dark hover/focus tooltips", /\.rm-promo-detail\{[^}]*background:#EFECE6;color:#5C554C/.test(HTML) && /\.rm-pill-tooltip\{[^}]*background:#2C2824;color:#FAF7F2/.test(HTML) && /\.rm-pill:hover \.rm-pill-tooltip,\.rm-pill:focus-visible \.rm-pill-tooltip\{opacity:1;visibility:visible\}/.test(HTML));
ok("test drive is grouped and savings are emphasized beside the total", /\.rm-testdrive\{[^}]*justify-content:space-between[^}]*background:rgba\(239,236,230,\.7\)/.test(HTML) && /\.rm-price-total\{[^}]*justify-content:space-between/.test(HTML) && /\.rm-savings-pill\{[^}]*background:#DCFCE7;color:#047857/.test(HTML));
ok("r11: first back button below the enrollment form jumps to the masterclass roadmap", /if\(enroll\.step>0\) back\.onclick=.*else back\.onclick=\(\)=>\{ screen="roadmap"/s.test(HTML));
ok("r7: flexible media — images/svg scale to container", /img,svg,video,canvas\{max-width:100%;height:auto/.test(HTML));
ok("r7: flexible media — aspect-ratio on media containers", /aspect-ratio:1\/1/.test(HTML));
ok("r7: orientation — landscape short-viewport adjustments", /@media\(orientation:landscape\) and \(max-height:560px\)/.test(HTML));
ok("r7: accessibility — prefers-reduced-motion respected", /prefers-reduced-motion:reduce/.test(HTML));
ok("r7: accessibility — focus-visible outline", /:focus-visible\{outline:2px solid var\(--focus\)/.test(HTML));
ok("r7: fluid spacing scale defined (--sp-*)", /--sp-1:clamp\(/.test(HTML) && /--sp-5:clamp\(/.test(HTML));

// ======================= NEW — fullscreen square icon, dark default, spacing =======================
ok("fullscreen: square corner-bracket icon SVG (fsIcon, not the old corner glyphs)", /function fsIcon/.test(HTML) && /viewBox="0 0 24 24"/.test(HTML) && !/textContent="?\\u2921/.test(HTML));
ok("fullscreen: fs-btn uses innerHTML (fsIcon) not textContent glyph", /fsBtn\.innerHTML=fsIcon/.test(HTML));
ok("fullscreen: onFsChange also swaps innerHTML", /onFsChange\(\)\{[^}]*fsIcon/.test(HTML));
ok("theme: starts in the warm clay LIGHT theme — initTheme forces light", /function initTheme\(\)\{[^}]*setAttribute\("data-theme","light"\)/.test(HTML));
ok("theme: no hardcoded 'light' default fallback in theme()", !/localStorage\.getItem\(THEME_KEY\)\|\|"light"/.test(HTML));
ok("spacing: header→content vertical breathing room (.wrap top padding)", /\.wrap\{[^}]*padding:18px 16px calc\(var\(--footer-height/.test(HTML));

// ======================= HEADER BAR REMOVED — minimal floating chrome =======================
ok("header bar removed (no .tabbar)", !doc.querySelector(".tabbar"));
ok("chrome: home icon present", !!doc.querySelector("#home-btn"));
ok("chrome: fullscreen + theme buttons present", !!doc.querySelector("#fs-btn") && !!doc.querySelector("#theme-btn"));
ok("chrome: fullscreen + theme are floating corner buttons (bottom-right)", /\.corner-btn\{[^}]*position:fixed/.test(HTML) && /#fs-btn\{bottom:72px\}/.test(HTML) && /#theme-btn\{bottom:20px\}/.test(HTML));
ok("chrome: corner buttons aligned to right:20px", /\.corner-btn\{[^}]*right:20px/.test(HTML));
ok("chrome: home icon hidden on the landing (shows beyond it)", !doc.querySelector("#home-btn")?.classList.contains("show"));
ok("landing: explore fab/popup removed (no plus-icon affordance)", !doc.querySelector(".explore-pop") && !/\.explore-fab:hover ~ \.explore-pop/.test(HTML));

// ======================= ROADMAP HUB (terms list folded in) + syllabus window =======================
// Round 8: "View full syllabus" must be easily seen for navigation/discovery.
ok("r8: 'View full syllabus' is prominent by default and compact on desktop", /\.rm-syllabus\{[^}]*background:var\(--accent\)/.test(HTML) && /\.rm-syllabus\{[^}]*font-weight:800/.test(HTML) && /\.rm-syllabus\{[^}]*padding:clamp\(/.test(HTML) && /\.rm-syllabus\{[^}]*border-radius:11px/.test(HTML) && /body\.screen-roadmap \.rm-syllabus\{padding:10px 12px;font-size:12px\}/.test(HTML));
ok("r8: 'View full syllabus' has hover affordance", /\.rm-syllabus:hover\{[^}]*translateY/.test(HTML));
const navBtn = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
navBtn?.click(); await sleep(120);   // hero Navigate button → roadmap (hub)
ok("r13: clicking the hero 'Navigate Masterclass Roadmap' button opens the masterclass roadmap", !!doc.querySelector("#app .rm-head, #app .rm-track, #app .rm-topbar"));
ok("roadmap uses a shared compact header zone", !!doc.querySelector("#app .rm-header > .rm-topbar") && !!doc.querySelector("#app .rm-header > .rm-head") && doc.body.classList.contains("screen-roadmap"));
ok("roadmap estimator separates selections from checkout for tablet layout", !!doc.querySelector("#app .rm-est-options .rm-pills") && !!doc.querySelector("#app .rm-est-checkout #rm-reserve"));
ok("tuition summary helper explains how to customize pricing", doc.querySelector("#app .rm-est-helper")?.textContent==="Select any promo, delivery track, or test drive option below to customize your tuition.");
const expectedPromoDetails=[
  "Valid until Dec 15, 2026 • Save 15% on Term 1 tuition when reserving early.",
  "Standard base rate for a single 14-week term (42 sessions).",
  "10% OFF per student when enrolling with a friend or family member.",
  "12.5% OFF when bundling two terms together (84 sessions).",
  "18% OFF when enrolling in the complete 3-term studio pipeline (126 sessions).",
  "20% OFF loyalty discount for returning CSDA students and alumni.",
  "Customize your schedule by selecting individual modules only."
];
ok("each promo has an info icon and an accessible hover tooltip with its exact terms", doc.querySelectorAll("#app .rm-pill-info").length===7 && JSON.stringify(Array.from(doc.querySelectorAll("#app .rm-pill-tooltip"),(tip)=>tip.textContent))===JSON.stringify(expectedPromoDetails));
ok("selected promo terms remain visible below the promo grid for touch users", doc.querySelector("#app .rm-promo-detail")?.textContent===expectedPromoDetails[0]);
ok("early-bird pricing shows the itemized base, discount, total, and savings", (()=>{const card=doc.querySelector("#app .rm-est");return card?.querySelector(".rm-save")?.textContent==="Save ₱3,790"&&card.querySelector(".base-amount")?.textContent==="₱25,270"&&card.querySelector(".base-amount")?.classList.contains("discounted")&&card.querySelector(".row.discount")?.textContent.includes("Early Bird Discount (15% OFF)")&&card.querySelector(".total")?.textContent==="₱21,480"&&card.querySelector(".rm-savings-pill")?.textContent==="You save ₱3,790";})());
ok("roadmap spotlight starts with one artwork and one dot per stage", doc.querySelectorAll("#app .rm-spotlight-image").length===1 && doc.querySelectorAll("#app .rm-spotlight-dot").length===4);
const spotlight=doc.querySelector("#app .rm-spotlight");
doc.querySelectorAll("#app .rm-mod")[1]?.click();
ok("roadmap stage-row click selects its matching artwork", spotlight?.querySelector(".rm-spotlight-image")?.getAttribute("src")==="/art/pinnading-character-process-csda-png.webp" && doc.querySelectorAll("#app .rm-mod")[1]?.getAttribute("aria-pressed")==="true");
spotlight?.querySelector(".rm-spotlight-next")?.click();
ok("roadmap next arrow advances the selected stage", spotlight?.querySelector(".rm-spotlight-image")?.getAttribute("src")==="/art/sea-slugs-character-sheet-csda-png.webp");
spotlight?.querySelector('.rm-spotlight-dots [data-spotlight-stage="3"]')?.click();
ok("roadmap pagination dots select their stage", doc.querySelectorAll("#app .rm-mod")[3]?.getAttribute("aria-pressed")==="true");
spotlight?.focus();
spotlight?.dispatchEvent(new win.KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true,cancelable:true}));
ok("roadmap keyboard arrows navigate the spotlight", doc.querySelectorAll("#app .rm-mod")[2]?.getAttribute("aria-pressed")==="true");
const dispatchPointer=(type,x)=>spotlight?.dispatchEvent(new win.MouseEvent(type,{clientX:x,button:0,bubbles:true,cancelable:true}));
dispatchPointer("pointerdown",100); dispatchPointer("pointermove",130); dispatchPointer("pointerup",130);
ok("roadmap ignores swipes shorter than 40px", doc.querySelectorAll("#app .rm-mod")[2]?.getAttribute("aria-pressed")==="true");
dispatchPointer("pointerdown",145); dispatchPointer("pointermove",100); dispatchPointer("pointerup",100);
ok("roadmap swipe of 40px or more advances the spotlight", doc.querySelectorAll("#app .rm-mod")[3]?.getAttribute("aria-pressed")==="true");
doc.querySelector('#app [data-rmp="single"]')?.click();
ok("tuition summary updates the active promo detail and removes the zero-savings badge", doc.querySelector("#app .rm-promo-detail")?.textContent===expectedPromoDetails[1]&&!doc.querySelector("#app .rm-save"));
doc.querySelector('#app [data-rmp="early_bird"]')?.click();
doc.querySelector("#app [data-rmt]")?.click();
ok("test drive is itemized as a credit and updates the remaining balance", doc.querySelector("#app .row.testdrive-credit")?.textContent.includes("− ₱1,500")&&doc.querySelector("#app .rm-price-total-label")?.textContent==="Remaining Balance"&&doc.querySelector("#app .total")?.textContent==="₱19,980");
doc.querySelector("#app [data-rmt]")?.click();
// Roadmap is the hub: terms list folded in.
ok("roadmap: terms list folded into roadmap (no standalone term-poster grid)", doc.querySelectorAll("#app .term-poster").length === 0);
// Round 6: Contact & FAQ is a link in the window header (aligned with the back button),
// not a block below the roadmap.
ok("roadmap: Contact & FAQ is a header link (.rm-faq-link)", !!doc.querySelector("#app .rm-topbar .rm-faq-link") && /Contact & FAQ/.test(doc.querySelector("#app .rm-topbar .rm-faq-link")?.textContent || ""));
ok("roadmap: header topbar holds back button + Contact & FAQ link", (() => {
  const tb = doc.querySelector("#app .rm-topbar");  return !!(tb && tb.querySelector(".rm-back") && tb.querySelector(".rm-faq-link"));
})());
ok("roadmap: pool block NOT below the roadmap (removed)", !doc.querySelector("#app .pool-footer"));
// Open the Contact & FAQ popup from the header link.
doc.querySelector("#app .rm-topbar .rm-faq-link")?.click();
await sleep(120);
const faqPop = doc.querySelector(".legal-pop .faq-block");
ok("contact-faq: header link opens the Contact & FAQ popup", !!doc.querySelector(".legal-pop") && !!faqPop);
ok("contact-faq: FAQ accordion items present in popup", doc.querySelectorAll(".legal-pop .faq-block details").length >= 5);
ok("contact-faq: contact section present in popup", /Contact/.test(faqPop?.textContent || ""));
// Task J — minimalistic FAQ/contact: thin dividers, no boxes, contact retained.
ok("taskJ faq: FAQ items are thin-divider details.faq-q (not boxed cards)", doc.querySelectorAll(".legal-pop .faq-block details.faq-q").length >= 5 && doc.querySelectorAll(".legal-pop .faq-block details.card").length === 0);
ok("taskJ faq: no .contact-card boxes in the contact section", doc.querySelectorAll(".legal-pop .faq-block .contact-card").length === 0);
const _ct = faqPop?.textContent || "";
ok("taskJ faq: contact details retained (inbox, registrars, phone, socials)", /horizonenrollments\.csda@gmail\.com/.test(_ct) && /Noelle Quitos/.test(_ct) && /Jofel Valencia/.test(_ct) && /0956 5977 279/.test(_ct) && /Discord/.test(_ct));

// Legal & Privacy — official terms/policies surfaced in the app (inside the FAQ popup).
ok("legal: 'Legal & Privacy' link present in the FAQ popup", !!faqPop?.querySelector("#legal-open-link"));
faqPop?.querySelector("#legal-open-link")?.click();
await sleep(120);
ok("legal: clicking opens the Legal & Privacy modal (.legal-pop)", [...doc.querySelectorAll(".legal-pop")].some(p => /Legal & Privacy/.test(p.textContent || "")));
const _legalCard = doc.querySelector(".legal-pop .legal-card");
ok("legal: modal lists all 5 documents as tabs", (() => {
  const tabs = doc.querySelectorAll(".legal-pop .legal-tab");
  const labels = Array.from(tabs).map((t) => t.textContent.trim());
  return labels.length === 5 && labels.some((l) => /Terms of Service/.test(l)) && labels.some((l) => /Privacy Policy/.test(l)) && labels.some((l) => /Acceptable Use/.test(l)) && labels.some((l) => /Cookie Policy/.test(l)) && labels.some((l) => /Disclaimer/.test(l));
})());
ok("legal: modal shows Terms of Service content by default", /Terms of Service/.test(doc.querySelector(".legal-pop .legal-body")?.textContent || "") && /User Agreement/.test(doc.querySelector(".legal-pop .legal-body")?.textContent || ""));
// switch to Privacy tab
const _privTab = Array.from(doc.querySelectorAll(".legal-pop .legal-tab")).find((t) => /Privacy Policy/.test(t.textContent));
_privTab?.click();
await sleep(60);
ok("legal: Privacy tab shows Privacy Policy content", /Privacy Policy/.test(doc.querySelector(".legal-pop .legal-body")?.textContent || "") && /Data Privacy Act/.test(doc.querySelector(".legal-pop .legal-body")?.textContent || ""));
// Close both the Legal modal and the FAQ popup.
doc.querySelectorAll(".legal-pop").forEach(p => p.querySelector(".pop-x")?.click());
await sleep(80);
ok("legal: close button removes the modal", !doc.querySelector(".legal-pop"));
ok("chrome: home icon shows on a non-landing screen", doc.querySelector("#home-btn")?.classList.contains("show"));
ok("roadmap: heading present (no standalone 'The 2027 terms')", !/The 2027 terms/.test(doc.querySelector("#app").textContent));
ok("roadmap: enrollment-opens nudge on upcoming terms (recommendation #3)", /Enrollment opens/.test(doc.querySelector("#app").textContent));
ok("roadmap mini gallery offers an all-artworks browser", !!doc.querySelector(".rm-spotlight-browse"));
doc.querySelector(".rm-spotlight-browse")?.click(); await sleep(80);
ok("roadmap artwork browser opens on demand", !!doc.querySelector(".artwork-browser[role='dialog']"));
ok("roadmap artwork browser includes all uploaded WebP artworks", (() => {
  const sources = [...doc.querySelectorAll(".artwork-browser .home-gallery-item img")]
    .map((image) => image.getAttribute("src"));
  return UPLOADED_ART.every((name) => sources.includes(`/art/optimized/${name}`)) &&
    sources.length >= UPLOADED_ART.length + 10;
})());
ok("roadmap artwork thumbnails load lazily and decode asynchronously", (() => {
  const images = [...doc.querySelectorAll(".artwork-browser .home-gallery-item img")];
  return images.length > 0 && images.every((image) =>
    image.getAttribute("loading") === "lazy" &&
    image.getAttribute("decoding") === "async" &&
    !image.classList.contains("animate-drift")
  );
})());
const artworkCount = doc.querySelectorAll(".artwork-browser .home-gallery-item").length;
Array.from(doc.querySelectorAll(".artwork-browser .home-gallery-filter-btn"))
  .find((button) => button.textContent === "Concept Art")?.click();
await sleep(40);
ok("roadmap artwork browser filters by category", (() => {
  const items = [...doc.querySelectorAll(".artwork-browser .home-gallery-item")];
  return items.length > 0 && items.length < artworkCount &&
    items.every((item) => item.querySelector(".home-gallery-badge")?.textContent === "Concept Art");
})());
Array.from(doc.querySelectorAll(".artwork-browser .home-gallery-filter-btn"))
  .find((button) => button.textContent === "All")?.click();
await sleep(40);
doc.querySelector(".artwork-browser .home-gallery-item")?.click();
await sleep(40);
ok("roadmap artwork browser opens individual artwork in a lightbox", !!doc.querySelector(".artwork-browser") && !!doc.querySelector(".gallery-lb"));
doc.querySelector(".gallery-lb .pop-x")?.click();
await sleep(40);
ok("closing an artwork lightbox keeps the all-artworks browser open", !!doc.querySelector(".artwork-browser") && !doc.querySelector(".gallery-lb"));
doc.querySelector(".artwork-browser-close")?.click(); await sleep(40);
ok("roadmap artwork browser closes without leaving the roadmap", !doc.querySelector(".artwork-browser") && !!doc.querySelector(".rm-track"));
ok("mobile milestone labels wrap into separate halves", /@media\(max-width:520px\)\{[\s\S]*?\.tl-lbl\{width:50%;white-space:normal;transform:none/.test(HTML));

doc.querySelector("#rm-syllabus")?.click(); await sleep(120);            // → term detail
ok("term detail: single-column syllabus layout (.term-layout, no .term-side)", !!doc.querySelector("#app .term-layout") && !!doc.querySelector("#app .term-main") && !doc.querySelector("#app .term-side"));
ok("term detail hides the artwork wall to keep syllabus pages light", !doc.querySelector("#app .term-gallery") && !doc.querySelector("#app .home-gallery-grid"));
ok("term detail: NO Tuition Summary in this window (redundant)", !/Tuition Summary/.test(doc.querySelector("#app .term-layout")?.textContent || ""));
ok("term detail: 'Build course workflow' button removed from syllabus", !doc.querySelector("#app .term-layout .btn-wf"));
ok("term detail: perk pill badge in header (studio lab access)", /Free Off-Peak Studio Lab Access at Upper Bonifacio Studio/.test(doc.querySelector("#app").textContent));
ok("term detail: curriculum flow — 4 rows + 4 thumbnails", doc.querySelectorAll("#app .curr-row").length === 4 && doc.querySelectorAll("#app .curr-thumb svg").length === 4);
ok("term detail: curriculum module dates + days (no 'Final' word)", (() => {
  const t = doc.querySelector("#app").textContent;
  return !/Final:/.test(t) && /Curriculum/.test(t) && /Mon · Wed · Fri/.test(t);
})());
ok("term detail: timeline — 2 milestone markers", doc.querySelectorAll("#app .tl-dot").length === 2 && /Week 7 · Midterms/.test(doc.querySelector("#app").textContent) && /Week 12 · Final Projects/.test(doc.querySelector("#app").textContent));
// The milestone markers carry the campaign anchors — the same dates the
// payment plan bills against — written the way a parent reads them.
{
  const term = serverTerms[0];
  const ms = serverMilestones(term);
  const t = doc.querySelector("#app").textContent || "";
  ok("term detail: week-7 milestone shows the campaign anchor date",
    t.includes(serverFormatDate(ms.mid)) && t.includes("Week 7 · Midterms"));
  ok("term detail: week-12 milestone shows the campaign anchor date",
    t.includes(serverFormatDate(ms.final)) && t.includes("Week 12 · Final Projects"));
  ok("term detail: term range reads in long format",
    t.includes(`${serverFormatDate(term.startDate)} – ${serverFormatDate(term.endDate)}`));
  ok("term detail: no raw ISO date is shown to the user",
    !/\b20\d\d-\d\d-\d\d\b/.test(t));
}
ok("term detail: no separate milestones section (milestones-row removed)", !doc.querySelector(".milestones-row"));
ok("term detail: NO 'Where to read policies' pointer", !/Where to read policies/.test(doc.querySelector("#app").textContent));
ok("term detail: back button jumps to masterclass roadmap ('← Back to masterclass roadmap')", /← Back to masterclass roadmap/.test(doc.querySelector(".back-btn")?.textContent || ""));
ok("term detail: back button is larger/prominent (.back-btn, 16px)", /\.back-btn\{[^}]*font-size:16px/.test(HTML));
ok("term detail: policies & payment NOT shown here (only in enroll)", (() => {
  const t = doc.querySelector("#app").textContent;
  return !/Withdrawal|Payment order|Do not send money|Security Bank|0000007820893/.test(t);
})());
ok("term detail: clock status badge present (countdown or in-progress)", !!doc.querySelector(".tld-pill-clock"));
ok("term detail: clock badge reads 'Starts in' (countdown) or 'Term in progress'", /Starts in|Term in progress/.test(doc.querySelector(".tld-pill-clock")?.textContent || ""));
ok("term detail: readable start–end dates (no raw ISO)", (() => {
  const t = doc.querySelector("#app").textContent;
  return /January|February|March|April|May|June|July|August|September|October|November|December/.test(t) && !/\d{4}-\d{2}-\d{2}/.test(t);
})());
ok("term detail: no bank name shown in app", !/Security Bank/.test(doc.querySelector("#app").textContent));
ok("term detail: no account number shown in app", !/0000007820893/.test(doc.querySelector("#app").textContent));

// ======================= ENROLL — reached via roadmap "Reserve Seat" CTA (no bank) =======================
// Back to the roadmap hub, then Reserve Seat on the active term → enroll wizard.
doc.querySelector(".back-btn")?.click(); await sleep(100);
Array.from(doc.querySelectorAll("#app button")).find((b) => /Reserve Seat with/.test(b.textContent))?.click(); // "Reserve Seat with ..." CTA
await sleep(100);
const setVal = (id, v) => { const n = doc.getElementById(id); if (!n) return; n.value = v; n.dispatchEvent(new win.Event("input", { bubbles: true })); };
setVal("e-student", "Test Student");
setVal("e-parent", "Ana Dela Cruz");
setVal("e-email", "ana@example.com");
const conts = () => Array.from(doc.querySelectorAll(".foot button")).find((b) => b.textContent === "Continue");
conts()?.click(); await sleep(80); // step 0 -> 1 (plan)
// Task J — selecting "Individual Modules" opens a module-selection popup;
// closing it updates the tuition breakdown realtime.
const _modsPlan = doc.querySelector("[data-ep='modules']");
if (_modsPlan) {
  _modsPlan.click(); await sleep(120);
  ok("taskJ modules: selecting Individual Modules opens a module-selection popup", !!doc.querySelector(".mod-pop"));
  const _modBtns = doc.querySelectorAll(".mod-pop .mod-list .wf-mod");
  if (_modBtns.length >= 2) {
    _modBtns[0].click(); await sleep(40);
    _modBtns[1].click(); await sleep(40);
    ok("taskJ modules: popup shows a realtime running total", /\d/.test(doc.querySelector(".mod-pop .mod-foot")?.textContent || ""));
  }
  doc.querySelector(".mod-pop .pop-x")?.click(); await sleep(120);
  ok("taskJ modules: closing the popup removes it", !doc.querySelector(".mod-pop"));
}
conts()?.click(); await sleep(80); // step 1 -> 2 (payment)
await sleep(80);
ok("enroll payment step reached (payment schedule shown)", /Payment schedule|Prospective payment schedule|No payments online/.test(doc.querySelector("#app").textContent));
ok("enroll payment: no bank name in app", !/Security Bank/.test(doc.querySelector("#app").textContent));
ok("enroll payment: no account number in app", !/0000007820893/.test(doc.querySelector("#app").textContent));
ok("enroll payment: value-added perk shown", /free facility use|Value-added/.test(doc.querySelector("#app").textContent));
// Due dates are shown the way a parent reads them, never as raw ISO.
ok("enroll payment: due dates are in long format", (() => {
  const rows = Array.from(doc.querySelectorAll("#app .es-pay")).map((n) => n.textContent || "");
  const withDates = rows.filter((r) => /due|·/.test(r));
  if (!withDates.length) return false;
  return withDates.every((r) => !/\b20\d\d-\d\d-\d\d\b/.test(r));
})());

// ---- step 2 -> 3 (review) : policies + reading emphasis before submit ----
conts()?.click(); await sleep(90);
ok("enroll review: reached review step (Submit enrollment button)", /Submit enrollment/.test(doc.querySelector("#app").textContent));
ok("enroll review: policies emphasized - read before submit", /Please read before you submit/.test(doc.querySelector("#app").textContent));
ok("enroll review: policies content shown (non-stackable, withdrawal, refunds, payment order)", (() => {
  const t = doc.querySelector("#app").textContent;
  return /Non-stackable/.test(t) && /Withdrawal/.test(t) && /Refunds/.test(t) && /Payment/.test(t);
})());
ok("enroll review: acknowledgment checkbox present", !!doc.querySelector("#e-policy"));
// parent fields were filled on step 0; submit should stay disabled until the checkbox is checked
await sleep(40);
const subBtn = () => Array.from(doc.querySelectorAll(".foot button")).find((b) => /Submit enrollment/.test(b.textContent));
ok("enroll review: submit disabled until policies acknowledged", subBtn()?.disabled === true);
const cb = doc.querySelector("#e-policy");
cb.checked = true; cb.dispatchEvent(new win.Event("input", { bubbles: true }));
cb.dispatchEvent(new win.Event("change", { bubbles: true }));
await sleep(40);
ok("enroll review: submit enabled after acknowledgment", subBtn()?.disabled === false);

// ===== Enroll 2-column layout: 2/3 details + 1/3 realtime tuition summary =====
ok("enroll: two-column layout (details 2/3 + tuition summary 1/3)", /\.enroll-layout\{[^}]*grid-template-columns:2fr 1fr/.test(HTML) && /\.enroll-main\{/.test(HTML) && /\.enroll-summary\{/.test(HTML) && /renderEnrollSummary\(summary,term,phase,quote\)/.test(HTML));
ok("enroll: realtime tuition summary recomputes from enroll state", /function renderEnrollSummary\(box,term,phase,quote\)/.test(HTML) && /function renderEnrollSummary[\s\S]*buildQuote\(\{plan:enroll\.plan/.test(HTML));

// Round 8: Done returns to the landing page; Check email opens CSDA's
// confirmation response to the recipient (the parent/guardian email).
ok("r8: enrollment 'Done' button returns to the landing page (screen=home)", /done-btn"\)\.onclick=\(\)=>\{[^}]*screen="home"/.test(HTML) && /done-btn"\)\.onclick[\s\S]{0,120}?render\(\)/.test(HTML));
ok("r8: enrollment inbox is the registrar's gmail", /enrollmentInbox:"horizonenrollments\.csda@gmail\.com"/.test(HTML));

// ===== Check email shows the confirmation the recipient received ==========
// It opens the email CSDA sent the parent — From CSDA, To the parent's
// address — not a mailto that asks the parent to write to themselves.
ok("r10: 'Check email' opens the received-email preview, not a mailto", /check-email-btn"\)\.onclick=\(\)=>\{\s*openCheckEmailPop\(r\)/.test(HTML) && !/check-email-btn"\)\.onclick[\s\S]{0,200}?mailto:/.test(HTML));
ok("r10: the preview is built by familyEmailHtml(r)", /function familyEmailHtml\(r\)/.test(HTML) && /openCheckEmailPop[\s\S]{0,1400}?familyEmailHtml\(r\)/.test(HTML));
ok("r10: the preview is addressed from CSDA to the recipient", /mail-row[\s\S]{0,400}?From[\s\S]{0,200}?To/.test(HTML));
ok("r10: the preview's sender and reply-to come from the server's email metadata",
  /meta\.fromName/.test(HTML) && /meta\.fromAddress/.test(HTML) && /meta\.replyTo/.test(HTML) && /meta\.subject/.test(HTML));
ok("r10: the pool flag comes from the server, not a fresh client-side guess",
  /typeof meta\.pool==="boolean"/.test(HTML));
ok("r10: an unsent email is never presented as delivered",
  /r\.mailSent!==false/.test(HTML) && /Preview email/.test(HTML));
ok("r10: the preview carries the subject line the server sends", /function enrollmentSubject\(r\)/.test(HTML) && /New enrollment — /.test(HTML) && /Pool request — /.test(HTML));
ok("r10: confirmation email includes reference + next steps", /Reference number: <strong style="font-size:16px">\$\{esc\(r\.reference\)\}/.test(HTML) && /PAYMENT\.order\.map/.test(HTML) && /PAYMENT\.notice/.test(HTML));
ok("r10: the preview keeps bank details out of the app", /CSDA never shows them on the app/.test(HTML) && !/familyEmailHtml[\s\S]{0,4000}?PAYMENT\.accountNumber/.test(HTML));
ok("r10: 'Reply to CSDA' replies to the school inbox, not the parent",
  /function replyHref\(r\)/.test(HTML) && /const inbox=meta\.replyTo\|\|SCHOOL\.enrollmentInbox/.test(HTML) && /return "mailto:"\+inbox/.test(HTML));
ok("dev: Nino Jose B. Seriosa credited as developer & concept (source + footer)", /Developer & concept: Nino Jose B\. Seriosa/.test(HTML) && /Developed & conceptualized by Nino Jose B\. Seriosa/.test(HTML));

// ======================= ROADMAP WINDOW — pool/FAQ no longer below the roadmap =======================
doc.querySelector("#home-btn")?.click(); await sleep(80);
const navBtn2 = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
navBtn2?.click(); await sleep(120);   // hero Navigate button → roadmap (hub)
ok("roadmap: pipeline removed (no pipe-graph)", !doc.querySelector(".pipe-graph"));
ok("roadmap: pipeline nodes removed (no pg-node)", doc.querySelectorAll(".pg-node").length === 0);
ok("roadmap: no old pipe-step markup", doc.querySelectorAll(".pipe-step").length === 0);
ok("roadmap: pool announcement NOT below the roadmap window", !doc.querySelector("#app .pool-footer"));
ok("roadmap: no automatic-updates pool footer text", !/automatic updates/i.test(doc.querySelector("#app").textContent));

// ======================= NON-ACTIVE TERM (Term 2) — Tuition Summary CTA becomes "Join the pool" =======================
doc.querySelectorAll(".rm-stage")[1].click(); // Term 2 (not yet open for enrollment)
await sleep(140);
ok("term2: changing terms loads that term's spotlight artwork", doc.querySelector("#app .rm-spotlight-image")?.getAttribute("src")==="/art/axetransparent-3d-asset-csda-png.webp");
ok("term2: non-active term still renders the roadmap Tuition Summary", /Tuition Summary/.test(doc.querySelector("#app .rm-est")?.textContent || ""));
ok("term2: Tuition Summary 'Reserve Seat' CTA becomes 'Join the pool'", /Join the pool/.test(doc.querySelector("#app #rm-reserve")?.textContent || ""));
ok("term2: pool form NOT inline in the Tuition Summary", !doc.querySelector("#app .rm-est input"));
ok("term2: Reserve Seat is NOT routed to enroll for inactive terms", (() => {
  // The reserve button opens the pool popup rather than the enroll wizard.
  doc.querySelector("#app #rm-reserve")?.click();
  return !doc.querySelector("#app .steps");
})());
// Round 6: the single pool CTA opens a popup with name/contact/email.
ok("term2: 'Join the pool' CTA opens the pool popup", !!doc.querySelector(".legal-pop"));
ok("taskJ reserve: pool popup has name, contact, and email fields", (() => {
  const p = doc.querySelector(".legal-pop");
  return !!p && !!p.querySelector("input[placeholder='Your name']") && !!p.querySelector("input[placeholder='Contact number']") && !!p.querySelector("input[type='email']");
})());
ok("term2: pool popup has a Join button (#pool-pop-join)", !!doc.querySelector("#pool-pop-join"));
// close the pool popup
doc.querySelector(".legal-pop .pop-x")?.click();
await sleep(40);
ok("term2: closing the pool popup removes it", !doc.querySelector(".legal-pop"));

// ======================= HOME ICON RETURNS TO LANDING =======================
doc.querySelector("#home-btn")?.click();
await sleep(120);
ok("home icon: returns to the landing from a term screen", !!doc.querySelector(".hero-text") && doc.querySelectorAll(".term-poster").length === 0);

// ======================= SUBTLE HOVER ON EVERY INTERACTIVE ELEMENT =======================
ok("hover: global subtle hover transition defined for interactive elements", /\.(cta-box|btn|tab|chip|mtag|opt|term-poster|back-btn)\b[^}]*transition:transform .15s/.test(HTML) && /\.(cta-box|btn|tab|chip|mtag|opt|term-poster|back-btn):hover\{[^}]*translateY\(-2px\)/.test(HTML));

// ======================= LANDING — logo-width alignment =======================
ok("landing: CTA row and countdown span the logo's shared width", (() => {
  const cta = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("");
  return /\.hero-text\{[^}]*max-width:460px/.test(cta) && /.hero-panel .hero-logo{[^}]*width:100%;max-width:none/.test(cta) && /.hero-panel .cta-row{[^}]*width:100%;max-width:100%/.test(cta) && /.hero-panel .cd-big{[^}]*width:100%;max-width:100%/.test(cta);
})());

// ======================= PAGE ENGINE vs SERVER ENGINE =======================
// index.html carries its own copy of the quote engine (the browser quotes
// live in the page; /api/enroll rebuilds the quote server-side before the
// email goes out). If the two copies drift, a parent sees one number and
// the registrar's email says another — so they are compared case by case.
{
  const cases = [
    { plan: "single", termId: "term-1", mode: "f2f", schedule: "installments" },
    { plan: "earlyBird", termId: "term-1", mode: "f2f", schedule: "installments" },
    { plan: "barkada", termId: "term-1", mode: "f2f", schedule: "installments" },
    { plan: "combo", termId: "term-1", mode: "f2f", schedule: "installments" },
    { plan: "combo", termId: "term-2", mode: "online", schedule: "installments" },
    { plan: "fullYear", termId: "term-1", mode: "f2f", schedule: "installments" },
    { plan: "legacy", termId: "term-1", mode: "f2f", schedule: "installments", legacyScope: "fullYear" },
    { plan: "modules", termId: "term-1", mode: "f2f", schedule: "installments", moduleIds: [1, 2] },
    { plan: "single", termId: "term-1", mode: "f2f", schedule: "half" },
    { plan: "single", termId: "term-1", mode: "online", schedule: "full" },
  ];
  for (const c of cases) {
    const page = win.buildQuote(c);
    const server = serverBuildQuote(c);
    ok(
      `quote engine: page and server agree — ${c.plan}/${c.schedule}`,
      page.total === server.total &&
        JSON.stringify(page.payments) === JSON.stringify(server.payments),
    );
  }

  // The 3-installment plan: 50% down, 30% mid-term, 20% at the end.
  const inst = serverBuildQuote({ plan: "single", termId: "term-1", mode: "f2f", schedule: "installments" });
  ok(
    "installments: 50% down / 30% mid-term / 20% final",
    inst.payments.map((p) => p.label).join(" / ") === "50% down / 30% mid-term / 20% final",
  );
  ok("installments: mid-term falls on the week-7 midterms checkpoint", inst.payments[1].dueOn === "2027-02-22");
  ok("installments: final falls on the week-12 final-projects checkpoint", inst.payments[2].dueOn === "2027-03-29");
  ok(
    "installments: the three payments sum to the total",
    inst.payments.reduce((a, p) => a + p.amount, 0) === inst.total,
  );
}

// ======================= CONFIRMATION: CHECK EMAIL + DONE =======================
// Drive it for real: enroll on the 3-installment plan, open the email the
// recipient got, then press Done and make sure we are back on the landing
// page.
{
  doc.querySelector("#home-btn")?.click(); await sleep(100);
  const nav3 = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
  nav3?.click(); await sleep(140);
  // Pick Term 1 (the term that is open for enrollment) before opening its
  // syllabus — earlier checks left the roadmap on Term 2.
  doc.querySelectorAll(".rm-stage")[0]?.click(); await sleep(140);
  doc.querySelector("#rm-syllabus")?.click(); await sleep(160);
  Array.from(doc.querySelectorAll("#app .cta-box")).find((b) => /^Enroll now/i.test((b.textContent || "").trim()))?.click();
  await sleep(160);

  setVal("e-student", "Preview Student");
  setVal("e-parent", "Preview Parent");
  setVal("e-email", "preview@example.com");

  const cont = () => Array.from(doc.querySelectorAll(".foot button")).find((b) => b.textContent === "Continue");
  cont()?.click(); await sleep(100);   // step 0 -> 1 (plan)
  cont()?.click(); await sleep(140);   // step 1 -> 2 (payment)

  // Pick the 3-installment plan so the preview shows the 50/30/20 split.
  const schedSel = doc.getElementById("e-sched2") || doc.getElementById("e-sched");
  ok("confirmation: the payment schedule can be set to the 3-installment plan",
    !!schedSel && Array.from(schedSel.options).some((o) => /Pay in 3/.test(o.textContent || "")));
  if (schedSel) {
    schedSel.value = "installments";
    schedSel.dispatchEvent(new win.Event("change", { bubbles: true }));
    await sleep(120);
  }
  const rows = Array.from(doc.querySelectorAll("#app .es-pay")).map((n) => (n.textContent || "").replace(/\s+/g, " ").trim());
  ok("confirmation: the enrollment screen shows the 50/30/20 split with long dates",
    rows.some((r) => /50% down/.test(r)) &&
      rows.some((r) => /30% mid-term/.test(r) && /February 22, 2027/.test(r)) &&
      rows.some((r) => /20% final/.test(r) && /March 29, 2027/.test(r)));

  cont()?.click(); await sleep(140);   // step 2 -> 3 (review)
  const ack = doc.querySelector("#e-policy");
  if (ack) { ack.checked = true; ack.dispatchEvent(new win.Event("change", { bubbles: true })); }
  await sleep(60);
  Array.from(doc.querySelectorAll(".foot button")).find((b) => /Submit enrollment/.test(b.textContent || ""))?.click();
  await sleep(300);

  const conf = doc.querySelector("#app .conf");
  ok("confirmation: the seat is confirmed with a reference number", !!conf && !!conf.querySelector(".ref"));
  ok("confirmation: 'Done' and 'Check email' are both offered",
    !!doc.getElementById("done-btn") && !!doc.getElementById("check-email-btn"));

  // --- Check email opens the message the recipient received ---
  doc.getElementById("check-email-btn")?.click(); await sleep(160);
  const mail = doc.querySelector(".mail-card");
  ok("confirmation: 'Check email' opens the received-email preview", !!mail);
  if (mail) {
    const hdr = (mail.querySelector(".mail-hdr")?.textContent || "").replace(/\s+/g, " ");
    const body = (mail.querySelector(".mail-body")?.textContent || "").replace(/\s+/g, " ");
    ok("confirmation: the preview is from CSDA to the recipient's address",
      /From/.test(hdr) && /Cordillera School of Digital Arts/.test(hdr) &&
        /To/.test(hdr) && /preview@example\.com/.test(hdr) && /Subject/.test(hdr));
    ok("confirmation: the preview shows the sender address the mail came from",
      /horizonenrollments\.csda@gmail\.com/.test(hdr));
    ok("confirmation: the preview carries the recipient's reference number",
      body.includes((conf.querySelector(".ref")?.textContent || "").trim()));
    ok("confirmation: the preview shows the 50/30/20 payment schedule with long dates",
      /50% down/.test(body) && /30% mid-term/.test(body) && /February 22, 2027/.test(body) &&
        /20% final/.test(body) && /March 29, 2027/.test(body));
    ok("confirmation: the preview shows no raw ISO date", !/\b20\d\d-\d\d-\d\d\b/.test(body));
    ok("confirmation: the preview does not leak bank details into the app",
      !/0000007820893/.test(body) && !/Security Bank/.test(body));
    const reply = doc.getElementById("mail-reply");
    ok("confirmation: 'Reply to CSDA' points at the school enrollment inbox",
      !!reply && (reply.getAttribute("href") || "").startsWith("mailto:horizonenrollments.csda@gmail.com"));
    ok("confirmation: the reply link does not address the parent",
      !!reply && !(reply.getAttribute("href") || "").includes("preview@example.com"));
    ok("confirmation: the reply link carries the reference number",
      !!reply && decodeURIComponent(reply.getAttribute("href") || "").includes((conf.querySelector(".ref")?.textContent || "").trim()));
    doc.getElementById("mail-close")?.click(); await sleep(80);
  }
  ok("confirmation: closing the preview removes it", !doc.querySelector(".mail-card"));

  // --- Done goes back to the landing page ---
  doc.getElementById("done-btn")?.click(); await sleep(160);
  ok("confirmation: 'Done' returns to the landing page",
    !doc.querySelector("#app .conf") && !!doc.querySelector(".hero-text") && !doc.querySelector("#app .steps"));

  // --- When the email was never sent, it must not read as delivered ---
  {
    const realFetch = win.fetch;
    win.fetch = async () => ({ ok: true, json: async () => ({ ok: true, reference: "CSDA-2027-NOMAIL", emails: { familySent: false, registrarSent: false } }) });
    doc.querySelector("#home-btn")?.click(); await sleep(120);
    const nav4 = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
    nav4?.click(); await sleep(140);
    doc.querySelectorAll(".rm-stage")[0]?.click(); await sleep(140);
    doc.querySelector("#rm-syllabus")?.click(); await sleep(160);
    Array.from(doc.querySelectorAll("#app .cta-box")).find((b) => /^Enroll now/i.test((b.textContent || "").trim()))?.click();
    await sleep(160);
    setVal("e-student", "No Mail Student");
    setVal("e-parent", "No Mail Parent");
    setVal("e-email", "nomail@example.com");
    const cont2 = () => Array.from(doc.querySelectorAll(".foot button")).find((b) => b.textContent === "Continue");
    cont2()?.click(); await sleep(100);
    cont2()?.click(); await sleep(140);
    cont2()?.click(); await sleep(140);
    const ack2 = doc.querySelector("#e-policy");
    if (ack2) { ack2.checked = true; ack2.dispatchEvent(new win.Event("change", { bubbles: true })); }
    await sleep(60);
    Array.from(doc.querySelectorAll(".foot button")).find((b) => /Submit enrollment/.test(b.textContent || ""))?.click();
    await sleep(300);

    const btn = doc.getElementById("check-email-btn");
    ok("confirmation: an unsent email is not presented as delivered",
      !!btn && btn.textContent.trim() === "Preview email" &&
        /could not be sent/i.test(doc.querySelector("#app .conf")?.textContent || ""));
    btn?.click(); await sleep(160);
    const card2 = doc.querySelector(".mail-card");
    ok("confirmation: the preview of an unsent email says so",
      !!card2 && /not sent yet/i.test(card2.querySelector(".legal-head")?.textContent || "") &&
        /could not send/i.test(card2.querySelector(".legal-sub")?.textContent || ""));
    doc.getElementById("mail-close")?.click(); await sleep(80);
    win.fetch = realFetch;
  }
}

console.log(`\n${pass}/${pass + fail} landing/fees/enroll render checks passed`);
if (errors.length) { console.log("JS errors:", errors); }
process.exit(fail === 0 && errors.length === 0 ? 0 : 1);

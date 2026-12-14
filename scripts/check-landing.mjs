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
// Round 5: there is no floating home icon any more — each inner view carries
// its own top-left back pill. The harness returns to the landing by pressing it.
function goHome(){
  const back=doc.querySelector("#app .rm-back");
  if(back){ back.click(); return; }
  const heroCta=Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b)=>/Navigate Masterclass Roadmap/.test(b.textContent||""));
  if(!heroCta){ win.screen="home"; win.render(); }
}

const ok = (name, cond) => { if (cond) { pass++; console.log("✓ " + name); } else { fail++; console.log("✗ " + name); } };

await sleep(200);
const text = () => doc.querySelector("#app").textContent;

// ======================= HOME — clipped hero, crossfade, countdown =======================
ok("hero present (.hero)", !!doc.querySelector(".hero"));
ok("hero is FULL-BLEED (fixed, covers viewport, no clipping box)", /\.hero\{[^}]*position:fixed;inset:0/.test(HTML) && !/\.hero\{[^}]*border-radius/.test(HTML));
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
// ======================= HOME — artboard hero =======================
ok("hero artboard supplies the two decorative plates; the wordmark is in the flow column",
  doc.querySelector(".hero .hero-stage .layer-bg")?.getAttribute("src") === "/art/hero-forest.webp" &&
  doc.querySelector(".hero .hero-stage .layer-front")?.getAttribute("src") === "/art/hero-creature.webp" &&
  !doc.querySelector(".hero .hero-stage .layer-logo") &&
  doc.querySelector(".hero-text .hero-logo")?.getAttribute("src") === "/art/logowhite.webp");
ok("hero stage keeps exact 16:9 registration while covering the viewport",
  /\.hero-stage\{[^}]*width:max\(100vw,177\.78dvh\);height:max\(100dvh,56\.25vw\)/.test(HTML));
ok("hero wordmark carries the accessible school name",
  doc.querySelector(".hero-text .hero-logo")?.getAttribute("alt") === "Cordillera School of Digital Arts — 2027 Term Classes");
ok("hero background plate drifts on a slow depth loop",
  /\.layer-bg\{[^}]*animation:heroBgDepth 14s/.test(HTML) && /@keyframes heroBgDepth/.test(HTML));
ok("hero creature plate drifts on a slowed 21.25s parallax loop",
  /\.layer-front\{[\s\S]*?animation:heroCreatureDrift 21\.25s/.test(HTML) &&
  /@keyframes heroCreatureDrift\{[\s\S]*?50%\{transform:translate3d\(2\.4%,-\.4%,0\)\}/.test(HTML));
ok("hero artboard plates are decorative; the in-flow wordmark is not hidden",
  doc.querySelector(".hero .layer-bg")?.getAttribute("aria-hidden") === "true" &&
  doc.querySelector(".hero .layer-front")?.getAttribute("aria-hidden") === "true" &&
  !doc.querySelector(".hero-text .hero-logo")?.hasAttribute("aria-hidden"));
ok("hero overlay sits above the artboard and is viewport-bleed",
  /body\.screen-home #app\{[^}]*position:fixed;inset:0;z-index:3/.test(HTML));
// ===== Round 16 — hero 2.5D depth engine: boost table, clamps, gyro unlock =====
ok("r16: depth table boosts background 1.10 / keeps logo 1.00 / boosts foreground 1.20",
  /bg:\s*\{ boost:1\.10, refX:16, refY:10, maxX:14, maxY:10, overscan:1\.06 \}/.test(HTML) &&
  /logo:\s*\{ boost:1\.00 \}/.test(HTML) &&
  /front: \{ boost:1\.20, refX:20, refY:12, maxX:24, maxY:18, tiltMax:4\.5 \}/.test(HTML));
ok("r16: the layers are displace via translate3d inside their hard clamps",
  /bg\.style\.transform="scale\("\+L\.bg\.overscan\+"\) translate3d\("/.test(HTML) &&
  /heroClamp\(-p\.cx\*L\.bg\.refX\*L\.bg\.boost, -L\.bg\.maxX, L\.bg\.maxX\)/.test(HTML) &&
  /heroClamp\(p\.cx\*L\.front\.refX\*L\.front\.boost, 0, L\.front\.maxX\)/.test(HTML) &&
  /heroClamp\(p\.cy\*L\.front\.refY\*L\.front\.boost, -L\.front\.maxY, L\.front\.maxY\)/.test(HTML));
ok("r16: the logo keeps its original 7/5px focal amplitude (0% change)",
  /logo\.style\.translate=\(p\.cx\*7\)\.toFixed\(2\)\+"px "\+\(p\.cy\*5\)\.toFixed\(2\)\+"px"/.test(HTML));
// ===== Round 20 — the Hero UI stack rides the wordmark's focal plane =====
// The description card, dual CTAs, D/H/M/S countdown and the Early Bird strip
// all live in .hero-panel, which receives the logo's EXACT translate3d output
// in the same rAF tick — one rigid body, no independent UI amplitude.
ok("r20: the foreground UI stack is bound to the wordmark's exact transform",
  /const ui=document\.querySelector\("\.hero-text \.hero-panel"\)/.test(HTML) &&
  /logo\.style\.translate=\(p\.cx\*7\)\.toFixed\(2\)\+"px "\+\(p\.cy\*5\)\.toFixed\(2\)\+"px"/.test(HTML) &&
  /if\(ui\) ui\.style\.transform="translate3d\("\+\(p\.cx\*7\)\.toFixed\(2\)\+"px,"\+\(p\.cy\*5\)\.toFixed\(2\)\+"px,0\)"/.test(HTML));
ok("r20: the old shallower UI amplitude (-3.5/-2.5) is gone, so nothing drifts out of lockstep",
  !/-3\.5/.test(HTML) && !/ui\.style\.translate=\(/.test(HTML) &&
  /if\(ui\)\{ ui\.style\.transform="translate3d\(0,0,0\)"; ui\.style\.translate=""; \}/.test(HTML));
ok("r20: the UI plane is its own GPU layer and drops the hint under reduced motion",
  /\.hero-panel\{[\s\S]{0,600}?will-change:transform/.test(HTML) &&
  /\.hero-panel\{will-change:auto;transform:none\}/.test(HTML));
ok("r20: the logo itself is still a sibling, never a child, of the moved stack",
  /\.hero-logo\{[\s\S]{0,200}?z-index:2/.test(HTML) &&
  !/\.hero-panel[^{]*\{[^}]*\.hero-logo/.test(HTML));
ok("r20: no hover/tap pause is wired onto either CTA",
  !/cta\.onclick=[\s\S]{0,80}?pauseHero/i.test(HTML) && !/heroParallax\.[a-z]*hovered/i.test(HTML) &&
  !/addEventListener\("mouseenter",[^)]*hero/i.test(HTML));

ok("r16: interpolation is 5% snappier (0.126 active / 0.06825 idle)",
  /easeActive:0\.126/.test(HTML) && /easeIdle:0\.06825/.test(HTML) &&
  /const ease=p\.touching\?L\.easeActive:L\.easeIdle;/.test(HTML));
ok("r16: background and foreground PNGs carry will-change:transform",
  /\.hero-plate\{[\s\S]{0,220}?will-change:transform/.test(HTML) &&
  /\.hero\.hero-parallax-live \.layer-bg,\n\s*\.hero\.hero-parallax-live \.layer-front\{animation:none\}/.test(HTML));
ok("r16: the hero clips its foreground (overflow:clip with an overflow-x fallback)",
  /\.hero\{\n\s*position:fixed;inset:0;z-index:0;color:#FAF7F2;[\s\S]{0,400}?overflow:hidden;\n\s*overflow-x:hidden;\n\s*overflow:clip;/.test(HTML) &&
  !/\.hero\{[^}]*overflow-y:auto/.test(HTML));
ok("r16: the gyro is normalised to ±30deg around a 45deg handheld hold",
  /heroClamp\(beta - HERO_HOLD_BETA, -HERO_TILT_DEG, HERO_TILT_DEG\)/.test(HTML) &&
  /heroClamp\(g, -HERO_TILT_DEG, HERO_TILT_DEG\)/.test(HTML) &&
  /HERO_TILT_DEG = 30, HERO_HOLD_BETA = 45/.test(HTML));
ok("r16: iOS unlocks silently on the first tap with a single shared latch",
  /window\.addEventListener\("touchstart", silentUnlock, \{once:true, passive:true\}\)/.test(HTML) &&
  /window\.addEventListener\("click", silentUnlock, \{once:true, passive:true\}\)/.test(HTML) &&
  /if\(unlockAsked\) return;/.test(HTML) &&
  /requestPermission\(\)/.test(HTML) && /\.catch\(function\(\)\{\}\)/.test(HTML));
ok("r16: no Enable-Gyroscope modal, toast, pill or floating button is rendered",
  !/motion-pill/.test(HTML) && !/Enable motion/i.test(HTML) && !/Enable Gyroscope/i.test(HTML));
ok("r16: the rAF loop parks itself while the document is hidden",
  /document\.addEventListener\("visibilitychange"/.test(HTML) &&
  /document\.visibilityState==="hidden"/.test(HTML) &&
  /cancelAnimationFrame\(p\.raf\)/.test(HTML));
ok("r16: reduced motion pins the plates flat instead of animating them",
  /@media\(prefers-reduced-motion:reduce\)\{\n\s*\.hero-plate\{will-change:auto\}/.test(HTML) &&
  /if\(HERO_REDUCED_MOTION\)\{[\s\S]{0,600}?bgPlate\.style\.transform="scale\("\+HERO_PARALLAX\.bg\.overscan\+"\) translate3d\(0,0,0\)"/.test(HTML));
ok("hero dark artboard keeps a screen-reader heading for the landing",
  doc.querySelector(".hero-text .sr-only")?.tagName === "H1");
ok("hero description retained (Three 14-week terms)", /Three 14-week terms/.test(text()));
ok("CTA is 'Enroll now'", /^Enroll now/.test((doc.querySelector(".hero-text .cta-box")?.textContent || "").trim()) && !!doc.querySelector(".hero-text .cta-box .btn-label"));
ok("CTA pair is an equal 2-col grid (1fr 1fr / 14px gap), both solid #E01A59 with white bold copy, no border", /\.hero-panel \.cta-row\{[\s\S]{0,200}?display:grid;grid-template-columns:1fr 1fr;gap:14px/.test(HTML) && /\.hero-panel \.cta-box--primary,\s*\n?\s*\.hero-panel \.cta-box--secondary\{[^}]*background-color:#E01A59!important;color:#FFFFFF;font-weight:700;border:none/.test(HTML) && /\.hero-panel .cta-row \.cta-box\{[^}]*white-space:nowrap;word-break:keep-all/.test(HTML) && /\.hero-panel \.cta-box:hover \.btn-arrow/.test(HTML));
ok("CTA hover is #C8144E with the soft magenta glow, active press is #B01044", /:hover,/.test(HTML) && /background-color:#C8144E!important/.test(HTML) && /box-shadow:0 12px 28px rgba\(224,26,89,\.38\)/.test(HTML) && /background-color:#B01044!important/.test(HTML));
ok("CTA sheen sweep, magnetic pull and ripple are all still wired", /\.hero-panel \.cta-box::before\{[\s\S]{0,200}?linear-gradient\(105deg/.test(HTML) && /\.hero-panel \.cta-box:hover::before\{left:145%\}/.test(HTML) && /function initHeroCtas/.test(HTML) && /btn-ripple/.test(HTML));

// Ordered block under the CTA: label -> countdown -> early bird
ok("the 'Term N starts in' label is gone from above the countdown", !doc.querySelector(".hero-text .cd-label"));
ok("countdown present (.cd-big)", !!doc.querySelector(".hero-text .cd-big"));
ok("countdown is d/h/m/s (4 units)", doc.querySelectorAll(".hero-text .cd-big .u").length === 4);
ok("hero countdown fills the shared width with four equal columns", /\.hero-panel \.cd-big\{[^}]*width:100%;max-width:100%/.test(HTML) && /\.hero-panel \.cd-big \.cd-units\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:clamp\(8px,\.7vw,12px\);width:100%\}/.test(HTML));
ok("countdown boxes are Glacial Mist in the single light theme", /\.hero-panel \.cd-big \.u\{[^}]*background:rgba\(220,230,236,\.88\)/.test(HTML) && /\.hero-panel \.cd-big \.u span\{[^}]*color:var\(--cord-slate\)/.test(HTML));
ok("promo is one full-width, centred floating block (no box/pill) on desktop", /#earlyBirdPromo\{[\s\S]{0,500}?background:none;border:none;box-shadow:none/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,500}?width:100%;max-width:100%/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,500}?display:flex;flex-wrap:wrap;align-items:center;justify-content:center/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,500}?white-space:nowrap/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,600}?font-size:clamp\(\.76rem,\.92vw,\.96rem\);font-weight:700/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,600}?letter-spacing:\.05em;line-height:1\.5/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,600}?text-shadow:0 2px 10px rgba\(15,28,38,\.92\),0 1px 3px rgba\(0,0,0,\.85\)/.test(HTML));
ok("promo stays a clean centred stack on phones (<=768px) with no mid-phrase breaks", /@media\(max-width:768px\)\{\s*\.hero-panel \.eb-text,#earlyBirdPromo\{[\s\S]{0,200}?flex-wrap:wrap;justify-content:center/.test(HTML) && /gap:4px 10px;white-space:nowrap;text-align:center/.test(HTML));
ok("countdown locked to the next term's opening session (Term 1 = 2027-01-11T17:00+08:00 on the pinned date)", doc.querySelector(".hero-text .cd-big")?.dataset.cdBig === "2027-01-11T17:00:00+08:00");
ok("countdown sits directly below the CTA pair (no label between)", (() => {
  const cta = doc.querySelector(".hero-text .cta-box");
  const cd = doc.querySelector(".hero-text .cd-big");
  return cta && cd && (cta.compareDocumentPosition(cd) & win.Node.DOCUMENT_POSITION_FOLLOWING)
    && !doc.querySelector(".hero-text .cd-label");
})());
ok("early-bird note follows the countdown", (() => {
  const cd = doc.querySelector(".hero-text .cd-big");
  const eb = doc.querySelector(".hero-text .eb-text");
  return cd && eb && (cd.compareDocumentPosition(eb) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());

// Plain-text early-bird line (NOT in a box), below the countdown
ok("early-bird promo renders the five segments in order, separated by bullets", (() => {
  const segs = [...doc.querySelectorAll(".hero-text .eb-text .eb-seg")].map((n) => n.textContent.trim());
  return JSON.stringify(segs) === JSON.stringify(["EARLY BIRD","15% OFF","LIVE NOW","SAVE ₱3,790","ENDS DECEMBER 27, 2026"])
    && doc.querySelectorAll(".hero-text .eb-text .eb-sep").length === 4;
})());
ok("early-bird promo carries the #earlyBirdPromo id and lives right below the countdown", (() => {
  const promo = doc.getElementById("earlyBirdPromo");
  const cd = doc.querySelector(".hero-text .cd-big");
  return !!promo && !!cd && promo.previousElementSibling === cd;
})());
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
ok("landing: description, CTA row, countdown, promo, and footer fill the shared measure", /.hero-panel .hero-description{[^}]*width:100%;max-width:100%/.test(HTML) && /.hero-panel .cta-row{[^}]*width:100%;max-width:100%/.test(HTML) && /.hero-panel .cd-big{[^}]*width:100%;max-width:100%/.test(HTML) && /#earlyBirdPromo{[\s\S]{0,300}?width:100%;max-width:100%/.test(HTML) && /.hero-panel .hero-footer{[^}]*width:100%/.test(HTML));
// Phones (≤768px): the artboard reframes so the creature stays readable and
// the overlay keeps a safe bottom gutter.
ok("mobile: ≤768px reframes the artboard and pads the overlay", (() => {
  const i = HTML.indexOf("@media(max-width:768px){");
  if (i < 0) return false;
  let depth = 0, j = i, end = -1;
  for (; j < HTML.length; j++) {
    if (HTML[j] === "{") depth++;
    else if (HTML[j] === "}") { depth--; if (depth === 0) { end = j; break; } }
  }
  if (end < 0) return false;
  const block = HTML.slice(i, end + 1);
  return /\.layer-logo\{[^}]*transform:scale\(1\.55\)/.test(block)
    && /\.layer-front\{[^}]*transform:scale\(\.82\)/.test(block)
    && /\.util-stack,\.utility-controls\{display:none!important\}/.test(block)
    && /\.cta-box/.test(HTML) && /\.cd-big/.test(HTML);
})());
// Recommendation #6 — absolute saving surfaced on the hero
ok("landing: early-bird absolute saving surfaced on hero", /SAVE ₱3,790/.test(doc.querySelector(".hero-text .eb-text")?.textContent || "") && /color:#E01A59/.test(HTML));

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
ok("hero scrim is a LOCAL bottom-anchored Midnight wash, never a light full-screen gradient", /\.hero-scrim\{[\s\S]{0,320}?radial-gradient\(72% 78% at 0% 74%/.test(HTML) && /\.hero-scrim::after\{[\s\S]{0,320}?linear-gradient\(180deg, rgba\(15,28,38,0\) 0%, rgba\(15,28,38,\.42\) 46%, rgba\(15,28,38,\.80\) 100%\)/.test(HTML) && !/\.hero-scrim\{[\s\S]{0,400}?rgba\(220,230,236,\.[0-9]+\) 0%/.test(HTML) && /hero\.appendChild\(stage\);[\s\S]*?hero\.appendChild\(scrim\)/.test(HTML));
ok("mobile keeps one full-width overlay column (no split panel)", /\.hero-text\{width:100%;padding:18px 18px/.test(HTML) && !/hero-panel\{background:transparent/.test(HTML));
ok("the hero column stacks the wordmark above the copy in normal flow", /\.hero-text\{[\s\S]{0,300}?display:flex;flex-direction:column;align-items:flex-start/.test(HTML) && /\.hero-panel\{[\s\S]{0,200}?display:flex;flex-direction:column;align-items:flex-start;gap:18px/.test(HTML));
ok("r8: hero overlay copy uses the theme ink over the artboard", /\.hero-text\{[\s\S]{0,400}?color:var\(--ink\)/.test(HTML));
ok("hero-specific title styling is removed", !/\.hero-text h1\{/.test(HTML));
ok("r8: hero description is a glass card with a 3px cyan left rule and fluid type", /\.hero-panel .hero-description\{[\s\S]{0,500}?border-left:3px solid var\(--cord-cyan\)/.test(HTML) && /\.hero-panel .hero-description\{[\s\S]{0,500}?background:rgba\(220,230,236,\.88\)/.test(HTML) && /\.hero-panel .hero-description\{[\s\S]{0,500}?backdrop-filter:blur\(12px\)/.test(HTML) && /\.hero-panel .hero-description\{[\s\S]{0,500}?font-size:clamp\(\.9rem,1\.05vw,1\.05rem\)/.test(HTML));
ok("r8: the countdown has no text label above it", !/hero-panel \.cd-label\{/.test(HTML));
ok("r8: hero early-bird text fluid clamp()", /#earlyBirdPromo{[\s\S]{0,400}?font-size:clamp\(/.test(HTML));
ok("r8: hero CTA fluid clamp()", /\.hero-text \.cta-box\{[^}]*clamp\(/.test(HTML));
ok("r8: hero countdown numbers fluid clamp()", /\.cd-big \.u b\{[^}]*clamp\(/.test(HTML) && /\.cd-big \.u\{[^}]*min-width:clamp\(/.test(HTML));
ok("r8: hero text block matches the wordmark measure in a flow column", /\.hero-text\{[\s\S]{0,400}?width:min\(92vw,var\(--hero-logo-w,38vw\)\)/.test(HTML) && /\.hero-logo\{[\s\S]{0,300}?max-width:var\(--hero-logo-w,38vw\)/.test(HTML));
ok("r8: hero landing container is a full-bleed flow column that fits 100vh", /body\.screen-home #app\{[^}]*position:fixed;inset:0[^}]*display:flex;flex-direction:column[^}]*height:100dvh/.test(HTML));
ok("hero wordmark is an in-flow block image, contained and drop-shadowed", /\.hero-logo\{[^}]*display:block[^}]*width:100%;max-width:var\(--hero-logo-w,38vw\)/.test(HTML) && /\.hero-logo\{[^}]*drop-shadow/.test(HTML));
ok("r8: desktop hero column is capped by the viewport, not a 900px box", /\.hero-text\{[\s\S]{0,400}?width:min\(92vw,var\(--hero-logo-w,38vw\)\)/.test(HTML) && !/max-width:900px/.test(HTML));
// Landing "Enroll now" leads to the full syllabus page of the current active
// term (early-bird term), not straight into enroll. The syllabus page carries
// its own "Enroll now" CTA that starts the enrollment flow for that term.
// Round 19: "Enroll now" resolves the ACTIVE term from the 2027 calendar and
// opens that term's enrollment form as a modal over the Studio Pipeline.
ok("r19 landing: Enroll now resolves the active term and opens its form",
  /cta\.onclick=\(\)=>\{ openActiveTermEnrollment\(\); \}/.test(HTML) &&
  /function openActiveTermEnrollment\(\)\{[\s\S]{0,900}?getActiveEnrollmentTerm\(now\)/.test(HTML) &&
  !/cta\.onclick=[^;]*term-1/.test(HTML));

// Footer always visible
ok("landing hides the external footer on the artboard hero", /body\.screen-home \.footer,body\.screen-home \.footer\.hidden\{display:none\}/.test(HTML));
ok("roadmap footer returns to normal flex flow", /body\.screen-roadmap \.footer\{position:static[^}]*flex:0 0 auto[^}]*text-align:center[^}]*font-size:11px/.test(HTML));
const footerText = doc.querySelector(".footer")?.textContent || "";
ok("footer: 'Cordillera School of Digital Arts, Inc. 2027 All rights reserved.'", /Cordillera School of Digital Arts, Inc\. 2027 All rights reserved\./.test(footerText));

// Theme — Warm Clay & Ink palette
ok("palette: the five Cordillera swatches are declared as tokens", /--cord-midnight:#0F1C26/.test(HTML) && /--cord-slate:#253D4D/.test(HTML) && /--cord-mist:#DCE6EC/.test(HTML) && /--cord-magenta:#E01A59/.test(HTML) && /--cord-cyan:#5CE1E6/.test(HTML));
ok("palette: round-5 canvas is #DCE6EC with #F7FAFC cards and #EDF2F6 nested surfaces", /--ed-canvas:#DCE6EC/.test(HTML) && /--ed-card:#F7FAFC/.test(HTML) && /--ed-nest:#EDF2F6/.test(HTML) && /--bg:var\(--ed-canvas\); --paper:var\(--ed-card\)/.test(HTML) && /--surface:var\(--ed-nest\)/.test(HTML));
ok("palette: light mode ink is #0F1C26 with #4A6070 body copy", /--ed-ink:#0F1C26/.test(HTML) && /--ed-slate:#4A6070/.test(HTML) && /--ink:var\(--ed-ink\); --ink-strong:var\(--ed-ink\)/.test(HTML) && /--ink6:var\(--ed-slate\); --ink5:var\(--ed-slate\)/.test(HTML));
ok("palette: Electric Magenta #E01A59 is the only accent in inner views", /--ed-accent:#E01A59/.test(HTML) && /--accent:var\(--cord-magenta\)/.test(HTML) && /--focus:var\(--ed-accent\)/.test(HTML) && /--link:var\(--ed-accent\)/.test(HTML));
ok("palette: light is the only theme — no dark branch ships at all", !/\[data-theme="dark"\]/.test(HTML) && /<html lang="en" data-theme="light">/.test(HTML) && /name="color-scheme" content="light"/.test(HTML));
ok("palette: dark mode surfaces are Stormy Slate with 16% mist borders", /--paper:var\(--cord-slate\)/.test(HTML) && /--line:var\(--cord-mist-16\)/.test(HTML));
ok("palette: dark mode type is Glacial Mist brightened to white for emphasis", /--ink:var\(--cord-mist\)/.test(HTML) && /--ink-strong:#FFFFFF/.test(HTML));
ok("palette: legacy ochre/pink tokens alias the new magenta", /--brand-pink:var\(--cord-magenta\)/.test(HTML) && /--brand-pink-deep:var\(--cord-magenta-deep\)/.test(HTML));
ok("palette: hero overlay copy follows the theme ink token", /\.hero-text\{[\s\S]{0,400}?color:var\(--ink\)/.test(HTML));
ok("round 5: early-bird copy is crisp white with a dark drop-shadow (no light wash to lean on)", /#earlyBirdPromo\{[\s\S]{0,600}?text-align:center;color:#FFFFFF/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,600}?text-shadow:0 2px 10px rgba\(15,28,38,\.92\)/.test(HTML));
ok("round 5: no legacy top-left install button is appended to .chrome", !/document\.querySelector\("\.chrome"\)[\s\S]{0,120}?appendChild\(btn\)/.test(HTML) && !/btn\.className="corner-btn hidden"/.test(HTML));

// ======================= CORE FEATURES — live countdown, readable dates, fullscreen, responsive =======================
ok("countdown: counts against REAL current time (live d/h/m/s ticking)", /target\.getTime\(\)-now\.getTime\(\)/.test(HTML));
ok("countdown: no midnight-of-today reference (would freeze h/m/s at 00)", !/midnight=new Date\(now\.getFullYear/.test(HTML));
ok("dates: fmtDate readable-format helper present", /function fmtDate\(iso\)/.test(HTML));
ok("dates: helper produces 'Month D, YYYY' (en-US long month)", /month:"long",day:"numeric",year:"numeric"/.test(HTML));
ok("fullscreen: no auto-fullscreen helper exists any more", !/tryAutoFullscreen/.test(HTML));
ok("fullscreen: fullscreen is only ever entered from the utility button", !/requestFullscreen[\s\S]{0,80}addEventListener\(\"pointerdown\"/.test(HTML) && /fsBtn\.onclick=\(\)=>\{ toggleFullscreen\(\); \}/.test(HTML));
ok("responsive: body fills viewport with viewport-locked flex column", /body\{[^}]*height:100dvh;display:flex;flex-direction:column;overflow:hidden/.test(HTML));
ok("responsive: footer pinned to bottom on every screen", /^\s*\.footer\{border-top:1px solid var\(--line\);background:var\(--footer-bg\);margin-top:0/.test(HTML) || /\.footer\{margin-top:0;flex:0 0 auto\}/.test(HTML));
ok("scrollbars are hidden without disabling scrolling", /html,body,\*\{scrollbar-width:none;-ms-overflow-style:none\}/.test(HTML) && /::-webkit-scrollbar\{display:none;width:0;height:0\}/.test(HTML));
ok("roadmap wrapper is fluid and capped at 1440px", /body\.screen-roadmap \.wrap\{width:100%;max-width:1440px/.test(HTML));
ok("roadmap views are editorial reading surfaces on every breakpoint (never a clipped fixed-height shell)", /body\.screen-roadmap\{height:auto;min-height:100dvh;overflow-x:hidden;overflow-y:auto\}/.test(HTML) && !/body\.screen-roadmap #app\{display:grid;height:100%/.test(HTML));
ok("tablet roadmap scrolls naturally and uses a 2×2 module grid", /@media\(min-width:768px\) and \(max-width:1023px\)\{[\s\S]*?body\.screen-roadmap \.rm-mods\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(HTML));
ok("mobile roadmap restores normal document scrolling", /@media\(max-width:767px\)\{[\s\S]*?body\.screen-roadmap\{height:auto;min-height:100dvh;overflow-x:hidden;overflow-y:auto\}/.test(HTML));
ok("responsive: hero is fixed full-bleed background", /\.hero\{[^}]*position:fixed;inset:0/.test(HTML));
// Landing: logo/countdown column centered vertically and horizontally.
ok("landing: logo and UI are siblings in one left-aligned flow column", /\.hero-panel\{[\s\S]{0,220}?align-items:flex-start;gap:18px/.test(HTML) && doc.querySelector(".hero-text .hero-logo") && doc.querySelector(".hero-text .hero-description"));
ok("landing: hero column is centred and fills the viewport", /body\.screen-home #app\{[^}]*justify-content:center[^}]*height:100dvh/.test(HTML));

// ======================= ROUND-12 — TABLET SAFE-ZONE LAYOUT =======================
// Rule 1: safe-zone custom properties (--footer-height, --safe-buffer 24-32px,
// env(safe-area-inset-bottom) for iPadOS gesture bars).
ok("r12: defines --footer-height and --safe-buffer CSS custom properties", /--safe-buffer:clamp\(24px,3vw,32px\)/.test(HTML) && /--footer-height:72px/.test(HTML));
ok("r12: safe-buffer is 24-32px explicitly on tablet (768-1024px)", /@media\(min-width:768px\) and \(max-width:1024px\)\{[^}]*--safe-buffer:clamp\(24px,3vw,32px\)/.test(HTML));
ok("r12: safe-zone geometry still honours the bottom inset", /body\.screen-home \.hero-text\{padding:0 18px calc\(20px \+ env\(safe-area-inset-bottom\)\)\}/.test(HTML) && /setProperty\("--footer-height"/.test(HTML));
ok("r14: the footer is static and clear of the content column", /\.footer\{[\s\S]{0,200}?position:static;width:100%;clear:both/.test(HTML) && /\.footer\{[\s\S]{0,260}?margin-top:48px;padding:24px 16px 32px/.test(HTML) && !/\.footer\{position:fixed/.test(HTML));
// Rule 2: viewport-locked app shell (100dvh flex column / grid).
ok("r12: body is a 100dvh flex-column shell (viewport-locked)", /body\{[^}]*height:100dvh;display:flex;flex-direction:column/.test(HTML));
ok("r12/r14: .wrap is the scroll region and keeps 32px clearance above the in-flow footer", /\.wrap\{[^}]*flex:1 0 auto;min-height:0;overflow-y:auto/.test(HTML) && /\.wrap\{[^}]*padding:18px 16px 32px/.test(HTML));
ok("r12: home content uses a full-bleed fixed layer", /body\.screen-home #app\{[^}]*position:fixed;inset:0[^}]*height:100dvh/.test(HTML));
// Rule 3: proportional logo scaling on tablet.
ok("r12: phone framing scales the wordmark and scales the creature down", /@media\(max-width:768px\)\{[^}]*\.layer-logo\{[^}]*transform:scale\(1\.55\)/.test(HTML) && /\.layer-front\{[^}]*transform:scale\(\.82\)/.test(HTML));
// Rule 4: global box-sizing + contained scroll.
ok("r12: box-sizing border-box applied globally", /\*\{box-sizing:border-box\}/.test(HTML));
ok("r12: measureSafeZone publishes --footer-height from bottom chrome", /function measureSafeZone\(\)\{[^}]*setProperty\("--footer-height"/.test(HTML));
ok("r12: measureSafeZone only counts .foot when it is fixed", /getComputedStyle\(enrollBar\)\.position==="fixed"/.test(HTML));
ok("roadmap navigation resets document scrolling and app-shell scrolling", /function scrollTop\(\)\{[\s\S]*?window\.scrollTo\(0,0\)[\s\S]*?getElementById\("app"\)/.test(HTML));
ok("r12: measureSafeZone re-runs on resize and fullscreen change", /addEventListener\("resize",measureSafeZone\)/.test(HTML) && /onFsChange\(\)\{[^}]*measureSafeZone\(\)/.test(HTML));
ok("responsive: mobile landing hero goes full width, background only on home", /\.hero-text\{width:100%;padding:18px 18px/.test(HTML) && /body:not\(\.screen-home\) \.hero\{display:none\}/.test(HTML));

// Round-13: cross icon replaced by an explicit "Navigate Masterclass Roadmap"
// button beside "Enroll now" — to stop users confusing navigation with enrollment.
ok("r13: explore popup removed entirely (cross icon + popup element gone)", !/className="explore-pop"/.test(HTML) && !/className="explore-fab"/.test(HTML));
ok("r13: hero has a 'Navigate Masterclass Roadmap' button beside 'Enroll now'", /Navigate Masterclass Roadmap/.test(HTML) && /navCta\.className="cta-box[\s\S]{0,200}?Navigate Masterclass Roadmap/.test(HTML));
ok("r13: 'Navigate Masterclass Roadmap' button is styled identically to 'Enroll now' (both .cta-box)", /cta\.className="cta-box[^"]*"/.test(HTML) && /navCta\.className="cta-box[^"]*"/.test(HTML) && !/cta-nav/.test(HTML));
ok("r13: 'Navigate Masterclass Roadmap' button routes to the roadmap", /navCta\.onclick=\(\)=>\{[^}]*screen="roadmap"/.test(HTML));
ok("r13: no duplicate school-name eyebrow in the overlay", !doc.querySelector(".hero-text .kicker"));
ok("r13/r21: early-bird announcement is a centred no-wrap strip that stacks to two rows", /#earlyBirdPromo\{[\s\S]{0,500}?hyphens:none/.test(HTML) && /#earlyBirdPromo\{[\s\S]{0,500}?white-space:nowrap/.test(HTML) && /flex-wrap:wrap;justify-content:center/.test(HTML) && /\.eb-line-ends\{flex:0 0 100%;margin-top:4px\}/.test(HTML));
ok("r13: tablet hero uses the shared fluid column", /width:min\(92vw,var\(--hero-logo-w,38vw\)\)/.test(HTML));
ok("r13: content-gap defined 16-24px (mobile/tablet clamp)", /--content-gap:clamp\(18px,1rem \+ 1vw,24px\)/.test(HTML));
ok("r13: desktop content-gap 24-40px", /@media\(min-width:1024px\)\{[^}]*--content-gap:clamp\(28px,1\.4rem \+ 1\.4vw,40px\)/.test(HTML));
ok("r13: .section spacing uses the fixed content-gap", /\.section\{margin-top:var\(--content-gap\)\}/.test(HTML));
ok("r13: home #app is a flow column with an 18px rhythm", /body\.screen-home #app\{[^}]*display:flex;flex-direction:column/.test(HTML) && /\.hero-text\{[\s\S]{0,200}?gap:18px/.test(HTML));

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
ok("r8: chrome — the utility stack floats bottom-right and no floating home icon exists", /\.util-stack\{[^}]*position:fixed;bottom:20px;right:20px;z-index:50/.test(HTML) && !/\.home-icon\{/.test(HTML) && !/home-btn/.test(HTML));
ok("r8: chrome — Fullscreen is the only utility control, bottom-right", /\.util-stack\{[^}]*bottom:20px;right:20px/.test(HTML) && /stack\.appendChild\(fsBtn\)/.test(HTML) && !/stack\.appendChild\(installBtn\)/.test(HTML) && !/stack\.appendChild\(themeBtn\)/.test(HTML));

// ===== Round 9 — countdown compact, dark readability, explore FAB, tablet scale =====
ok("r9: countdown fits one line (no flex-wrap)", !/\.cd-big\{[^}]*flex-wrap:wrap/.test(HTML));
ok("r9: countdown numbers reduced to compact single-line size", /\.cd-big \.u b\{[^}]*font:800 clamp\(16px,2\.6vw,28px\)/.test(HTML));
ok("r9: countdown min-width compacted", /\.cd-big \.u\{[^}]*min-width:clamp\(32px,6vw,46px\)/.test(HTML));
ok("r9: ultra-wide countdown no longer oversized", !/@media\(min-width:1600px\)\{[\s\S]*?\.cd-big \.u b\{[^}]*clamp\(52px/.test(HTML));
ok("r9: light theme is the default on <html>", /<html lang="en" data-theme="light">/.test(HTML));
ok("r9: dark theme muted text brightened for AA (ink5 #8FA6B5)", /--ink5:#8FA6B5/.test(HTML));
ok("r9: dark theme secondary text brightened (ink6 #B4C6D2)", /--ink6:#B4C6D2/.test(HTML));
ok("r9: explore FAB icon removed (no .explore-fab CSS)", !/\.explore-fab\{/.test(HTML));
ok("r9: explore popup CSS removed (no .explore-pop)", !/\.explore-pop\{/.test(HTML));
ok("r9: tablet (880–1199) text scaled down ~20%", /@media\(min-width:880px\) and \(max-width:1199px\)\{ html\{font-size:80%\}/.test(HTML));
ok("r19: enrollment step-0 back button closes the modal onto the pipeline", /else back\.onclick=\(\)=>\{ closeEnrollModal\(\); \}/.test(HTML));
ok("r19: the legacy Term Class Detail window is gone (no renderer, CSS, or route)", (() => {
  const dead = ["renderTermDetail","renderTermLeft","renderTermCurriculum","renderTermTimeline","renderTermFilmstrip","renderTermSidebar","currThumb","TD_STRIPS","termStripFor","poolSectionTwo","rmOpenTermDetail","beforeEnterTermDetail","openTermId"];
  return dead.every((n) => !new RegExp("\\b" + n + "\\b").test(HTML));
})());

// ===== Round 11 — CTA button styling, roadmap stage spotlight =====
ok("r11: .cta-box has a real base CTA-button look (accent fill, white bold text)", /\.cta-box\{[^}]*cursor:pointer[^}]*background:var\(--accent\)[^}]*color:#fff[^}]*border-radius:12px[^}]*font-weight:800/.test(HTML));
// Round 17: the artwork box is decoupled from the curriculum, so a stage header
// is now a pure accordion button — no artwork hook of any kind.
ok("r11/r17/r18: roadmap Stage cards open the stage modal and carry no artwork hook",
  /class="rm-stage-card" data-stage-card="\$\{stage\.id\}" data-stage-open="\$\{i\}"/.test(HTML) &&
  /aria-haspopup="dialog"/.test(HTML) &&
  !/data-spotlight-stage/.test(HTML) && !/data-stage-toggle/.test(HTML) &&
  /card\.addEventListener\("click",\(\)=>openStageForCard\(card\)\)/.test(HTML));
ok("r11: the spotlight carousel supports swipe, keyboard, and arrow navigation", /rm-spotlight-prev[\s\S]*rm-spotlight-next/.test(HTML) && /event\.key==="ArrowRight"\?1:-1/.test(HTML) && /spotDeltaX<=-40/.test(HTML));
ok("r11: spotlight keeps a single contained image and minimum usable height", /\.rm-spotlight\{[^}]*min-height:160px/.test(HTML) && /\.rm-spotlight-image\{[^}]*object-fit:contain/.test(HTML));
// Round 13 removed the footer CTA; round 17 also removed the header link, so
// the roadmap's own term card is the single doorway into term detail.
ok("r13/r17: no 'Full syllabus' CTA in the footer OR the Progressive Stages header",
  !/id="rm-syllabus"/.test(HTML) && !/\.rm-syllabus\{/.test(HTML) &&
  !/rm-syllabus-link/.test(HTML) && !/<a[^>]*>\s*Full syllabus/.test(HTML) &&
  !/data-nav="term-detail"/.test(HTML) &&
  !/beforeEnterTermDetail/.test(HTML));
ok("tuition summary uses compact vertical spacing without auto-pushing checkout", /\.rm-est\{[^}]*display:flex;flex-direction:column;gap:12px/.test(HTML) && !/rm-est-checkout\{margin-top:auto/.test(HTML));
ok("promo pills expose detail strips and deep-midnight hover/focus tooltips", /\.rm-promo-detail\{[^}]*background:#EFECE6;color:#5C554C/.test(HTML) && /\.rm-pill-tooltip\{[^}]*background:var\(--cord-midnight-sink\);color:var\(--cord-mist\)/.test(HTML) && /\.rm-pill:hover \.rm-pill-tooltip,\.rm-pill:focus-visible \.rm-pill-tooltip\{opacity:1;visibility:visible\}/.test(HTML));
ok("test drive is grouped and savings are emphasized beside the total", /\.rm-testdrive\{[^}]*justify-content:space-between[^}]*background:rgba\(239,236,230,\.7\)/.test(HTML) && /\.rm-price-total\{[^}]*justify-content:space-between/.test(HTML) && /\.rm-savings-pill\{[^}]*background:rgba\(92,225,230,\.16\);color:var\(--cord-cyan\)/.test(HTML));
ok("r19: first back button below the enrollment form steps back, then closes", /if\(enroll\.step>0\) back\.onclick=.*else back\.onclick=\(\)=>\{ closeEnrollModal\(\)/s.test(HTML));
ok("r7: flexible media — images/svg scale to container", /img,svg,video,canvas\{max-width:100%;height:auto/.test(HTML));
// Round 19 retired the only square-thumb container (the term-detail strip), so
// the flexible-media guarantee is checked on the frames that remain.
ok("r7: flexible media — uncropped images scale to their container",
  /\.home-gallery-item img ?\{[^}]*width: 100%; height: auto/.test(HTML) &&
  /\.gallery-lb-card img\{[^}]*object-fit:contain/.test(HTML.replace(/\s+/g," ")));
ok("r7: orientation — landscape short-viewport adjustments", /@media\(orientation:landscape\) and \(max-height:560px\)/.test(HTML));
ok("r7: accessibility — prefers-reduced-motion respected", /prefers-reduced-motion:reduce/.test(HTML));
ok("r7: accessibility — focus-visible outline", /:focus-visible\{outline:2px solid var\(--focus\)/.test(HTML));
ok("r7: fluid spacing scale defined (--sp-*)", /--sp-1:clamp\(/.test(HTML) && /--sp-5:clamp\(/.test(HTML));

// ======================= NEW — fullscreen square icon, dark default, spacing =======================
ok("fullscreen: square corner-bracket icon SVG (fsIcon, not the old corner glyphs)", /function fsIcon/.test(HTML) && /viewBox="0 0 24 24"/.test(HTML) && !/textContent="?\\u2921/.test(HTML));
ok("fullscreen: fs-btn uses innerHTML (fsIcon) not textContent glyph", /fsBtn\.innerHTML=fsIcon/.test(HTML));
ok("fullscreen: onFsChange also swaps innerHTML", /onFsChange\(\)\{[^}]*fsIcon/.test(HTML));
ok("theme: light is hardcoded — no switcher, no persisted preference", /<html lang="en" data-theme="light">/.test(HTML) && !/function initTheme/.test(HTML) && !/function setTheme/.test(HTML) && !/localStorage\.(get|set)Item\("csda\.theme"/.test(HTML));
ok("theme: no hardcoded 'light' default fallback in theme()", !/localStorage\.getItem\(THEME_KEY\)\|\|"light"/.test(HTML));
ok("spacing: header→content vertical breathing room (.wrap top padding)", /\.wrap\{[^}]*padding:18px 16px 32px/.test(HTML));

// ======================= HEADER BAR REMOVED — minimal floating chrome =======================
ok("header bar removed (no .tabbar)", !doc.querySelector(".tabbar"));
ok("chrome: the floating home icon is gone (removed from the DOM)", !doc.querySelector("#home-btn") && !doc.querySelector(".home-icon"));
ok("chrome: fullscreen present, theme button gone", !!doc.querySelector("#fs-btn") && !doc.querySelector("#theme-btn"));
ok("chrome: the utility stack holds Fullscreen only, and no Install control exists", /stack\.appendChild\(fsBtn\)/.test(HTML) && !/installBtn/.test(HTML) && !/themeBtn/.test(HTML) && !/beforeinstallprompt/.test(HTML));
ok("chrome: the utility stack is pinned bottom-right", /\.util-stack\{[^}]*position:fixed;bottom:20px;right:20px/.test(HTML));
ok("chrome: home icon hidden on the landing (shows beyond it)", !doc.querySelector("#home-btn")?.classList.contains("show"));
ok("landing: explore fab/popup removed (no plus-icon affordance)", !doc.querySelector(".explore-pop") && !/\.explore-fab:hover ~ \.explore-pop/.test(HTML));

// ======================= ROADMAP HUB (terms list folded in) + syllabus window =======================
// Round 8: "View full syllabus" must be easily seen for navigation/discovery.
ok("r13: the artwork footer fills 100% width and the remaining card height",
  /\.rm-mod-foot\.rm-art-footer\{[\s\S]{0,140}?width:100%;flex:1;display:flex;flex-direction:column/.test(HTML) &&
  /\.rm-art-footer \.rm-spotlight\{[\s\S]{0,220}?min-height:240px/.test(HTML));
ok("r13: artwork is uncropped (object-contain) on a #050507 studio canvas with concentric radii",
  /\.rm-art-footer \.rm-spotlight-image\{[\s\S]{0,160}?object-fit:contain;object-position:center/.test(HTML) &&
  /\.rm-art-frame\{[\s\S]{0,160}?border-radius:16px/.test(HTML) &&
  /\.rm-art-footer \.rm-spotlight\{[\s\S]{0,240}?border-radius:12px[\s\S]{0,80}?background-color:#050507/.test(HTML) &&
  !/\.rm-art-footer[^{]*\{[^}]*object-fit:cover/.test(HTML));
ok("r13: the whole artwork frame is clickable and opens the artwork gallery",
  /role="button" tabindex="0" aria-haspopup="dialog" aria-label="Artwork preview — \$\{esc\(spotlightSlide\.alt\)\}/.test(HTML) &&
  /spotlight\.addEventListener\("click",\(event\)=>\{[\s\S]{0,300}?openArtworkBrowser\(\)/.test(HTML) &&
  /if\(Math\.abs\(spotDeltaX\)>=8\) return;\s+\/\/ that was a swipe/.test(HTML));
const navBtn = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
navBtn?.click(); await sleep(120);   // hero Navigate button → roadmap (hub)
ok("r13: clicking the hero 'Navigate Masterclass Roadmap' button opens the masterclass roadmap", !!doc.querySelector("#app .rm-head, #app .rm-track, #app .rm-topbar"));
ok("roadmap uses a shared compact header zone", !!doc.querySelector("#app .rm-header > .rm-topbar") && !!doc.querySelector("#app .rm-header > .rm-head") && doc.body.classList.contains("screen-roadmap"));
ok("roadmap estimator separates selections from checkout for tablet layout", !!doc.querySelector("#app .rm-est-options .rm-pills") && !!doc.querySelector("#app .rm-est-checkout #rm-reserve"));
// ===== Round 17 — Stage accordion bug fix + decoupled looping artwork box =====
{
  // Round 18: the four Stages are compact, click-through cards. No drawer on
  // the page — the whole module list lives in the 80% preview modal.
  const stageCards = () => [...doc.querySelectorAll("#app .rm-stage-card")];
  ok("r18: four compact Stage cards, all plain buttons",
    stageCards().length === 4 && stageCards().every(c => c.tagName === "BUTTON"));
  ok("r18: nothing expands inline on the Progressive Stages panel",
    !doc.querySelector("#app .rm-module-list") && !doc.querySelector("#app .rm-module-row") &&
    stageCards().every(c => c.querySelector(".rm-stage-chevron").textContent === "▸"));
  ok("r18: the cards carry the pinned hover/focus transition and accent state",
    /\.rm-stage-card\{[\s\S]{0,260}?transition:border-color 180ms ease,background-color 180ms ease/.test(HTML) &&
    /\.rm-stage-card:hover,\.rm-stage-card:focus-visible\{[\s\S]{0,90}?border-color:#E01A59;background-color:#F7FAFC/.test(HTML) &&
    /\.rm-stage-card:hover \.rm-stage-chevron[^{]*\{[\s\S]{0,70}?color:#E01A59;transform:translateX\(2px\)/.test(HTML));
  ok("r18: 'Full syllabus →' is gone from the Progressive Stages header",
    !doc.querySelector("#rm-syllabus-link") && !/<a[^>]*>\s*Full syllabus/.test(HTML));

  // Stage 1 opens the modal with its first module already expanded.
  stageCards()[0].click(); await sleep(60);
  let ov = doc.querySelector(".mp-overlay");
  ok("r18: clicking Stage 1 opens the mirror-frosted modal", !!ov);
  ok("r18: the modal is the exact 80%-viewport shell",
    /\.mp-card\{[\s\S]{0,120}?width:min\(82vw,1040px\);height:80vh/.test(HTML) &&
    /\.mp-overlay\{[\s\S]{0,220}?background:rgba\(15,28,38,\.28\)/.test(HTML) &&
    /\.mp-overlay\{[\s\S]{0,320}?backdrop-filter:blur\(18px\) saturate\(140%\)/.test(HTML));
  ok("r18: the kicker is TERM • STAGE • sessions • modality in accent",
    /^TERM 1 • STAGE 01 • 7 SESSIONS • ONLINE 5:00 – 7:00 PM$/.test(doc.querySelector(".mp-kicker").textContent) &&
    /\.mp-kicker\{[^}]*color:#E01A59[^}]*font-weight:700[^}]*font-size:12px/.test(HTML));
  ok("r18: every module of the Stage is listed with its code and session span",
    doc.querySelectorAll(".mp-mod").length === 3 &&
    /M1\.1/.test(ov.textContent) && /Sessions 1–2/.test(ov.textContent) && /M1\.3/.test(ov.textContent));
  ok("r18: M1.1 is expanded on open with OVERVIEW / TOOLS / OUTPUT visible",
    !!doc.querySelector('.mp-mod.is-open[data-mp-module="M1.1"]') &&
    !doc.querySelector('[data-mp-module="M1.1"] .mp-mod-panel').hidden &&
    /OVERVIEW/.test(ov.textContent) && /SOFTWARE & TOOLS/.test(ov.textContent) && /MODULE OUTPUT/.test(ov.textContent));
  ok("r18: the expanded code pill is accent-filled, collapsed ones are neutral",
    /\.mp-mod\.is-open \.mp-mod-code\{background-color:#E01A59;border-color:#E01A59;color:#FFFFFF\}/.test(HTML) &&
    /\.mp-mod-code\{[\s\S]{0,180}?background-color:#F7FAFC;border:1px solid #DCE6EC;color:#0F1C26/.test(HTML));
  ok("r18: background scrolling is locked while the modal is open", win.document.body.style.overflow === "hidden");

  // module accordion toggling inside the modal
  doc.querySelector('[data-mp-toggle="M1.2"]').click(); await sleep(20);
  ok("r18: clicking another module drops its panel down and closes the first",
    !!doc.querySelector('.mp-mod.is-open[data-mp-module="M1.2"]') &&
    doc.querySelector('[data-mp-module="M1.1"] .mp-mod-panel').hidden);
  doc.querySelector('[data-mp-toggle="M1.2"]').click(); await sleep(20);
  ok("r18: clicking the open module collapses it", doc.querySelectorAll(".mp-mod.is-open").length === 0);

  // linear Stage stepping
  ok("r18: the footer steps linearly across the four Stages",
    doc.querySelector(".mp-prev").disabled === true && doc.querySelector(".mp-next").textContent === "Stage 2 →");
  doc.querySelector(".mp-next").click(); await sleep(60);
  ok("r18: Stage 2 → advances and auto-expands M2.1",
    doc.querySelector(".mp-title").textContent === "Concept Art for Character Design" &&
    !!doc.querySelector('.mp-mod.is-open[data-mp-module="M2.1"]'));
  doc.querySelector(".mp-prev").click(); await sleep(60);
  ok("r18: ← Stage 1 steps back", doc.querySelector(".mp-title").textContent === "Character Design Fundamentals");
  ok("r18: the CTA is the accent Enroll pill",
    doc.querySelector(".mp-cta").textContent === "Enroll in Term 1 →" &&
    /\.mp-cta\{[\s\S]{0,120}?background-color:#E01A59;color:#FFFFFF;font-weight:600/.test(HTML));
  doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await sleep(40);
  ok("r18: Escape closes the modal and restores scrolling",
    !doc.querySelector(".mp-overlay") && win.document.body.style.overflow === "");

  // the artwork box is independent of everything on the curriculum side
  const pool = win.eval("RM_ARTWORK_POOL.length");
  const idx = () => win.eval("activeArtworkIndex");
  win.eval("activeArtworkIndex=2");
  doc.querySelectorAll("#app .rm-stage-card")[2]?.click();
  ok("r17: clicking Stages cannot move the artwork index", idx() === 2);
  win.eval("closeModulePreview()");
  win.eval("rmState.termId='term-2'; render();");
  await sleep(80);
  ok("r17: switching Terms cannot reset the artwork index", idx() === 2);
  win.eval("rmState.termId='term-1'; render();");
  await sleep(80);
  ok("r17: the box still holds the full uploaded pool after a term switch",
    doc.querySelectorAll("#app .rm-spot-slide").length === pool && pool > 10);
  ok("r17: the loop is a single 3500ms interval with the full pause conditions",
    /rmArtworkTimer=setInterval\(/.test(HTML) && /\},3500\);/.test(HTML) &&
    /spotTouching\|\|spotHovered\|\|activeModalModule!==null\|\|HERO_REDUCED_MOTION/.test(HTML));
  ok("r17: the artwork caption pill is gone and View all artworks owns that corner",
    !doc.querySelector("#app .rm-spotlight-caption") &&
    !!doc.querySelector("#app .rm-spotlight-browse"));
  ok("r17: framing stays cropped-free (contain, 16/12 concentric radii, #050507)",
    /object-fit:contain;object-position:center/.test(HTML) &&
    /\.rm-art-frame\{[\s\S]{0,120}?border-radius:16px/.test(HTML) &&
    /\.rm-art-footer \.rm-spotlight\{[\s\S]{0,240}?border-radius:12px[\s\S]{0,80}?background-color:#050507/.test(HTML) &&
    !/\.rm-art-footer[^}]*object-fit:(cover|fill)/.test(HTML));
}

// ===== Round 15 — locked 36-module curriculum (now read through the modal) =====
{
  const docMod = doc.querySelector("#app");
  ok("r15(T1): 4 compact Stage cards hold 13 real modules (3+3+3+4)", (()=>{
    const cards = docMod.querySelectorAll(".rm-stage-card");
    let total = 0;
    for (const card of cards) {
      card.click();
      total += doc.querySelectorAll(".mp-overlay .mp-mod").length;
      if (doc.querySelector(".mp-overlay")) win.eval("closeModulePreview()");
    }
    return cards.length === 4 && total === 13;
  })());
  ok("r15(T1): zero placeholder modules across the Stage modals", (()=>{
    docMod.querySelectorAll(".rm-stage-card")[0].click();
    const html = doc.querySelector(".mp-overlay").innerHTML;
    win.eval("closeModulePreview()");
    return !/Placeholder|Coming soon|dummy/i.test(html);
  })());
  docMod.querySelectorAll(".rm-stage-card")[0].click(); await sleep(60);
  const mp = doc.querySelector(".mp-overlay");
  ok("r15(T1): module rows carry a code, title and a session span",
    /M1\.1/.test(mp.textContent) && /Shape Language & Silhouette Exploration/.test(mp.textContent) && /Sessions 1–2/.test(mp.textContent));
  ok("r15: module preview shows OVERVIEW / SOFTWARE & TOOLS / MODULE OUTPUT",
    /OVERVIEW/.test(mp.textContent) && /SOFTWARE & TOOLS/.test(mp.textContent) && /MODULE OUTPUT/.test(mp.textContent));
  ok("r15: 2D concept modules keep Krita + MediBang Paint in the tool pills",
    Array.from(mp.querySelectorAll(".mp-tool")).some(t => t.textContent === "Krita") &&
    Array.from(mp.querySelectorAll(".mp-tool")).some(t => t.textContent === "MediBang Paint"));
  ok("r15: the Stage stepper starts on Stage 1 with previous disabled",
    mp.querySelector(".mp-prev").disabled === true && mp.querySelector(".mp-next").disabled === false);
  win.eval("closeModulePreview()");
}

ok("tuition summary helper is one quiet line (round-5 declutter)", doc.querySelector("#app .rm-est-helper")?.textContent==="Pick a bundle and a delivery track. The total updates as you go.");
const expectedPromoDetails=[
  "Valid until Dec 27, 2026 • Save 15% on Term 1 tuition when reserving early.",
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
ok("roadmap artwork box loops the full uploaded pool (deduplicated, one slide each)", (()=>{
  const pool=win.eval("artworkPool().length");
  const gallery=win.eval("TERM_GALLERY.length");
  return pool>=gallery && pool>10 &&
    doc.querySelectorAll("#app .rm-spot-slide").length===pool &&
    doc.querySelectorAll("#app .rm-spot-slide.is-active").length===1;
})());
const spotlight=doc.querySelector("#app .rm-spotlight");
const artIndex=()=>win.eval("activeArtworkIndex");
const poolSize=win.eval("RM_ARTWORK_POOL.length");
const idxAt=artIndex(); const artIndexKeep=()=>artIndex();
artIndexKeep();
doc.querySelectorAll("#app .rm-stage-card")[1]?.click();
ok("clicking a Stage opens its modal and never moves the artwork", !!doc.querySelector(".mp-overlay") && artIndex()===idxAt);
win.eval("closeModulePreview()");
ok("there is no top arrow set any more — the box is a crossfade with one button",
  !spotlight?.querySelector(".rm-spotlight-next") && !!spotlight?.querySelector(".rm-spotlight-browse"));
ok("a horizontal flick steps the artwork box", (()=>{
  const fire=(type,x,y)=>{const t={clientX:x,clientY:y,identifier:1,target:spotlight};
    const ev=new win.Event(type,{bubbles:true,cancelable:true});
    ev.touches=type==="touchend"?[]:[t]; ev.changedTouches=[t];
    spotlight?.dispatchEvent(ev);};
  const before=artIndex();
  fire("touchstart",300,200); fire("touchmove",200,205); fire("touchend",200,205);
  return artIndex()===((before+1)%poolSize);
})());
spotlight?.focus();
spotlight?.dispatchEvent(new win.KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true,cancelable:true}));
ok("keyboard arrows navigate the artwork box", artIndex()===2);
const dispatchTouch=(type,x,y)=>{
  const t={clientX:x,clientY:y,identifier:1,target:spotlight};
  const ev=new win.Event(type,{bubbles:true,cancelable:true});
  ev.touches=type==="touchend"?[]:[t];
  ev.changedTouches=[t];
  spotlight?.dispatchEvent(ev);
};
dispatchTouch("touchstart",100,300); dispatchTouch("touchmove",130,300); dispatchTouch("touchend",130,300);
ok("roadmap ignores swipes shorter than 40px", artIndex()===2);
dispatchTouch("touchstart",145,300); dispatchTouch("touchmove",100,300); dispatchTouch("touchend",100,300);
ok("roadmap swipe of 40px or more advances the artwork box", artIndex()===3);
ok("the box auto-advances on a 3500ms timer that honours the pause conditions",
  /rmArtworkTimer=setInterval\(/.test(HTML) && /\},3500\);/.test(HTML) &&
  /const spotPaused=\(\)=>spotTouching\|\|spotHovered\|\|activeModalModule!==null\|\|HERO_REDUCED_MOTION/.test(HTML));
ok("the showcase caption is the artwork's own title, not a stage label",
  !/^STAGE 0\d/.test(doc.querySelector("#app .rm-spotlight-caption")?.textContent||"") &&
  /rmArtworkLabel\(spotlightSlides\[index\]\)/.test(HTML));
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
ok("chrome: the roadmap carries one top-left back pill instead", !!doc.querySelector("#app .rm-topbar .rm-back"));
ok("roadmap: heading present (no standalone 'The 2027 terms')", !/The 2027 terms/.test(doc.querySelector("#app").textContent));
ok("roadmap: upcoming terms say OPENS <date> in their badge (no duplicate nudge line)", /TERM 2 · OPENS/.test(doc.querySelector("#app").textContent));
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
ok("r19: term-detail milestone bar deleted with the view (no .tl-lbl rules)", !/\.tl-lbl/.test(HTML));

// ===== Round 19 — landing "Enroll now" is the only doorway into enrollment =====
{
  goHome(); await sleep(120);
  const enrollCta = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Enroll now/.test(b.textContent || ""));
  enrollCta?.click(); await sleep(200);
  const ov = doc.querySelector(".ep-overlay");
  ok("r19: landing Enroll now lands on the Studio Pipeline", !!doc.querySelector(".rm-track") && doc.body.classList.contains("screen-roadmap"));
  ok("r19: landing Enroll now opens the enrollment form as a modal", !!ov && !!doc.querySelector(".ep-card .ep-shell"));
  ok("r19: the modal is pre-configured for the ACTIVE term (Term 1 in Dec 2026)",
    /TERM 1 •/.test(doc.querySelector(".ep-overlay .mp-kicker")?.textContent || "") &&
    /Character Concept Design/.test(doc.querySelector(".ep-overlay .mp-title")?.textContent || ""));
  ok("r19: the active term is selected on the pipeline behind the modal",
    doc.querySelector("#app .rm-stage.selected")?.textContent.includes("Character Concept Design"));
  ok("r19: the form opens on step 1 of 4 with the live tuition summary",
    !!doc.querySelector(".ep-overlay .steps") && !!doc.querySelector(".ep-overlay .enroll-summary"));
  win.eval("closeEnrollModal()"); await sleep(120);
  ok("r19: closing the form leaves the visitor on the Studio Pipeline, term still selected",
    !doc.querySelector(".ep-overlay") && !!doc.querySelector("#app .rm-track") &&
    !!doc.querySelector("#app .rm-stage.selected") && doc.body.classList.contains("screen-roadmap"));
  ok("r19: every Stage modal still works after closing enrollment",
    (() => { doc.querySelector("#app .rm-stage-card")?.click(); return !!doc.querySelector(".mp-overlay"); })());
  win.eval("closeModulePreview()"); await sleep(60);
  ok("r19: the looping artwork box survives (full pool + one active slide)",
    doc.querySelectorAll("#app .rm-spot-slide").length === win.eval("artworkPool().length") &&
    doc.querySelectorAll("#app .rm-spot-slide.is-active").length === 1);
}

// ===== Round 19 — the schedule resolver behind "Enroll now" =====
{
  const resolver = (iso) => win.eval(`getActiveEnrollmentTerm(new Date("${iso}"))`);
  const t1 = resolver("2026-12-07T00:00:00+08:00");
  const t2 = resolver("2027-05-10T00:00:00+08:00");
  const t2End = resolver("2027-08-29T23:59:59+08:00");
  const t3 = resolver("2027-08-30T00:00:00+08:00");
  ok("r19 resolver: Term 1 is active before 2027-05-10", t1.termNumber === 1 && t1.term.index === 1 && /Character Concept Design/.test(t1.term.name));
  ok("r19 resolver: Term 2 opens 2027-05-10 in Manila time", t2.termNumber === 2 && /Original Content Production/.test(t2.term.name));
  ok("r19 resolver: Term 2 is still active up to 2027-08-29 23:59:59", t2End.termNumber === 2);
  ok("r19 resolver: Term 3 opens 2027-08-30 in Manila time", t3.termNumber === 3 && /Animation Production/.test(t3.term.name));
  ok("r19 resolver: the term window table is declared once, newest first",
    /ACTIVE_TERM_WINDOWS=\[\s*\{termNumber:3, from:"2027-08-30T00:00:00\+08:00"\},\s*\{termNumber:2, from:"2027-05-10T00:00:00\+08:00"\}/.test(HTML));
  ok("r19 resolver: ?previewTerm=1|2|3 overrides the clock for QA",
    /function previewTermOverride\(\)\{[\s\S]{0,220}?previewTerm=\(1\|2\|3\)/.test(HTML) &&
    /if\(preview\)\{ termNumber=preview; \}/.test(HTML));
}

// ======================= ENROLL — reached via roadmap "Reserve Seat" CTA (no bank) =======================
// Back to the roadmap hub, then Reserve Seat on the active term → enroll wizard.
doc.querySelector("#app #rm-reserve")?.click(); await sleep(200);   // Tuition Summary → enroll modal
ok("r19: Reserve Seat on the pipeline opens the enrollment modal", !!doc.querySelector(".ep-overlay .enroll-summary"));
await sleep(60);
const setVal = (id, v) => { const n = doc.getElementById(id); if (!n) return; n.value = v; n.dispatchEvent(new win.Event("input", { bubbles: true })); };
setVal("e-student", "Test Student");
setVal("e-phone", "0917 123 4567");
setVal("e-parent", "Ana Dela Cruz");
setVal("e-email", "ana@example.com");
const conts = () => Array.from(doc.querySelectorAll(".ep-foot button")).find((b) => b.textContent === "Continue");
conts()?.click(); await sleep(80); // step 0 -> 1 (plan)
// Task J — selecting "Individual Modules" opens a module-selection popup;
// closing it updates the tuition breakdown realtime (then back to Early Bird).
const _modsPlan = doc.querySelector("[data-ep='modules']");
if (_modsPlan) {
  _modsPlan.click(); await sleep(160);
  ok("taskJ modules: selecting Individual Modules opens a module-selection popup", !!doc.querySelector(".mod-pop"));
  const _modBtns = doc.querySelectorAll(".mod-pop .mod-list .wf-mod");
  if (_modBtns.length >= 2) {
    _modBtns[0].click(); await sleep(40);
    _modBtns[1].click(); await sleep(40);
    ok("taskJ modules: popup shows a realtime running total", /\d/.test(doc.querySelector(".mod-pop .mod-foot")?.textContent || ""));
  }
  doc.querySelector(".mod-pop .pop-x")?.click(); await sleep(160);
  ok("taskJ modules: closing the popup removes it", !doc.querySelector(".mod-pop"));
  doc.querySelector(".ep-overlay [data-ep='earlyBird']")?.click(); await sleep(180);
}
conts()?.click(); await sleep(160); // step 1 -> 2 (payment)
await sleep(120);
const panelText = () => doc.querySelector(".ep-overlay")?.textContent || "";
ok("enroll payment step reached (payment schedule shown)", /Payment schedule|Prospective payment schedule|No payments online/.test(panelText()));
ok("enroll payment: no bank name in app", !/Security Bank/.test(panelText()));
ok("enroll payment: no account number in app", !/0000007820893/.test(panelText()));
ok("enroll payment: value-added perk shown", /free facility use|Value-added/.test(panelText()));
// Due dates are shown the way a parent reads them, never as raw ISO.
ok("enroll payment: due dates are in long format", (() => {
  const rows = Array.from(doc.querySelectorAll(".ep-overlay .es-pay")).map((n) => n.textContent || "");
  const withDates = rows.filter((r) => /due|·/.test(r));
  if (!withDates.length) return false;
  return withDates.every((r) => !/\b20\d\d-\d\d-\d\d\b/.test(r));
})());

// ---- step 2 -> 3 (review) : policies + reading emphasis before submit ----
conts()?.click(); await sleep(160);
ok("enroll review: reached review step (Submit enrollment button)", /Submit enrollment/.test(panelText()));
ok("enroll review: policies emphasized - read before submit", /Please read before you submit/.test(panelText()));
ok("enroll review: policies content shown (non-stackable, withdrawal, refunds, payment order)", (() => {
  const t = panelText();
  return /Non-stackable/.test(t) && /Withdrawal/.test(t) && /Refunds/.test(t) && /Payment/.test(t);
})());
ok("enroll review: acknowledgment checkbox present", !!doc.querySelector("#e-policy"));
// parent fields were filled on step 0; submit should stay disabled until the checkbox is checked
await sleep(40);
const subBtn = () => Array.from(doc.querySelectorAll(".ep-foot button")).find((b) => /Submit enrollment/.test(b.textContent));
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
ok("r19: enrollment 'Done' closes the modal onto the Studio Pipeline", /done-btn"\)\.onclick=\(\)=>\{ enroll=null; closeEnrollModal\(\); render\(\); scrollTop\(\); \}/.test(HTML));
ok("r8: enrollment inbox is the registrar's gmail", /enrollmentInbox:"horizonenrollments\.csda@gmail\.com"/.test(HTML));

// ===== Check email shows the confirmation the recipient received ==========
// It opens the email CSDA sent the parent — From CSDA, To the parent's
// address — not a mailto that asks the parent to write to themselves.
// r22: "Check email" now opens the recipient's own inbox (pre-targeted to
// their address) AND still shows the in-app copy of the message. It is never a
// bare mailto:, and never a generic mail.google.com URL.
ok("r22: 'Check email' opens the recipient's own provider inbox, not a mailto",
  /check-email-btn"\)\.onclick=\(\)=>\{\s*openRecipientEmail\(recip\);/.test(HTML) &&
  /function openRecipientEmail\(recipientEmail\)/.test(HTML) &&
  !/check-email-btn"\)\.onclick[\s\S]{0,200}?mailto:/.test(HTML) &&
  !/https:\/\/mail\.google\.com\/mail\/\?authuser=/.test(HTML.replace(/mail\.google\.com\/mail\/u\/\?authuser=/g, "")));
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
// Leave the enroll wizard first (Done returns to the landing), then re-enter
// the roadmap via the hero CTA.
{
  // Reset through the same globals the wizard uses, then re-enter via the hero.
  const w2 = win;
  w2.enroll = undefined;
  try { w2.eval('enroll=null; screen="home"; openTermId=null; render();'); } catch (e) {}
  await sleep(160);
}
if(!doc.querySelector(".hero-text")){ goHome(); await sleep(160); }
if(!doc.querySelector(".hero-text")){ win.eval('screen="home"; render();'); await sleep(160); }
const navBtn2 = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
navBtn2?.click(); await sleep(120);   // hero Navigate button → roadmap (hub)
ok("roadmap: pipeline removed (no pipe-graph)", !doc.querySelector(".pipe-graph"));
ok("roadmap: pipeline nodes removed (no pg-node)", doc.querySelectorAll(".pg-node").length === 0);
ok("roadmap: no old pipe-step markup", doc.querySelectorAll(".pipe-step").length === 0);
ok("roadmap: pool announcement NOT below the roadmap window", !doc.querySelector("#app .pool-footer"));
ok("roadmap: no automatic-updates pool footer text", !/automatic updates/i.test(doc.querySelector("#app").textContent));

// ======================= NON-ACTIVE TERM (Term 2) — Tuition Summary CTA becomes "Join the pool" =======================
if(!doc.querySelector(".rm-stage")){ goHome(); await sleep(120);
  const _n = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
  _n?.click(); await sleep(140);
}
doc.querySelectorAll(".rm-stage")[1]?.click(); // Term 2 (not yet open for enrollment)
await sleep(140);
ok("term2: changing terms does not swap the artwork pool (it is decoupled)", (()=>{
  const slides=doc.querySelectorAll("#app .rm-spot-slide .rm-spotlight-image");
  return slides.length===win.eval("RM_ARTWORK_POOL.length") && win.eval("activeArtworkIndex")>=0;
})());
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
goHome();
await sleep(120);
ok("back pill: returns to the landing from a term screen", !!doc.querySelector(".hero-text") && doc.querySelectorAll(".term-poster").length === 0);

// ======================= SUBTLE HOVER ON EVERY INTERACTIVE ELEMENT =======================
ok("hover: global subtle hover transition defined for interactive elements", /\.(cta-box|btn|tab|chip|mtag|opt|term-poster|back-btn)\b[^}]*transition:transform .15s/.test(HTML) && /\.(cta-box|btn|tab|chip|mtag|opt|term-poster|back-btn):hover\{[^}]*translateY\(-2px\)/.test(HTML));

// ======================= LANDING — logo-width alignment =======================
ok("landing: CTA row and countdown span the shared column measure", (() => {
  const cta = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("");
  return /\.hero-text\{[^}]*width:min\(92vw,var\(--hero-logo-w,38vw\)\)/.test(cta) && /.hero-panel .cta-row{[^}]*width:100%;max-width:100%/.test(cta) && /.hero-panel .cd-big{[^}]*width:100%;max-width:100%/.test(cta);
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
  // Round 19: "Enroll now" is the whole doorway — it resolves the active term,
  // lands on the Studio Pipeline and opens that term's form in one press.
  win.eval("closeEnrollModal(); enroll=null; screen=\"home\"; render();"); await sleep(160);
  Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /^Enroll now/i.test((b.textContent || "").trim()))?.click();
  await sleep(250);

  setVal("e-student", "Preview Student");
  setVal("e-phone", "0917 123 4567");
  setVal("e-parent", "Preview Parent");
  setVal("e-email", "preview@example.com");

  const cont = () => Array.from(doc.querySelectorAll(".ep-foot button")).find((b) => b.textContent === "Continue");
  cont()?.click(); await sleep(300);   // step 0 -> 1 (plan)
  cont()?.click(); await sleep(300);   // step 1 -> 2 (payment)
  await sleep(100);
  // Pick the 3-installment plan so the preview shows the 50/30/20 split.
  const schedSel = doc.getElementById("e-sched2") || doc.getElementById("e-sched");
  ok("confirmation: the payment schedule can be set to the 3-installment plan",
    !!schedSel && Array.from(schedSel.options).some((o) => /Pay in 3/.test(o.textContent || "")));
  if (schedSel) {
    schedSel.value = "installments";
    schedSel.dispatchEvent(new win.Event("change", { bubbles: true }));
    await sleep(200);
  }
  const rows = Array.from(doc.querySelectorAll(".ep-overlay .es-pay")).map((n) => (n.textContent || "").replace(/\s+/g, " ").trim());
  ok("confirmation: the enrollment screen shows the 50/30/20 split with long dates",
    rows.some((r) => /50% down/.test(r)) &&
      rows.some((r) => /30% mid-term/.test(r) && /February 22, 2027/.test(r)) &&
      rows.some((r) => /20% final/.test(r) && /March 29, 2027/.test(r)));

  cont()?.click(); await sleep(300);   // step 2 -> 3 (review)
  const ack = doc.querySelector("#e-policy");
  if (ack) { ack.checked = true; ack.dispatchEvent(new win.Event("change", { bubbles: true })); }
  await sleep(100);
  Array.from(doc.querySelectorAll(".ep-foot button")).find((b) => /Submit enrollment/.test(b.textContent || ""))?.click();
  await sleep(500);

  const conf = doc.querySelector(".ep-overlay .conf, .ep-card .conf");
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
  ok("r19: 'Done' closes the modal and leaves the Studio Pipeline (active term selected)",
    !doc.querySelector(".ep-overlay") && !!doc.querySelector("#app .rm-track") &&
    !!doc.querySelector("#app .rm-stage.selected"));

  // --- When the email was never sent, it must not read as delivered ---
  {
    const realFetch = win.fetch;
    win.fetch = async () => ({ ok: true, json: async () => ({ ok: true, reference: "CSDA-2027-NOMAIL", emails: { familySent: false, registrarSent: false } }) });
    win.eval("closeEnrollModal(); enroll=null; screen=\"home\"; render();"); await sleep(160);
    Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /^Enroll now/i.test((b.textContent || "").trim()))?.click();
    await sleep(250);
    setVal("e-student", "No Mail Student");
    setVal("e-phone", "0917 123 4567");
    setVal("e-parent", "No Mail Parent");
    setVal("e-email", "nomail@example.com");
    const cont2 = () => Array.from(doc.querySelectorAll(".ep-foot button")).find((b) => b.textContent === "Continue");
    cont2()?.click(); await sleep(100);
    cont2()?.click(); await sleep(140);
    cont2()?.click(); await sleep(140);
    const ack2 = doc.querySelector("#e-policy");
    if (ack2) { ack2.checked = true; ack2.dispatchEvent(new win.Event("change", { bubbles: true })); }
    await sleep(60);
    Array.from(doc.querySelectorAll(".ep-foot button")).find((b) => /Submit enrollment/.test(b.textContent || ""))?.click();
    await sleep(300);

    const btn = doc.getElementById("check-email-btn");
    ok("confirmation: an unsent email is not presented as delivered",
      !!btn && btn.textContent.trim() === "Preview email" &&
        /could not be sent/i.test(doc.querySelector(".ep-card .conf")?.textContent || ""));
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

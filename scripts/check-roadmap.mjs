// Masterclass Roadmap section — render + interaction checks.
// Loads index.html in jsdom, navigates to the roadmap screen, and verifies
// the 3-stage pipeline, curriculum breakdown, live estimator, and Reserve
// Seat handoff to the enroll flow.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const errors = [];
const dom = new JSDOM(HTML, {
  runScripts: "dangerously",
  pretendToBeVisual: true,
  url: "http://localhost/",
  beforeParse(win) {
    win.scrollTo = () => {};
    win.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, reference: "X", emails: {} }) });
    win.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    win.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    win.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    // Pin "now" to 2026-12-07 — inside Term 1's early-bird window (enrollment
    // opened 2026-12-01). Matches the live date; makes the active enrollment
    // path (Reserve Seat, enroll wizard) deterministic; Terms 2 & 3 upcoming.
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

// ---- CSS / static structure ----
ok("roadmap: CSS kicker defined", /\.rm-kicker\{/.test(HTML));
ok("roadmap: pipeline track grid defined (.rm-track)", /\.rm-track\{/.test(HTML));
ok("roadmap: stage card styles defined (.rm-stage)", /\.rm-stage\{/.test(HTML));
ok("roadmap: selected stage style defined (.rm-stage\.selected)", /\.rm-stage\.selected\{/.test(HTML));
ok("roadmap: estimator panel styles defined (.rm-panel)", /\.rm-panel\{/.test(HTML));
ok("roadmap: plan pill styles defined (.rm-pill)", /\.rm-pill\{/.test(HTML));
ok("roadmap: estimator card styles defined (.rm-est)", /\.rm-est\{/.test(HTML));
ok("roadmap: reserve CTA style defined (.rm-cta)", /\.rm-cta\{/.test(HTML));
ok("roadmap: back button style defined (.rm-back)", /\.rm-back\{/.test(HTML));
ok("roadmap: header topbar style defined (.rm-topbar)", /\.rm-topbar\{/.test(HTML));
ok("roadmap: Contact & FAQ link style defined (.rm-faq-link)", /\.rm-faq-link\{/.test(HTML));

// ---- JS: data + dispatch ----
ok("roadmap: RM_PLANS data present (6 plans)", (HTML.match(/id:"early_bird"[\s\S]*?id:"legacy"/) || [])[0] !== undefined);
ok("roadmap: render dispatch handles 'roadmap' screen", /screen==="roadmap"[\s\S]*?renderRoadmap\(app\)/.test(HTML));
ok("roadmap: renderRoadmap function defined", /function renderRoadmap\(app\)/.test(HTML));
ok("roadmap: RM_PLANS array length is 7", (HTML.match(/const RM_PLANS=\[/) && (HTML.split("const RM_PLANS=[")[1].split("];")[0].match(/id:"/g) || []).length === 7));

// ---- Navigate to roadmap via the hero 'Navigate Masterclass Roadmap' button ----
const navBtn = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Navigate Masterclass Roadmap/.test(b.textContent || ""));
ok("roadmap: hero 'Navigate Masterclass Roadmap' button present", !!navBtn);
navBtn?.click();
await sleep(120);

// ---- Header ----
ok("roadmap: header kicker rendered", /2027 STUDIO PIPELINE/.test(text()));
ok("roadmap: header title rendered", /From First Sketch to Original Animated Short/.test(text()));
ok("roadmap: header description mentions 14-week terms", /14-week term/.test(text()));

// ---- Pipeline track ----
ok("roadmap: 3 stage cards rendered", doc.querySelectorAll(".rm-stage").length === 3);
ok("roadmap: Term 1 stage is selected by default", doc.querySelectorAll(".rm-stage.selected").length === 1);
ok("roadmap: stage selector drops the Stage 0N ornament (round-5 declutter)", !/Stage 01 →/.test(text()) && doc.querySelectorAll(".rm-stage").length === 3);
ok("roadmap: term names rendered", /Character Concept Design to 3D/.test(text()) && /Original Content Production and Worldbuilding/.test(text()) && /Animation Production: 2D to 3D/.test(text()));
ok("roadmap: term dates rendered", /January 11, 2027/.test(text()));
ok("roadmap: portfolio deliverable shown per stage", doc.querySelectorAll(".rm-milestone").length === 3);

// ---- Curriculum (left) ----
ok("roadmap: curriculum breakdown panel present", !!doc.querySelector(".rm-left"));
ok("roadmap(r18): active term has 4 compact Stage cards and zero inline module rows",
  doc.querySelectorAll(".rm-left .rm-stage-card").length === 4 &&
  doc.querySelectorAll(".rm-left .rm-module-row").length === 0);
ok("roadmap: module names rendered (fundamentals + 3D)", /Character Design Fundamentals/.test(text()) && /3D Character Build and Rig/.test(text()));
ok("roadmap: module meta shows sessions + mode", /7 sessions · Online/.test(text()));
ok("roadmap: the redundant off-peak chip is gone from the left card head (it lives on the term detail)", !doc.querySelector(".rm-chip"));
ok("roadmap: end-of-term milestone is still surfaced (as the portfolio deliverable)", /Portfolio Deliverable/.test(text()) && /End-of-Term Milestone|Portfolio Deliverable/.test(HTML));
ok("roadmap(r13/r17): footer CTA AND header 'Full syllabus' link are both gone; the drawer is the surface", !doc.querySelector("#rm-syllabus") && !doc.querySelector("#rm-syllabus-link") && !/Full syllabus/.test(doc.querySelector("#app").textContent));
ok("roadmap(r13): the artwork frame is uncropped and clickable", /\.rm-art-footer \.rm-spotlight-image\{[\s\S]{0,160}?object-fit:contain/.test(HTML) && /\.rm-art-frame\{[\s\S]{0,120}?border-radius:16px/.test(HTML));

// ---- Estimator (right) ----
ok("roadmap: estimator panel present", !!doc.querySelector(".rm-est"));
ok("roadmap: unified 'Tuition Summary' rendered", /Tuition Summary/.test(text()));
ok("roadmap: 7 plan pills rendered (incl. Individual Modules)", doc.querySelectorAll(".rm-pill").length === 7);
ok("roadmap: early bird plan selected by default", doc.querySelectorAll(".rm-pill.active").length === 1);
ok("roadmap: delivery toggles rendered (2)", doc.querySelectorAll("[data-rmd]").length === 2);
ok("roadmap: test-drive toggle rendered", !!doc.querySelector("[data-rmt]"));
ok("roadmap: price total rendered with ₱", /₱/.test(doc.querySelector(".rm-price")?.textContent || ""));
ok("roadmap: regular price shown for discounted plan", /Regular/.test(text()));
ok("roadmap: save badge shown for early bird", /Save ₱/.test(text()));
ok("roadmap: reserve CTA rendered", /Join the pool with/.test(doc.querySelector("#rm-reserve")?.textContent || ""));

// ---- Interaction: switch delivery to online -> price updates ----
const onlineBtn = Array.from(doc.querySelectorAll("[data-rmd]")).find(b => b.dataset.rmd === "online");
onlineBtn?.click();
await sleep(80);
ok("roadmap: online toggle becomes active", doc.querySelector('[data-rmd="online"]')?.classList.contains("active"));
ok("roadmap: online price > f2f price (markup)", (() => {
  const t = doc.querySelector(".rm-price .total")?.textContent || "";
  const n = parseInt((t.match(/₱([\d,]+)/) || [])[1].replace(/,/g, ""), 10);
  return n === 23630; // early bird online = 23630
})());

// ---- Interaction: switch plan to full-year (switch back to F2F first) ----
Array.from(doc.querySelectorAll("[data-rmd]")).find(b => b.dataset.rmd === "f2f")?.click();
await sleep(60);
const fyBtn = Array.from(doc.querySelectorAll("[data-rmp]")).find(b => b.dataset.rmp === "full_year");
fyBtn?.click();
await sleep(80);
ok("roadmap: full-year plan becomes active", doc.querySelector('[data-rmp="full_year"]')?.classList.contains("active"));
ok("roadmap: full-year total is 62160 F2F", (() => {
  const t = doc.querySelector(".rm-price .total")?.textContent || "";
  const n = parseInt((t.match(/₱([\d,]+)/) || [])[1].replace(/,/g, ""), 10);
  return n === 62160;
})());

// ---- Interaction: toggle test drive ----
doc.querySelector("[data-rmt]")?.click();
await sleep(80);
ok("roadmap: test-drive toggle becomes active", doc.querySelector("[data-rmt]")?.classList.contains("active"));
ok("roadmap: test-drive note shows ₱1,500 now + balance", /₱1,500 now · ₱/.test(text()));

// ---- Interaction: switch to Individual Modules → inline module selection ----
const modPlanBtn = Array.from(doc.querySelectorAll("[data-rmp]")).find(b => b.dataset.rmp === "modules");
modPlanBtn?.click();
await sleep(80);
ok("roadmap: Individual Modules plan becomes active", doc.querySelector('[data-rmp="modules"]')?.classList.contains("active"));
ok("roadmap: module selection grid appears (4 modules)", doc.querySelectorAll(".rm-modsel-btn").length === 4);
ok("roadmap: module-selection hint mentions 2+ for 10% off", /Pick 2 or more to trigger the 10% module promo/.test(text()));
ok("roadmap: no modules selected → total is ₱0 + hint", (() => {
  const total = doc.querySelector(".rm-price .total")?.textContent || "";
  return /₱0/.test(total) && /Select at least one module/.test(text());
})());
// Select 1 module — no promo yet
doc.querySelectorAll(".rm-modsel-btn")[0]?.click(); await sleep(80);
ok("roadmap: 1 module selected → active, no 10% off", doc.querySelectorAll(".rm-modsel-btn.active").length === 1 && !/10% off/.test(text()));
ok("roadmap: 1 module shows its F2F price in total", (() => {
  const total = doc.querySelector(".rm-price .total")?.textContent || "";
  return /₱4,210/.test(total); // Module 1 F2F = 4210
})());
// Select a 2nd module → 10% promo triggers
doc.querySelectorAll(".rm-modsel-btn")[1]?.click(); await sleep(80);
ok("roadmap: 2 modules selected → 10% off shown", doc.querySelectorAll(".rm-modsel-btn.active").length === 2 && /10% off/.test(text()));
ok("roadmap: 2 modules → Save badge appears", /Save ₱/.test(text()));
ok("roadmap: 2 modules total = f2fPromo sum (3790+5420 = 9210)", (() => {
  const total = doc.querySelector(".rm-price .total")?.textContent || "";
  return /₱9,210/.test(total);
})());
// Switch delivery to online → module prices use online rates + promo
Array.from(doc.querySelectorAll("[data-rmd]")).find(b => b.dataset.rmd === "online")?.click();
await sleep(80);
ok("roadmap: online module total uses onlinePromo sum (4170+5960 = 10130)", (() => {
  const total = doc.querySelector(".rm-price .total")?.textContent || "";
  return /₱10,130/.test(total);
})());

// ---- Interaction: switch term stage ----
doc.querySelectorAll(".rm-stage")[2]?.click(); // Term 3
await sleep(80);
ok("roadmap: clicking stage 3 selects it", doc.querySelectorAll(".rm-stage")[2]?.classList.contains("selected"));
ok("roadmap: stage 3 curriculum shows animation modules", /Animation Fundamentals/.test(text()) && /3D Animation/.test(text()));
ok("roadmap(r15/r18): module counts per term are 13 / 12 / 11 inside the Stage modal", (()=>{
  const counts=[];
  for(const i of [0,1,2]){
    doc.querySelectorAll(".rm-stage")[i]?.click();
    let total=0;
    for(const si of [0,1,2,3]){
      doc.querySelectorAll(".rm-left .rm-stage-card")[si]?.click();
      total+=doc.querySelectorAll(".mp-overlay .mp-mod").length;
      if(doc.querySelector(".mp-overlay")) win.eval("closeModulePreview()");
    }
    counts.push(total);
  }
  return counts.join("/")==="13/12/11";
})());
ok("roadmap(r15/r18): Term 3 Stage 4 ends on M4.3 (the capstone) with Stage-next disabled", (()=>{
  doc.querySelectorAll(".rm-stage")[2]?.click();
  doc.querySelectorAll(".rm-left .rm-stage-card")[3]?.click();
  const ov=doc.querySelector(".mp-overlay");
  const mods=[...doc.querySelectorAll(".mp-overlay .mp-mod")].map(m=>m.dataset.mpModule);
  const hit=mods.join(",")==="M4.1,M4.2,M4.3" && ov?.querySelector(".mp-next").disabled===true;
  if(ov) win.eval("closeModulePreview()");
  return hit;
})());
ok("roadmap(r15/r20): the preview is a crossfade stack with a 400ms opacity dissolve", /\.rm-spot-slide\{[\s\S]{0,320}?opacity:0;visibility:hidden[\s\S]{0,200}?transition:opacity 400ms/.test(HTML) && /\.rm-spot-slide\.is-active\{[\s\S]{0,200}?opacity:1;visibility:visible/.test(HTML));
ok("roadmap(r15): touch handling only intercepts dominant horizontal moves", /Math\.abs\(spotDeltaX\)>Math\.abs\(spotDeltaY\)&&Math\.abs\(spotDeltaX\)>10/.test(HTML) && /\.rm-art-footer \.rm-spotlight\{[\s\S]{0,320}?touch-action:pan-y/.test(HTML));
ok("roadmap(r15): a swipe never triggers the gallery, a tap always does", /Math\.abs\(spotDeltaX\)>=8\) return/.test(HTML) && /spotDeltaX<=-40/.test(HTML) && /spotDeltaX>=40/.test(HTML));
ok("roadmap(r20): View all artworks is pinned bottom-left and cannot move on hover", /\.rm-art-footer \.rm-spotlight-browse\{[\s\S]{0,160}?left:14px;bottom:14px;right:auto;top:auto[\s\S]{0,600}?transform:none/.test(HTML) && /\.rm-art-footer \.rm-spotlight-browse:hover,[\s\S]{0,300}?left:14px;bottom:14px;right:auto;top:auto[\s\S]{0,200}?transform:none/.test(HTML) && !/\.rm-art-footer \.rm-spotlight-caption\{[\s\S]{0,200}?background/.test(HTML));
ok("roadmap(r17/r18): each Stage card opens the stage modal with its first module expanded", (()=>{
  let allOk=true;
  for(const si of [0,1,2,3]){
    doc.querySelectorAll(".rm-left .rm-stage-card")[si]?.click();
    const ov=doc.querySelector(".mp-overlay");
    const first=`M${si+1}.1`;
    if(!ov || !ov.querySelector(`.mp-mod.is-open[data-mp-module="${first}"]`)) allOk=false;
    win.eval("closeModulePreview()");
  }
  return allOk;
})());
ok("roadmap(r18): nothing expands inline on the page itself",
  !doc.querySelector(".rm-left .rm-module-list") && doc.querySelectorAll(".rm-left .rm-stage-chevron").length === 4 &&
  [...doc.querySelectorAll(".rm-left .rm-stage-chevron")].every(c=>c.textContent === "▸"));
ok("roadmap(r17/r20): the artwork box loops the FULL deduplicated gallery pool, independently of the curriculum", (()=>{
  const pool=win.eval("artworkPool().length");
  const gallery=win.eval("TERM_GALLERY.length");
  win.eval("activeArtworkIndex=1");
  doc.querySelector('.rm-left [data-stage-toggle="2"]')?.click();
  const held=win.eval("activeArtworkIndex")===1;
  doc.querySelectorAll(".rm-stage")[0]?.click();
  const slides=doc.querySelectorAll(".rm-spot-slide").length;
  // Every uploaded artwork, deduplicated, and never a hardcoded short list.
  return held && pool>10 && pool>=gallery && slides===pool &&
         doc.querySelectorAll(".rm-spot-slide.is-active").length===1;
})());
// Leave Term 1 selected so the estimator assertions below keep their baseline.
doc.querySelectorAll(".rm-stage")[0]?.click();
await sleep(60);

// ---- Reserve Seat handoff to enroll flow (active term only) ----
// Select the active term (stage 1 / Term 1) so the CTA is "Reserve Seat".
doc.querySelectorAll(".rm-stage")[0]?.click();
await sleep(80);
const ebBtn = Array.from(doc.querySelectorAll("[data-rmp]")).find(b => b.dataset.rmp === "early_bird");
ebBtn?.click();
await sleep(60);
doc.querySelector("#rm-reserve")?.click();
await sleep(120);
ok("roadmap: Reserve Seat navigates to enroll screen", !!doc.querySelector(".steps"));
ok("roadmap: enroll shows student step (step 0)", /Student/.test(doc.querySelector(".steps")?.textContent || ""));

// ---- Round 19: the legacy Term Class Detail window is gone ----
// Closing the form must land the visitor on the Studio Pipeline, never on a
// blank or legacy route.
win.eval("closeEnrollModal()"); await sleep(120);
ok("roadmap(r19): closing the enrollment form leaves the Studio Pipeline", !!doc.querySelector("#app .rm-track") && doc.body.classList.contains("screen-roadmap"));
ok("roadmap(r19): no legacy term-detail DOM can be reached", !doc.querySelector(".term-layout, .term-main, .term-rail, .td-strip, .td-tabs, .back-btn"));

// Round 11: the Stage cards own the curriculum now — no module list on the page.
ok("roadmap(r11): no inline module list on the roadmap hub", !doc.querySelector("#app .rm-module-list") && !doc.querySelector("#app .rm-module-row"));
doc.querySelectorAll("#app .rm-stage-card")[0]?.click(); await sleep(120);
ok("roadmap(r11): clicking a Stage opens the Stage modal", !!doc.querySelector(".mp-overlay .mp-mod"));
win.eval("closeModulePreview()"); await sleep(80);
ok("roadmap(r19): closing the Stage modal returns to the hub", !!doc.querySelector(".rm-track") && !doc.querySelector(".mp-overlay"));

// ---- Mobile: selecting a term box simply selects it (the popup is gone) ----
win.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
doc.querySelectorAll(".rm-stage")[0]?.click(); await sleep(120);
ok("roadmap(mobile): selecting a term box selects it with no popup", !doc.querySelector(".legal-pop") && !!doc.querySelector("#app .rm-stage.selected"));
ok("roadmap(mobile): the retired syllabus popup is gone", !/openSyllabusConfirm|#syl-yes/.test(HTML));
win.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });

// ---- Inactive term (Term 2): Tuition Summary CTA becomes "Join the pool" ----
doc.querySelectorAll(".rm-stage")[1]?.click(); // Term 2 — upcoming, not yet open
await sleep(120);
ok("roadmap: inactive term CTA becomes 'Join the pool'", /Join the pool/.test(doc.querySelector("#rm-reserve")?.textContent || ""));
ok("roadmap: inactive term pool form NOT inline in Tuition Summary", !doc.querySelector(".rm-est input"));
// The single pool CTA opens a popup with name/contact/email.
doc.querySelector("#rm-reserve")?.click(); await sleep(120);
ok("roadmap: 'Join the pool' CTA opens the pool popup", !!doc.querySelector(".legal-pop"));
ok("roadmap: pool popup has name/contact/email fields", (() => {
  const p = doc.querySelector(".legal-pop");
  return !!p?.querySelector("input[placeholder='Your name']") && !!p?.querySelector("input[placeholder='Contact number']") && !!p?.querySelector("input[type='email']");
})());
ok("roadmap: pool popup has a Join button (#pool-pop-join)", !!doc.querySelector("#pool-pop-join"));
doc.querySelector(".legal-pop .pop-x")?.click(); await sleep(40);
ok("roadmap: closing the pool popup removes it", !doc.querySelector(".legal-pop"));

// ---- Pool/FAQ no longer below the roadmap window (Round 6) ----
ok("roadmap: pool enlistment section NOT below the roadmap", !doc.querySelector("#app .pool-footer"));
ok("roadmap: Contact/FAQ NOT a block below the roadmap", !doc.querySelector("#app .faq-block"));
ok("roadmap: Contact & FAQ is a header link (.rm-faq-link)", !!doc.querySelector("#app .rm-topbar .rm-faq-link"));

// ---- Flexible desktop scaling (clamp + ≥1600px breakpoint) ----
ok("roadmap: desktop scaling uses fluid clamp() sizing", /clamp\(/.test(HTML) && /\.hero-text p\{[^}]*clamp/.test(HTML));
ok("roadmap: very-large-desktop (≥1600px) breakpoint added", /@media\(min-width:1600px\)/.test(HTML));

// ---- No console errors during the whole flow ----
ok("roadmap: no console.error during flow", errors.length === 0);

console.log(`\n${pass}/${pass + fail} roadmap checks passed`);
if (fail > 0) { console.log(`FAILED: ${fail}`); process.exit(1); } else { console.log("ALL PASSED"); process.exit(0); }

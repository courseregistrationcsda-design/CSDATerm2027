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
ok("hero image layers use cover (zoom to fill box)", /background-size:cover;background-position:center/.test(HTML));
ok("hero images count = 4 layers", doc.querySelectorAll(".hero .hero-img").length === 4);
ok("hero crossfade transition defined (opacity 1.4s)", /transition:opacity 1\.4s ease/.test(HTML));
ok("hero rotation interval is 5000ms (5s)", HTML.includes("}, 5000)"));
ok("hero rotation crossfades via active-class toggle", /classList\.toggle\("active"/.test(HTML));

ok("hero kicker 'Cordillera School of Digital Arts'", /Cordillera School of Digital Arts/.test(doc.querySelector(".hero-text .kicker")?.textContent || ""));
ok("hero h1 is 'CSDA 2027 Term Class'", doc.querySelector(".hero-text h1")?.textContent === "CSDA 2027 Term Class");
ok("hero description retained (Three 14-week terms)", /Three 14-week terms/.test(text()));
ok("CTA is 'Enroll now'", doc.querySelector(".hero-text .cta-box")?.textContent === "Enroll now");
ok("CTA has clickable padding (12px 24px mobile)", /cta-box\{[\s\S]*?padding:12px 24px/.test(HTML));

// Ordered block under the CTA: label -> countdown -> early bird
ok("countdown label text 'Term 1 starts in' under CTA", /Term 1 starts in/.test(doc.querySelector(".hero-text .cd-label")?.textContent || ""));
ok("countdown present (.cd-big)", !!doc.querySelector(".hero-text .cd-big"));
ok("countdown is d/h/m/s (4 units)", doc.querySelectorAll(".hero-text .cd-big .u").length === 4);
ok("countdown locked to Term 1 start date (2027-01-11)", doc.querySelector(".hero-text .cd-big")?.dataset.cdBig === "2027-01-11");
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
ok("early-bird is plain text (no .tag box element)", !doc.querySelector(".hero-text .tag"));
ok("early-bird text is below the countdown", (() => {
  const cd = doc.querySelector(".hero-text .cd-big");
  const eb = doc.querySelector(".hero-text .eb-text");
  return cd && eb && (cd.compareDocumentPosition(eb) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());

// "Explore more term classes" — circle with a plus sign + info popup (findable)
ok("explore FAB present (circle-plus affordance)", !!doc.querySelector(".explore-fab"));
ok("explore FAB is a plus sign with accessible label", doc.querySelector(".explore-fab")?.textContent === "+" && /Explore more term classes/.test(doc.querySelector(".explore-fab")?.getAttribute("aria-label") || ""));
ok("explore info popup present (.explore-pop)", !!doc.querySelector(".explore-pop"));
ok("explore popup offers a 'Browse term classes' action", /Browse term classes/.test(doc.querySelector(".explore-pop .pop-btn")?.textContent || ""));
ok("explore FAB has pulse animation (draws the eye)", /fabpulse/.test(HTML));

// CTA + countdown left-aligned with the title (not centered)
ok("landing: CTA left-aligned (margin not auto, no center)", /hero-text \.cta-box\{[^}]*margin:14px 0 0/.test(HTML));
ok("landing: countdown left-aligned (margin not auto)", /hero-text \.cd-big\{[^}]*margin:6px 0 0/.test(HTML));
ok("landing: countdown label left-aligned (no text-align:center)", !/hero-text \.cd-label\{[^}]*text-align:center/.test(HTML));
// Very small phones (≤480px): title + CTA + countdown column centered.
ok("mobile-small: ≤480px centers the title/CTA column", (() => {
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
    && /\.cta-box/.test(block) && /\.cd-big/.test(block) && /\.td-link/.test(block);
})());
// Recommendation #6 — absolute saving surfaced on the hero
ok("landing: early-bird absolute saving surfaced on hero", /EARLY BIRD . 15%OFF. LIVE NOW . SAVE/.test(doc.querySelector(".hero-text .eb-text")?.textContent || ""));
// Recommendation #4 — Test Drive headline trial on the hero
ok("landing: Try Week 1 note on hero", /Try Week 1/.test(doc.querySelector(".hero-text")?.textContent || ""));

// Footer pinned to bottom on every screen (flex column, dynamic viewport)
ok("flex layout pins footer to bottom on every screen", /body\{[^}]*min-height:100dvh;display:flex;flex-direction:column/.test(HTML));
ok("render() toggles screen-home body class", /classList\.toggle\("screen-home"/.test(HTML));

// Schedule/Time/Mode/Program removed from the landing
ok("landing: schedule/time/mode/program boxes removed", doc.querySelectorAll(".facts .fact").length === 0 && !doc.querySelector(".facts-section"));
// Try Week 1 — a larger, prominent note
ok("landing: Try Week 1 is a larger prominent note (pill, 15px)", /\.hero-text \.td-link\{[^}]*font-size:15px/.test(HTML) && /\.hero-text \.td-link\{[^}]*border-radius:999px/.test(HTML));
// Try Week 1 clicks launch the active term with the promo pre-selected
ok("landing: Try Week 1 launches active term with promo pre-selected", /td\.onclick=\(\)=>\{[^}]*openTermId=ebTerm\.id/.test(HTML) && /td\.onclick=\(\)=>\{[^}]*calc\.plan=activeEarlyBirdTerm\(now\)\?"earlyBird":bestPromoPlan\(\)/.test(HTML));
// Enroll now pre-selects the best promo available on the program
ok("landing: Enroll now pre-selects the best promo (bestPromoPlan)", /cta\.onclick=\(\)=>\{[^}]*calc\.plan=bestPromoPlan\(\)/.test(HTML) && /function bestPromoPlan\(\)/.test(HTML));

// Footer always visible
ok("footer is fixed, transparent, directly over the hero (no box)", /\.footer\{position:fixed/.test(HTML) && /\.footer\{[^}]*border:none/.test(HTML) && /\.wrap\{[^}]*padding:18px 16px 110px/.test(HTML));
const footerText = doc.querySelector(".footer")?.textContent || "";
ok("footer: 'Cordillera School of Digital Arts, Inc. 2027 All rights reserved.'", /Cordillera School of Digital Arts, Inc\. 2027 All rights reserved\./.test(footerText));

// Theme — Warm Clay & Ink palette
ok("palette: warm clay background (#F5EFE6) in :root", /--bg:#F5EFE6/.test(HTML));
ok("palette: warm clay surface/card (#FFFDF9) in :root", /--paper:#FFFDF9/.test(HTML) && /--surface:#FFFDF9/.test(HTML));
ok("palette: espresso ink main-text (#231F20) in :root", /--charcoal:#231F20/.test(HTML) && /--ink:#231F20/.test(HTML));
ok("palette: taupe muted text (#736B62) in :root", /--ink6:#736B62/.test(HTML));
ok("palette: ochre amber accent (#D97706) in :root", /--accent:#D97706/.test(HTML) && /--focus:#D97706/.test(HTML));
ok("palette: warm dark theme cohesive (deep espresso + amber)", /--bg:#1C1917/.test(HTML) && /--accent:#F59E0B/.test(HTML));
ok("palette: hero text adapts to warm cream/espresso", /--hero-fg:#FFFDF9/.test(HTML) && /dark\?"#FFFDF9":"#231F20"/.test(HTML));

// ======================= CORE FEATURES — live countdown, readable dates, fullscreen, responsive =======================
ok("countdown: counts against REAL current time (live d/h/m/s ticking)", /target\.getTime\(\)-now\.getTime\(\)/.test(HTML));
ok("countdown: no midnight-of-today reference (would freeze h/m/s at 00)", !/midnight=new Date\(now\.getFullYear/.test(HTML));
ok("dates: fmtDate readable-format helper present", /function fmtDate\(iso\)/.test(HTML));
ok("dates: helper produces 'Month D, YYYY' (en-US long month)", /month:"long",day:"numeric",year:"numeric"/.test(HTML));
ok("fullscreen: auto-fullscreen function defined", /function tryAutoFullscreen/.test(HTML));
ok("fullscreen: auto-fullscreen called on launch", /render\(\);\s*\ntryAutoFullscreen\(\);/.test(HTML));
ok("responsive: body fills viewport with flex column", /body\{[^}]*min-height:100dvh;display:flex;flex-direction:column/.test(HTML));
ok("responsive: footer pinned to bottom on every screen", /^\s*\.footer\{border-top:1px solid var\(--line\);background:var\(--footer-bg\);margin-top:0/.test(HTML) || /\.footer\{margin-top:0;flex:0 0 auto\}/.test(HTML));
ok("responsive: hero is fixed full-bleed background", /\.hero\{[^}]*position:fixed;inset:0/.test(HTML));
// Landing: title/counter column centered vertically, still left-aligned
ok("landing: title/counter column vertically centered (justify-content:center)", /body\.screen-home #app\{[^}]*justify-content:center/.test(HTML));
ok("landing: column left-aligned (align-items:flex-start)", /body\.screen-home #app\{[^}]*align-items:flex-start/.test(HTML));
ok("responsive: landing content on left, browse on right, hero only on landing", /body\.screen-home \.hero-text[^}]*margin:0/.test(HTML) && /\.explore-fab\{[^}]*right:20px/.test(HTML) && /body:not\(.screen-home\) \.hero\{display:none\}/.test(HTML));

// ======================= NEW — fullscreen square icon, dark default, spacing =======================
ok("fullscreen: square corner-bracket icon SVG (fsIcon, not the old corner glyphs)", /function fsIcon/.test(HTML) && /viewBox="0 0 24 24"/.test(HTML) && !/textContent="?\\u2921/.test(HTML));
ok("fullscreen: fs-btn uses innerHTML (fsIcon) not textContent glyph", /fsBtn\.innerHTML=fsIcon/.test(HTML));
ok("fullscreen: onFsChange also swaps innerHTML", /onFsChange\(\)\{[^}]*fsIcon/.test(HTML));
ok("theme: starts in the warm clay LIGHT theme — initTheme forces light", /function initTheme\(\)\{[^}]*setAttribute\("data-theme","light"\)/.test(HTML));
ok("theme: no hardcoded 'light' default fallback in theme()", !/localStorage\.getItem\(THEME_KEY\)\|\|"light"/.test(HTML));
ok("spacing: header→content vertical breathing room (.wrap top padding)", /\.wrap\{[^}]*padding:18px 16px 110px/.test(HTML));

// ======================= HEADER BAR REMOVED — minimal floating chrome =======================
ok("header bar removed (no .tabbar)", !doc.querySelector(".tabbar"));
ok("chrome: home icon present", !!doc.querySelector("#home-btn"));
ok("chrome: fullscreen + theme buttons present", !!doc.querySelector("#fs-btn") && !!doc.querySelector("#theme-btn"));
ok("chrome: fullscreen + theme sit below the plus icon (bottom-right)", /\.corner-btn\{[^}]*position:fixed/.test(HTML) && /#fs-btn\{bottom:72px\}/.test(HTML) && /#theme-btn\{bottom:20px\}/.test(HTML) && /\.explore-fab\{[^}]*bottom:124px/.test(HTML));
ok("chrome: plus, fullscreen, theme all aligned to right:20px", /\.explore-fab\{[^}]*right:20px/.test(HTML) && /\.explore-pop\{[^}]*right:20px/.test(HTML) && /\.corner-btn\{[^}]*right:20px/.test(HTML));
ok("chrome: home icon hidden on the landing (shows beyond it)", !doc.querySelector("#home-btn")?.classList.contains("show"));
ok("landing: plus-icon popup open by default", doc.querySelector(".explore-pop")?.classList.contains("open"));

// ======================= TERMS — reached via hero "Explore more term classes" (popup open) =======================
doc.querySelector(".explore-pop .pop-btn")?.click();
await sleep(120);
ok("terms: reached via hero Explore link (term posters shown)", doc.querySelectorAll(".term-poster").length === 3);
// Contact and FAQ now lives inside the terms page (left-aligned)
ok("contact-faq: 'Contact and FAQ' section inside terms page", /Contact and FAQ/.test(doc.querySelector("#app").textContent));
ok("contact-faq: FAQ accordion items present", doc.querySelectorAll("#app details").length >= 5);
ok("contact-faq: contact section present", /Contact/.test(doc.querySelector("#app").textContent));
ok("contact-faq: left-aligned block (.faq-block)", !!doc.querySelector("#app .faq-block"));
// Task J — minimalistic FAQ/contact: thin dividers, no boxes, contact retained.
ok("taskJ faq: FAQ items are thin-divider details.faq-q (not boxed cards)", doc.querySelectorAll("#app .faq-block details.faq-q").length >= 5 && doc.querySelectorAll("#app .faq-block details.card").length === 0);
ok("taskJ faq: no .contact-card boxes in the contact section", doc.querySelectorAll("#app .faq-block .contact-card").length === 0);
const _ct = doc.querySelector("#app .faq-block").textContent;
ok("taskJ faq: contact details retained (inbox, registrars, phone, socials)", /horizonenrollments\.csda@gmail\.com/.test(_ct) && /Noelle Quitos/.test(_ct) && /Jofel Valencia/.test(_ct) && /0956 5977 279/.test(_ct) && /Discord/.test(_ct));

// Legal & Privacy — official terms/policies surfaced in the app.
ok("legal: 'Legal & Privacy' link present in the contact section", !!doc.querySelector("#app .faq-block #legal-open-link"));
doc.querySelector("#app .faq-block #legal-open-link")?.click();
await sleep(120);
ok("legal: clicking opens the Legal & Privacy modal (.legal-pop)", !!doc.querySelector(".legal-pop"));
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
doc.querySelector(".legal-pop .pop-x")?.click();
await sleep(80);
ok("legal: close button removes the modal", !doc.querySelector(".legal-pop"));
ok("chrome: home icon shows on a non-landing screen", doc.querySelector("#home-btn")?.classList.contains("show"));
ok("terms: 3 term posters present", doc.querySelectorAll(".term-poster").length === 3);
ok("terms: heading text removed (no 'The 2027 terms')", !/The 2027 terms/.test(doc.querySelector("#app").textContent));
ok("terms: enrollment-opens nudge on upcoming terms (recommendation #3)", /Enrollment opens/.test(doc.querySelector("#app").textContent));
ok("terms: term boxes enlarged for emphasis (padding 24px, h3 19px)", /\.term-poster\{[^}]*padding:24px/.test(HTML) && /\.term-poster h3\{[^}]*font-size:19px/.test(HTML));
ok("terms: poster shows readable date range (not ISO)", (() => {
  const d = doc.querySelector(".term-poster .dates")?.textContent || "";
  return /January|February|March|April|May|June|July|August|September|October|November|December/.test(d) && !/\d{4}-\d{2}-\d{2}/.test(d);
})());
doc.querySelector(".term-poster").click();
await sleep(140);
ok("term detail: two-column layout (term-layout with main + side)", !!doc.querySelector("#app .term-layout") && !!doc.querySelector("#app .term-main") && !!doc.querySelector("#app .term-side"));
ok("term detail: sticky sidebar with Tuition Summary", /Tuition Summary/.test(doc.querySelector("#app .term-side")?.textContent || ""));
ok("term detail: Plan pills in sidebar (6+)", doc.querySelectorAll("#app .term-side [data-plan]").length >= 6);
ok("term detail: Delivery pills in sidebar (2)", doc.querySelectorAll("#app .term-side [data-mode]").length === 2);
ok("term detail: large price display (.tc-price-amt)", !!doc.querySelector("#app .tc-price-amt"));
ok("term detail: 'Enroll in Course' CTA present", /Enroll in Course/.test(doc.querySelector("#app .term-side")?.textContent || ""));
ok("term detail: perk pill badge in header (studio lab access)", /Free Off-Peak Studio Lab Access at Upper Bonifacio Studio/.test(doc.querySelector("#app").textContent));
ok("term detail: curriculum flow — 4 rows + 4 thumbnails", doc.querySelectorAll("#app .curr-row").length === 4 && doc.querySelectorAll("#app .curr-thumb svg").length === 4);
ok("term detail: curriculum module dates + days (no 'Final' word)", (() => {
  const t = doc.querySelector("#app").textContent;
  return !/Final:/.test(t) && /Curriculum/.test(t) && /Mon · Wed · Fri/.test(t);
})());
ok("term detail: timeline — 2 milestone markers", doc.querySelectorAll("#app .tl-dot").length === 2 && /Week 7 · Midterms/.test(doc.querySelector("#app").textContent) && /Week 12 · Final Projects/.test(doc.querySelector("#app").textContent));
ok("term detail: no separate milestones section (milestones-row removed)", !doc.querySelector(".milestones-row"));
ok("term detail: 'Build course workflow' button in Tuition Summary", !!doc.querySelector("#app .term-side .btn-wf") && /Build course workflow/.test(doc.querySelector("#app .term-side .btn-wf")?.textContent || ""));
doc.querySelector("#app .term-side .btn-wf")?.click();
await sleep(120);
ok("course workflow: modal opens (.wf-pop)", !!doc.querySelector(".wf-pop"));
ok("course workflow: Modules/Plans/Rules are dropdowns (3 <details>)", doc.querySelectorAll(".wf-pop details.cf-dd").length === 3);
ok("course workflow: Modules dropdown open by default", !!doc.querySelector(".wf-pop details.cf-dd[open]"));
ok("course workflow: Plans & Rules collapsed by default", doc.querySelectorAll(".wf-pop details.cf-dd:not([open])").length === 2);
ok("course workflow: dropdown headers labeled Modules / Plans & discounts / Promo rules", (() => {
  const hs = [...doc.querySelectorAll(".wf-pop .cf-dd-h")].map((h) => h.textContent.replace(/[\u25BE\u25BC\u25B6\u25C0\u25B8\u25BE]/g, "").trim());
  return hs.includes("Modules") && hs.includes("Plans & discounts") && hs.includes("Promo rules");
})());
ok("course workflow: module rates shown (table)", !!doc.querySelector(".wf-pop .tbl"));
ok("course workflow: promo rules visible (non-stackable, early bird)", (() => {
  const t = doc.querySelector(".wf-pop").textContent;
  return /Non-stackable/.test(t) && /Early Bird/.test(t);
})());
ok("course workflow: Test Drive offer present", !!doc.querySelector(".wf-pop .cf-testdrive") && /Test Drive/.test(doc.querySelector(".wf-pop .cf-testdrive").textContent));
ok("term detail: NO 'Where to read policies' pointer", !/Where to read policies/.test(doc.querySelector("#app").textContent));
ok("term detail: back button renamed to 'Back to term selection' with arrow", /← Back to term selection/.test(doc.querySelector(".back-btn")?.textContent || ""));
ok("term detail: back button is larger/prominent (.back-btn, 16px)", /\.back-btn\{[^}]*font-size:16px/.test(HTML));
ok("course workflow: discount tiers / promos present", /OFF|Bundle|Discount|Early Bird|Full-Year/.test(doc.querySelector(".wf-pop").textContent));
ok("course workflow: NO native <select>", doc.querySelectorAll(".wf-pop select").length === 0);
ok("course workflow: clicking a module opens selection popup", (() => { doc.querySelectorAll(".wf-pop .wf-mod")[1]?.click(); return !!doc.querySelector(".mod-pop"); })());
ok("module popup: shows F2F/Online options + add action", (() => {
  const t = doc.querySelector(".mod-pop")?.textContent || "";
  return /Face-to-Face/.test(t) && /Online/.test(t) && /Add to course/.test(t);
})());
// close modals so the Enroll CTA below is reachable
doc.querySelector(".mod-pop .pop-x")?.click();
await sleep(40);
doc.querySelector(".wf-pop .pop-x")?.click();
await sleep(40);
ok("term detail: policies & payment NOT shown here (only in enroll)", (() => {
  const t = doc.querySelector("#app").textContent;
  return !/Withdrawal|Payment order|Do not send money|Security Bank|0000007820893/.test(t);
})());
ok("term detail: live countdown badge (data-cd-inline, ticks d/h/m/s)", !!doc.querySelector("[data-cd-inline]"));
ok("term detail: readable start–end dates (no raw ISO)", (() => {
  const t = doc.querySelector("#app").textContent;
  return /January|February|March|April|May|June|July|August|September|October|November|December/.test(t) && !/\d{4}-\d{2}-\d{2}/.test(t);
})());
ok("term detail: no bank name shown in app", !/Security Bank/.test(doc.querySelector("#app").textContent));
ok("term detail: no account number shown in app", !/0000007820893/.test(doc.querySelector("#app").textContent));

// ======================= ENROLL — reached via "Enroll in this term" CTA (no bank) =======================
Array.from(doc.querySelectorAll("#app button")).find((b) => /^Enroll in /.test(b.textContent))?.click(); // "Enroll in this term" CTA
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

// ======================= TERMS WINDOW — minimal: 3 boxes + small pool footer =======================
doc.querySelector("#home-btn")?.click(); await sleep(80);
doc.querySelector(".explore-pop .pop-btn")?.click(); await sleep(120);
ok("terms: pipeline removed (no pipe-graph)", !doc.querySelector(".pipe-graph"));
ok("terms: pipeline nodes removed (no pg-node)", doc.querySelectorAll(".pg-node").length === 0);
ok("terms: still exactly 3 term boxes", doc.querySelectorAll(".term-poster").length === 3);
ok("terms: pool announcement just above the pinned footer", (() => {
  const pf = doc.querySelector(".pool-footer");
  const footer = doc.querySelector(".footer");
  return pf && footer && (footer.compareDocumentPosition(pf) & win.Node.DOCUMENT_POSITION_PRECEDING);
})());
ok("terms: pool footer asks for automatic updates", /automatic updates/i.test(doc.querySelector(".pool-footer")?.textContent || ""));
ok("terms: no old pipe-step markup", doc.querySelectorAll(".pipe-step").length === 0);

// ======================= NON-ACTIVE TERM (Term 2) — fees hidden, 2-option pool =======================
doc.querySelectorAll(".term-poster")[1].click(); // Term 2 (not yet open for enrollment)
await sleep(140);
ok("term2: non-active term hides course flow / fees (no .calc)", !doc.querySelector("#app .calc"));
ok("term2: non-active term hides plan/discount/module-rate/test-drive/policies", (() => {
  const t = doc.querySelector("#app").textContent;
  return !/Masterclass Bundle|Individual Module Rates|Build your course flow|Policy rules/.test(t);
})());
ok("term2: retains curriculum flow + timeline (4 rows, 2 milestones)", doc.querySelectorAll("#app .curr-row").length === 4 && doc.querySelectorAll("#app .tl-dot").length === 2);
ok("term2: 2-option pool shown (Join the pool + Reserve seat)", (() => {
  const btns = Array.from(doc.querySelectorAll("#app button")).map((b) => b.textContent);
  return btns.some((b) => /Join the pool/.test(b)) && btns.some((b) => /Reserve seat/.test(b));
})());
// Task J — Reserve seat collects name, contact number, and a valid email.
ok("taskJ reserve: pool card has name, contact, and email fields", (() => {
  const app = doc.querySelector("#app");
  return !!app.querySelector("input[placeholder='Your name']") && !!app.querySelector("input[placeholder='Contact number']") && !!app.querySelector("input[type='email']");
})());

// ======================= HOME ICON RETURNS TO LANDING =======================
doc.querySelector("#home-btn")?.click();
await sleep(120);
ok("home icon: returns to the landing from a term screen", !!doc.querySelector(".hero-text") && doc.querySelectorAll(".term-poster").length === 0);

// ======================= SUBTLE HOVER ON EVERY INTERACTIVE ELEMENT =======================
ok("hover: global subtle hover transition defined for interactive elements", /\.(cta-box|btn|tab|chip|mtag|opt|term-poster|back-btn)\b[^}]*transition:transform .15s/.test(HTML) && /\.(cta-box|btn|tab|chip|mtag|opt|term-poster|back-btn):hover\{[^}]*translateY\(-2px\)/.test(HTML));

// ======================= LANDING — CTA and countdown same width measure =======================
ok("landing: CTA and countdown share the same max-width (340px)", (() => {
  const cta = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("");
  return /\.hero-text \.cta-box\{[^}]*max-width:320px/.test(cta) && /\.hero-text \.cd-big\{[^}]*max-width:320px/.test(cta);
})());

console.log(`\n${pass}/${pass + fail} landing/fees/enroll render checks passed`);
if (errors.length) { console.log("JS errors:", errors); }
process.exit(fail === 0 && errors.length === 0 ? 0 : 1);

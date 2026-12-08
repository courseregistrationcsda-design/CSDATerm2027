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

// ======================= HOME — one-screen hero landing =======================
ok("hero present (.hero)", !!doc.querySelector(".hero"));
ok("hero is full-bleed (no rounded box clipping)", /\.hero\{[\s\S]*?border-radius:0/.test(HTML) && !HTML.includes("border-radius:22px"));
ok("hero has a background image (data URI)", (doc.querySelector(".hero")?.style.backgroundImage || "").includes("data:image/jpeg;base64,"));
ok("hero kicker 'Cordillera School of Digital Arts'", /Cordillera School of Digital Arts/.test(doc.querySelector(".hero .kicker")?.textContent || ""));
ok("hero h1 is 'CSDA 2027 Term Class'", doc.querySelector(".hero h1")?.textContent === "CSDA 2027 Term Class");
ok("hero description retained (Three 14-week terms)", /Three 14-week terms/.test(text()));
ok("CTA renamed to 'Enroll now'", doc.querySelector(".hero .cta-box")?.textContent === "Enroll now");
ok("no old 'Start Term 1 for 15% less' CTA", !/Start Term 1 for 15% less/.test(doc.querySelector(".hero .cta-box")?.textContent || ""));
ok("early-bird tag present", /Early Bird · 15% OFF/.test(doc.querySelector(".hero .tag")?.textContent || ""));
ok("early-bird tag is BELOW the CTA", (() => {
  const cta = doc.querySelector(".hero .cta-box");
  const tag = doc.querySelector(".hero .tag");
  return cta && tag && (cta.compareDocumentPosition(tag) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());

// Hero image rotation: 4 images, 3s interval
ok("HERO_IMAGES array has 4 images", (HTML.match(/data:image\/jpeg;base64,/g) || []).length >= 4);
ok("hero rotation interval is 3000ms", HTML.includes("}, 3000)"));
ok("setHeroImage function defined", /function setHeroImage/.test(HTML));
ok("startHeroRotation wired on init", /startHeroRotation\(\)/.test(HTML));

// 4 info boxes — NO icons
ok("4 info boxes present (.facts)", doc.querySelectorAll(".facts .fact").length === 4);
ok("boxes have no icon markup", doc.querySelectorAll(".fact .ico").length === 0 && !/\\u23F5|\\u23F0|\\u2699|\\u27A4/.test(doc.querySelector(".facts").innerHTML));
const boxText = [...doc.querySelectorAll(".facts .fact")].map((n) => n.textContent).join(" | ");
ok("box 1: schedule", /Monday · Wednesday · Friday/.test(boxText));
ok("box 2: time", /9:00 AM/.test(boxText));
ok("box 3: mode", /Face-to-Face/.test(boxText));
ok("box 4: program length", /3 terms · 14 weeks · 42 sessions each/.test(boxText));

// Footer always visible (compact padding on home)
ok("home sets compact padding-bottom (footer visible)", /app\.style\.paddingBottom="14px"/.test(HTML));
const footerText = doc.querySelector(".footer")?.textContent || "";
ok("footer: 'Cordillera School of Digital Arts, Inc. 2027 All rights reserved.'", /Cordillera School of Digital Arts, Inc\. 2027 All rights reserved\./.test(footerText));

// Theme
ok("theme: charcoal-brown token (#2b2622) in :root", /--charcoal:#2b2622/.test(HTML));
ok("theme: accent orange token (#c2360a) in :root", /--accent:#c2360a/.test(HTML));

// ======================= FEES =======================
Array.from(doc.querySelectorAll("#tabbar .tab")).find((t) => t.textContent === "Fees").click();
await sleep(100);
ok("fees: value-added perk CTA at top", /Free Off-Peak Studio Lab Access!/.test(doc.querySelector("#app").textContent));
ok("fees: perk CTA appears before calculator", (() => {
  const app = doc.querySelector("#app");
  const perk = [...app.children].find((n) => /Free Off-Peak Studio Lab Access/.test(n.textContent));
  const calc = app.querySelector(".calc");
  return perk && calc && (perk.compareDocumentPosition(calc) & win.Node.DOCUMENT_POSITION_FOLLOWING);
})());
ok("fees: term selector is buttons (data-term)", doc.querySelectorAll(".opt[data-term]").length >= 1);
ok("fees: NO native <select> in calculator", doc.querySelectorAll(".calc select").length === 0);
ok("fees: accordion collapse CSS rule present", HTML.includes(".acc:not(.open) .body"));
ok("fees: no bank name shown in app", !/Security Bank/.test(doc.querySelector("#app").textContent));
ok("fees: no account number shown in app", !/0000007820893/.test(doc.querySelector("#app").textContent));

// ======================= ENROLL → PAYMENT (no bank) =======================
Array.from(doc.querySelectorAll("#tabbar .tab")).find((t) => t.textContent === "Enroll").click();
await sleep(100);
const setVal = (id, v) => { const n = doc.getElementById(id); if (!n) return; n.value = v; n.dispatchEvent(new win.Event("input", { bubbles: true })); };
setVal("e-student", "Test Student");
const conts = () => Array.from(doc.querySelectorAll(".foot button")).find((b) => b.textContent === "Continue");
conts()?.click(); await sleep(80);
conts()?.click(); await sleep(80); // step 1 -> 2 (payment)
await sleep(80);
ok("enroll payment step reached (payment schedule shown)", /Payment schedule|Prospective payment schedule|No payments online/.test(doc.querySelector("#app").textContent));
ok("enroll payment: no bank name in app", !/Security Bank/.test(doc.querySelector("#app").textContent));
ok("enroll payment: no account number in app", !/0000007820893/.test(doc.querySelector("#app").textContent));
ok("enroll payment: value-added perk shown", /free facility use|Value-added/.test(doc.querySelector("#app").textContent));

// ======================= TERMS =======================
Array.from(doc.querySelectorAll("#tabbar .tab")).find((t) => t.textContent === "Terms").click();
await sleep(100);
ok("terms tab: graphic pipeline (pipe-graph)", !!doc.querySelector(".pipe-graph"));
ok("terms tab: graphic nodes (pg-node)", doc.querySelectorAll(".pg-node").length === 3);
ok("terms tab: no old pipe-step markup", doc.querySelectorAll(".pipe-step").length === 0);

console.log(`\n${pass}/${pass + fail} landing/fees/enroll render checks passed`);
if (errors.length) { console.log("JS errors:", errors); }
process.exit(fail === 0 && errors.length === 0 ? 0 : 1);

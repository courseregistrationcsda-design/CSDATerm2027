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

// ======================= HOME =======================
ok("bannerhead is 'CSDA 2027 Term Class'", doc.querySelector(".banner h1")?.textContent === "CSDA 2027 Term Class");
ok("sub retained (Three 14-week terms)", /Three 14-week terms/.test(text()));
ok("no 'Enroll now & save 15%' button", !/Enroll now & save 15%/.test(doc.body.textContent));
ok("no 'Claim Early Bird 15%' button", !/Claim Early Bird 15%/.test(doc.body.textContent));
ok("single CTA 'Start Term 1 for 15% less'", /Start Term 1 for 15% less/.test(text()));
ok("no '2027 Term Calendar' text on page", !/2027 Term Calendar/.test(doc.body.textContent));

// Top banner countdown removed entirely
ok("top banner has NO countdown pill", !doc.querySelector(".banner .cd") && !doc.querySelector(".banner .pill"));

// Big countdown: horizontal + d/h/m/s
const cdBig = doc.querySelector(".cd-big");
ok("big countdown present (cd-big)", !!cdBig);
const cdUnits = cdBig ? cdBig.querySelector(".cd-units") : null;
ok("countdown units container exists (.cd-units)", !!cdUnits);
ok("countdown shows 4 units (d/h/m/s)", cdUnits ? cdUnits.querySelectorAll(".u").length === 4 : false);
ok("countdown has a 'Starts in' label", cdBig ? /Starts in/.test(cdBig.textContent) : false);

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

// Term selector is buttons (not a stuck native <select>)
ok("fees: term selector is buttons (data-term)", doc.querySelectorAll(".opt[data-term]").length >= 1);
ok("fees: NO native <select> in calculator", doc.querySelectorAll(".calc select").length === 0);

// Accordion collapse rule present
ok("fees: accordion collapse CSS rule present", HTML.includes(".acc:not(.open) .body"));

// No bank details on the fees screen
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

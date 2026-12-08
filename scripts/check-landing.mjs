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

// HOME screen
ok("bannerhead is 'CSDA 2027 Term Class'", doc.querySelector(".banner h1")?.textContent === "CSDA 2027 Term Class");
ok("sub retained (Three 14-week terms)", /Three 14-week terms/.test(text()));
ok("no 'Enroll now & save 15%' button", !/Enroll now &amp; save 15%/.test(doc.body.textContent) && !/Enroll now & save 15%/.test(doc.body.textContent));
ok("no 'Claim Early Bird 15%' button", !/Claim Early Bird 15%/.test(doc.body.textContent));
ok("single CTA 'Start Term 1 for 15% less'", /Start Term 1 for 15% less/.test(text()));
ok("big countdown present (cd-big)", !!doc.querySelector(".cd-big"));
ok("countdown shows days/hours/minutes units", doc.querySelectorAll(".cd-big .u").length >= 3);
ok("no '2027 Term Calendar' text on page", !/2027 Term Calendar/.test(doc.body.textContent));
ok("compact term calendar table present", !!doc.querySelector("table.tbl.compact"));
ok("calendar heading is 'The year at a glance'", /The year at a glance/.test(text()));

// TERMS screen — graphic pipeline
Array.from(doc.querySelectorAll("#tabbar .tab")).find((t) => t.textContent === "Terms").click();
await sleep(100);
ok("terms tab: graphic pipeline (pipe-graph)", !!doc.querySelector(".pipe-graph"));
ok("terms tab: graphic nodes (pg-node)", doc.querySelectorAll(".pg-node").length === 3);
ok("terms tab: no old pipe-step markup", doc.querySelectorAll(".pipe-step").length === 0);
ok("terms tab: each node has a numbered dot", doc.querySelectorAll(".pg-node .pg-dot").length === 3);

console.log(`\n${pass}/${pass + fail} landing/terms render checks passed`);
if (errors.length) { console.log("JS errors:", errors); }
process.exit(fail === 0 && errors.length === 0 ? 0 : 1);

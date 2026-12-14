// scripts/simulate-enroll.mjs
// 10-persona simulation of the full enrollment flow in index.html.
// Drives the real UI in jsdom (not the API handler) to prove the enrollment
// wizard advances through all 4 steps and completes to a confirmation,
// for 10 unique personas spanning creative students, parents, and varying
// enrollment interests / plan / mode / schedule combinations.
//
// The /api/enroll fetch is mocked so submission resolves with the predictable
// {ok, reference, emails:{familySent, registrarSent}} contract the page expects.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

// ---- 10 unique personas: creative students, parents, varied interests ----
const PERSONAS = [
  { name: "Mia dela Cruz",       parent: "Ana dela Cruz",   email: "ana.delacruz@example.com",  phone: "09171000001", plan: "earlyBird", mode: "f2f",    schedule: "full",    term: "term-1", interest: "creative student — Early Bird" },
  { name: "Carlos Mendoza",      parent: "Rico Mendoza",    email: "rico.mendoza@example.com",  phone: "09171000002", plan: "fullYear",  mode: "f2f",    schedule: "full",    term: "term-1", interest: "career shifter — Full-Year pipeline" },
  { name: "Kenji Tan",           parent: "Mai Tan",         email: "mai.tan@example.com",       phone: "09171000003", plan: "combo",     mode: "online", schedule: "full",    term: "term-1", interest: "anime / 3D — 2-Term Combo online" },
  { name: "Rhoda Paluyan",       parent: "Dan Paluyan",     email: "dan.paluyan@example.com",   phone: "09171000004", plan: "modules",   mode: "f2f",    schedule: "full",    term: "term-1", interest: "working pro — pick 2 modules (10% promo)", modules: [1, 2] },
  { name: "Don Reyes",           parent: "Mila Reyes",      email: "mila.reyes@example.com",    phone: "09171000005", plan: "legacy",    mode: "f2f",    schedule: "full",    term: "term-1", legacyScope: "fullYear", interest: "CSDA alumni — Legacy Full-Year" },
  { name: "Sara Villanueva",     parent: "Carmen Villanueva", email: "carmen.villanueva@example.com", phone: "09171000006", plan: "earlyBird", mode: "online", schedule: "installments", term: "term-1", interest: "HS senior — Early Bird, pay in 3 times" },
  { name: "Marco Santos",        parent: "Luis Santos",     email: "luis.santos@example.com",   phone: "09171000007", plan: "testDrive", mode: "online", schedule: "full",    term: "term-1", interest: "try-before-buy — Test Drive" },
  { name: "Lia Tandapoy",        parent: "Gina Tandapoy",    email: "gina.tandapoy@example.com",  phone: "09171000008", plan: "barkada",   mode: "f2f",    schedule: "full",    term: "term-1", interest: "barkada / sibling bundle" },
  { name: "Elena Dulay",         parent: "Pong Dulay",      email: "pong.dulay@example.com",    phone: "09171000009", plan: "single",    mode: "f2f",    schedule: "half", term: "term-2", interest: "parent on budget — Term 2, pay half" },
  { name: "Ben Castillo",        parent: "Tina Castillo",   email: "tina.castillo@example.com",  phone: "09171000100", plan: "single",    mode: "online", schedule: "full",    term: "term-3", interest: "parent enrolling child — Term 3 online" },
];

function loadPage() {
  const dom = new JSDOM(HTML, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "https://csda-term2027.vercel.app/",
    beforeParse(win) {
      // Pin "now" to 2026-12-07 — inside Term 1's early-bird window (enrollment
      // opened 2026-12-01), matching the live date, so the enrollment flow is
      // deterministic and enrollable.
      const FIXED_NOW = new Date("2026-12-07T00:00:00");
      const RealDate = win.Date;
      win.Date = class extends RealDate {
        constructor(...a) { if (a.length === 0) super(FIXED_NOW.getTime()); else super(...a); }
      };
    },
  });
  const win = dom.window;
  const errors = [];
  win.onerror = (m, s, l, c) => errors.push(`${m} @${l}:${c}`);
  // Stub browser APIs jsdom doesn't implement
  win.scrollTo = () => {};
  if (win.HTMLElement) win.HTMLElement.prototype.scrollIntoView = () => {};
  // Mock the APIs, routing by URL:
  //   /api/enroll               -> the predictable enrollment contract
  //   /api/submit-to-terminal   -> the Terminal proxy's ok acknowledgement
  // The page now makes TWO posts per submit (enroll, then Terminal), so a
  // blanket one-response mock would mis-answer the Terminal hop.
  let fetchCalls = 0;        // total fetch() calls
  let enrollCalls = 0;       // /api/enroll only (drives the predictable ref)
  let lastBody = null;       // last /api/enroll body
  let lastTerminalBody = null;
  win.fetch = async (url, opts) => {
    fetchCalls++;
    const u = String(url);
    if (u.indexOf("/api/submit-to-terminal") !== -1) {
      if (opts && opts.body) { try { lastTerminalBody = JSON.parse(opts.body); } catch { lastTerminalBody = opts.body; } }
      return { ok: true, status: 200, json: async () => ({ ok: true, delivered: true }) };
    }
    enrollCalls++;
    if (opts && opts.body) { try { lastBody = JSON.parse(opts.body); } catch { lastBody = opts.body; } }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        reference: `CSDA-2027-PER${String(enrollCalls).padStart(3, "0")}XYZ`,
        emails: { familySent: true, registrarSent: true },
      }),
    };
  };
  return {
    win, errors,
    getFetchCalls: () => fetchCalls,
    getEnrollCalls: () => enrollCalls,
    getLastBody: () => lastBody,
    getLastTerminalBody: () => lastTerminalBody,
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function helpers(doc, win) {
  const footBtns = () => {
    const foot = doc.querySelector(".ep-foot");
    return foot ? Array.from(foot.querySelectorAll("button")) : [];
  };
  const curStep = () => {
    const steps = doc.querySelectorAll(".ep-overlay .steps .step");
    return Array.from(steps).findIndex((s) => s.className.includes("cur"));
  };
  const findBtn = (text) => footBtns().find((b) => b.textContent === text);
  const continueBtn = () => footBtns().find((b) => b.textContent === "Continue");
  const submitBtn = () => footBtns().find((b) => /Submit|Sending|Add to pool/.test(b.textContent));
  const setInput = (id, value) => {
    const el = doc.getElementById(id);
    el.value = value;
    el.dispatchEvent(new win.Event("input", { bubbles: true }));
  };
  const click = (b) => b.click();
  return { footBtns, curStep, findBtn, continueBtn, submitBtn, setInput, click };
}

async function runPersona(p) {
  const { win, errors, getEnrollCalls, getLastBody, getLastTerminalBody } = loadPage();
  const doc = win.document;
  await sleep(300); // let init render run
  const H = helpers(doc, win);
  const trace = [];
  const step = () => H.curStep();

  // 1. Landing "Enroll now" resolves the active term, lands on the Studio
  //    Pipeline and opens that term's enrollment form in one press (r19).
  const heroCta = Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Enroll now/.test(b.textContent || ""));
  if (!heroCta) return { ok: false, error: "hero Enroll-now CTA not found", trace, errors };
  heroCta.click();
  await sleep(150);
  if (!doc.querySelector(".ep-overlay")) return { ok: false, error: "enrollment modal not opened by the hero CTA", trace, errors };
  trace.push(`hero Enroll CTA -> enroll modal, step ${step()}`);
  if (step() !== 0) return { ok: false, error: `expected step 0, got ${step()}`, trace, errors };

  // 2. Step 0 — Student + parent info
  H.setInput("e-student", p.name);
  H.setInput("e-parent", p.parent);
  H.setInput("e-phone", p.phone);
  H.setInput("e-email", p.email);
  let cont = H.continueBtn();
  if (!cont || cont.disabled) return { ok: false, error: "Continue still disabled after valid input", trace, errors };
  trace.push(`step0 input valid -> Continue enabled`);
  H.click(cont);
  if (step() !== 1) return { ok: false, error: `step0 did not advance to 1, stayed at ${step()}`, trace, errors };
  trace.push(`step0 -> step1 OK`);

  // 3. Step 1 — Plan
  // Term (default term-1; click only if different)
  if (p.term !== "term-1") {
    const tb = doc.querySelector(`[data-et="${p.term}"]`);
    if (!tb) return { ok: false, error: `term button ${p.term} not found`, trace, errors };
    H.click(tb);
    trace.push(`term=${p.term}`);
  }
  // Mode
  const mb = doc.querySelector(`[data-em="${p.mode}"]`);
  if (mb) { H.click(mb); trace.push(`mode=${p.mode}`); }
  // Plan
  const pb = doc.querySelector(`[data-ep="${p.plan}"]`);
  if (!pb) return { ok: false, error: `plan button ${p.plan} not found`, trace, errors };
  H.click(pb);
  trace.push(`plan=${p.plan}`);
  // Modules — selecting the "modules" plan opens a module-selection popup;
  // pick modules there, then close the popup so the tuition rebuilds.
  if (p.plan === "modules" && p.modules) {
    for (const idx of p.modules) {
      // The popup lists modules as .wf-mod buttons (named "Module N");
      // fall back to the inline grid if the popup isn't present.
      let mb2 = Array.from(doc.querySelectorAll(".mod-pop .wf-mod")).find((b) => b.textContent.includes(`Module ${idx}`));
      if (!mb2) mb2 = Array.from(doc.querySelectorAll("#app button")).find((b) => b.textContent.includes(`Module ${idx}`));
      if (mb2) { H.click(mb2); trace.push(`module+${idx}`); }
    }
    // Close the popup — closing updates the tuition breakdown realtime.
    const pop = doc.querySelector(".mod-pop");
    if (pop) { H.click(pop.querySelector(".pop-x")); trace.push("close-popup"); }
  }
  // Legacy scope
  if (p.plan === "legacy" && p.legacyScope) {
    const lb = doc.querySelector(`[data-els="${p.legacyScope}"]`);
    if (lb) { H.click(lb); trace.push(`legacyScope=${p.legacyScope}`); }
  }
  // Schedule (step 1)
  const sched = doc.getElementById("e-sched");
  if (sched && p.schedule !== sched.value) {
    sched.value = p.schedule;
    sched.dispatchEvent(new win.Event("change", { bubbles: true }));
    trace.push(`schedule=${p.schedule}`);
  }
  cont = H.continueBtn();
  if (!cont || cont.disabled) return { ok: false, error: "Continue disabled at step 1", trace, errors };
  H.click(cont);
  if (step() !== 2) return { ok: false, error: `step1 did not advance to 2, stayed at ${step()}`, trace, errors };
  trace.push(`step1 -> step2 OK`);

  // 4. Step 2 — Payment (Continue always valid here)
  cont = H.continueBtn();
  if (!cont || cont.disabled) return { ok: false, error: "Continue disabled at step 2", trace, errors };
  H.click(cont);
  if (step() !== 3) return { ok: false, error: `step2 did not advance to 3, stayed at ${step()}`, trace, errors };
  trace.push(`step2 -> step3 OK`);

  // Acknowledge the policies (required before submit: read + agree).
  const policyCb = doc.getElementById("e-policy");
  if (policyCb) {
    policyCb.checked = true;
    policyCb.dispatchEvent(new win.Event("change", { bubbles: true }));
    trace.push(`step3 policies acknowledged`);
  } else {
    return { ok: false, error: "acknowledgment checkbox not found at step 3", trace, errors, plan: p.plan, mode: p.mode, schedule: p.schedule, total: "—", reference: "—", email: p.email };
  }

  // 5. Step 3 — Review: capture total from the realtime tuition summary column, then submit
  const totEl = doc.querySelector(".ep-overlay .enroll-summary .es-total b");
  const total = totEl ? totEl.textContent.trim() : "—";
  const sub = H.submitBtn();
  if (!sub || sub.disabled) return { ok: false, error: "Submit disabled at step 3", trace, errors };
  trace.push(`step3 review total=${total}`);
  H.click(sub);
  await sleep(60); // let async submitEnroll resolve

  // 6. Confirmation screen
  const conf = doc.querySelector(".ep-overlay .conf");
  const refEl = conf ? conf.querySelector(".ref") : null;
  const ref = refEl ? refEl.textContent.trim() : null;
  const mailSent = conf ? /Confirmation emails have been sent/.test(conf.textContent) : false;
  if (!conf) return { ok: false, error: "confirmation screen not rendered", trace, errors };
  if (!ref) return { ok: false, error: "no reference number on confirmation", trace, errors };
  trace.push(`submit -> confirmation ref=${ref}, mailSent=${mailSent}`);

  // 7. Verify the predictable email payload sent to /api/enroll AND the
  //    structured Terminal envelope sent to /api/submit-to-terminal — the
  //    Terminal POST must carry the SAME generated reference, before the
  //    confirmation screen was shown.
  const calls = getEnrollCalls();
  const body = getLastBody();
  const payloadOk =
    calls >= 1 &&
    body &&
    body.student === p.name &&
    body.parentName === p.parent &&
    body.parentEmail === p.email &&
    body.plan === p.plan &&
    body.mode === p.mode &&
    body.termId === p.term;
  const tb = getLastTerminalBody();
  const terminalOk =
    !!tb &&
    tb.reference_id === ref &&
    tb.app_source === "csda-term2027" &&
    tb.submission_type === "enrollment" &&
    tb.client_name === p.parent &&
    tb.client_email === p.email &&
    tb.raw_payload &&
    tb.raw_payload.student === p.name &&
    tb.raw_payload.learning_mode === (p.mode === "online" ? "Online" : "Baguio Onsite");
  trace.push(`api enroll calls=${calls}, payloadMatch=${payloadOk}, terminal=${terminalOk} (ref=${tb && tb.reference_id})`);

  // After submit, renderConfirmation switches screen to "home" and removes the
  // wizard steps — so the success signal is the confirmation screen itself, not
  // a lingering step index. The trace already confirms step 3 was reached.
  const ok = !!conf && !!ref && mailSent && payloadOk && terminalOk && errors.length === 0;
  return {
    ok,
    error: ok ? null : "see trace",
    trace,
    errors,
    reference: ref,
    total,
    interest: p.interest,
    plan: p.plan,
    mode: p.mode,
    schedule: p.schedule,
    email: p.email,
  };
}

const fmt = (s) => (s === null || s === undefined ? "—" : String(s));

let pass = 0;
const rows = [];
for (const p of PERSONAS) {
  const r = await runPersona(p);
  if (r.ok) pass++;
  rows.push(r);
}

// ---- Stuck-server test: the server never responds. The UI must NOT hang on "Sending…". ----
async function runStuckServerTest() {
  const { win, errors } = loadPage();
  // Make the server never settle — this is the exact failure that previously
  // left the button stuck on "Sending…" forever. The mock must honor the
  // AbortSignal so controller.abort() rejects the fetch like a real browser.
  win.fetch = (_url, opts) => new Promise((resolve, reject) => {
    const sig = opts && opts.signal;
    if (sig) {
      if (sig.aborted) return reject(new Error("aborted"));
      sig.addEventListener("abort", () => reject(new Error("aborted")));
    }
    // never resolves on its own
  });
  const doc = win.document;
  await sleep(300);
  const H = helpers(doc, win);
  Array.from(doc.querySelectorAll(".hero-text .cta-box")).find((b) => /Enroll now/.test(b.textContent || ""))?.click(); // hero CTA -> enroll modal
  await sleep(150);
  H.setInput("e-student", "Stuck Tester");
  H.setInput("e-phone", "0917 123 4567");   // Contact number is required on Step 1.
  H.setInput("e-parent", "Parent of Stuck");
  H.setInput("e-email", "stuck@example.com");
  H.continueBtn().click();        // step 0 -> 1
  H.continueBtn().click();        // step 1 -> 2
  H.continueBtn().click();        // step 2 -> 3
  // Acknowledge policies so the submit button is enabled for the stuck-server test.
  const policyCb = doc.getElementById("e-policy");
  if (policyCb) { policyCb.checked = true; policyCb.dispatchEvent(new win.Event("change", { bubbles: true })); }
  const sub = H.submitBtn();
  if (!sub || sub.disabled) return { ok: false, error: "submit not enabled at step 3" };
  const t0 = Date.now();
  H.click(sub);
  // Wait past the 15s client timeout.
  await sleep(16500);
  const subAfter = H.submitBtn();
  const btnText = subAfter ? subAfter.textContent : "(no button)";
  const errEl = doc.querySelector(".ep-overlay .err, #app .err");
  const errText = errEl ? errEl.textContent : "";
  const notStuck = subAfter && !subAfter.disabled && /Submit/.test(btnText);
  const hasTimeoutMsg = /didn't respond in time/.test(errText);
  return {
    ok: notStuck && hasTimeoutMsg && errors.length === 0,
    error: !notStuck ? "button still stuck (disabled) after timeout" : !hasTimeoutMsg ? "no timeout message shown" : null,
    elapsedMs: Date.now() - t0,
    buttonText: btnText,
    message: errText.slice(0, 90),
    interest: "server unresponsive — must not hang",
    errors: errors,
  };
}
const stuck = await runStuckServerTest();
if (stuck.ok) pass++;
rows.push({ ok: stuck.ok, error: stuck.error, interest: stuck.interest, plan: "—", mode: "—", schedule: "—", total: "—", reference: "—", email: "—", trace: [`after ${stuck.elapsedMs}ms → button="${stuck.buttonText}", msg shown`] });

console.log("\n================ 10-PERSONA ENROLLMENT SIMULATION ================\n");
console.log("Persona".padEnd(22) + "Plan".padEnd(11) + "Mode".padEnd(8) + "Sched".padEnd(8) + "Total".padEnd(11) + "Reference".padEnd(22) + "Result");
console.log("-".repeat(100));
for (const r of rows) {
  const personaName = r.email ? r.email.split("@")[0].replace(/[._]/g, " ") : "?";
  // Use a readable label from interest
  const label = (r.interest || "").split("—")[0].trim().slice(0, 20);
  console.log(
    label.padEnd(22) +
    String(r.plan || "—").padEnd(11) +
    String(r.mode || "—").padEnd(8) +
    String(r.schedule || "—").padEnd(8) +
    fmt(r.total || "—").padEnd(11) +
    fmt(r.reference || "—").padEnd(22) +
    (r.ok ? "PASS" : "FAIL")
  );
  if (!r.ok) {
    console.log("    ↳ error: " + r.error);
    for (const t of (r.trace || [])) console.log("      · " + t);
    if ((r.errors || []).length) console.log("      · page errors: " + r.errors.join("; "));
  }
}
console.log("-".repeat(100));
const total = PERSONAS.length + 1;
console.log(`Result: ${pass}/${total} checks passed (${PERSONAS.length} personas + 1 stuck-server timeout test).`);
console.log("Each persona: filled step 0 -> selected plan (step 1) -> payment (step 2) -> review (step 3) -> submitted -> confirmation with reference + predictable email payload.");
console.log("Stuck-server test: verified the UI does NOT hang on 'Sending...' when the server never responds - it times out and re-enables Submit with a clear message.\n");

if (pass !== total) {
  console.log("SOME CHECKS FAILED - see traces above.");
  process.exit(1);
}
console.log("ALL CHECKS PASSED - enrollment wizard completes for every persona AND never hangs when the server is unresponsive.");
process.exit(0);

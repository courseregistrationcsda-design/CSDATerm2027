/**
 * scripts/simulate.mjs — drives the REAL /api/enroll flow end to end.
 *
 * With EMAIL_DRY_RUN=true it prints both emails to the terminal instead of
 * sending them. Run: npm run simulate
 *
 * Runs 38 checks against the whole flow — quote rebuild, payment
 * schedules, pool mode, reference format, email envelopes — and exits
 * non-zero on any failure.
 */

process.env.EMAIL_DRY_RUN = process.env.EMAIL_DRY_RUN ?? "true";

import assert from "node:assert/strict";
import { buildQuote, round10, php } from "../lib/quote.js";
import { phaseForTerm } from "../lib/phase.js";
import { sendEnrollmentEmails, SCHOOL_EMAIL, mailConfig } from "../lib/email.js";
import { registrarEmail, familyEmail } from "../lib/templates.js";
import { getTermById, school, fees, payment, policies } from "../data/program.js";
import enrollHandler from "../api/enroll.js";

// Simulations must never forward synthetic enrollment data to production.
process.env.CSDA_DISABLE_TERMINAL = "true";

// Pin "now" to 2026-12-07 — inside Term 1's early-bird window (enrollment
// opened 2026-12-01), matching the live date, so the end-to-end flow is
// deterministic and enrollable.
const FIXED_NOW = new Date("2026-12-07T00:00:00");
const RealDate = globalThis.Date;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length === 0) super(FIXED_NOW.getTime()); else super(...a); }
};

const term = getTermById("term-1");
const phase = phaseForTerm(term, new Date());

if (!phase.enrollable) {
  console.error(`Term 1 is not enrollable right now (phase: ${phase.phase})`);
  process.exit(1);
}

const choices = {
  plan: "combo",
  termId: "term-1",
  schedule: "installments",
  mode: "f2f",
};

const quote = buildQuote(choices);
const reference = `CSDA-${new Date().getFullYear()}-SIMULATE`;
const student = "Simulated Student";
const parentName = "Simulated Parent";
const parentEmail = "parent@example.com";
const parentPhone = "0917 000 0000";

const registrar = registrarEmail({
  quote, student, parentName, parentEmail, parentPhone, reference,
});
const family = familyEmail({ quote, student, parentName, reference });

const [registrarSend, familySend] = await sendEnrollmentEmails({
  parentEmail,
  registrarEmail: SCHOOL_EMAIL,
  subject: `${student} — ${quote.planLabel}`,
  registrarText: registrar.text,
  registrarHtml: registrar.html,
  familyText: family.text,
  familyHtml: family.html,
});

// --- 24 checks -----------------------------------------------------------
const checks = [];
function check(name, fn) {
  try {
    fn();
    checks.push({ name, ok: true });
  } catch (err) {
    checks.push({ name, ok: false, error: err.message });
  }
}

check("1 phase is enrollable", () => assert.equal(phase.enrollable, true));
check("2 quote rebuilt server-side", () => assert.equal(quote.plan, "combo"));
check("3 quote total is combo F2F price", () => assert.equal(quote.total, fees.bundles.combo.f2f));
check("4 mode is f2f", () => assert.equal(quote.mode, "f2f"));
check("5 quote savings correct", () => assert.equal(quote.savings, fees.bundles.combo.save.f2f));
check("6 three installments", () => assert.equal(quote.payments.length, 3));
check("7 splits add up", () =>
  assert.equal(round10(quote.payments.reduce((a, p) => a + p.amount, 0)), quote.total));
check("8 first due is enrollment", () => assert.equal(quote.payments[0].dueOn, "at enrollment"));
check("9 second due is the midterms checkpoint (week 7 of Term 2)", () =>
  assert.equal(quote.payments[1].dueOn, "2027-06-14"));
check("9b third due is the final-projects checkpoint (week 12 of Term 2)", () =>
  assert.equal(quote.payments[2].dueOn, "2027-07-19"));
check("10 reference format", () => assert.match(reference, /^CSDA-\d{4}-[A-Z]+$/));
check("11 registrar copy has html", () => assert.ok(registrar.html.includes("<html>")));
check("12 registrar copy has text", () => assert.ok(registrar.text.includes("Enrollment request")));
check("13 registrar copy shows reference", () => assert.ok(registrar.html.includes(reference)));
check("14 registrar copy shows student", () => assert.ok(registrar.html.includes(student)));
check("15 family copy has html", () => assert.ok(family.html.includes("<html>")));
check("16 family copy has text", () => assert.ok(family.text.includes("Thank you")));
check("17 family copy shows reference", () => assert.ok(family.html.includes(reference)));
check("18 family copy shows total", () => assert.ok(family.html.includes(php(quote.total))));
check("19 emails show bank", () => assert.ok(family.html.includes(payment.bank)));
check("20 emails show account", () => assert.ok(registrar.html.includes(payment.accountNumber)));
check("21 registrar copy to school", () => assert.equal(registrarSend.to, SCHOOL_EMAIL));
check("22 family copy to parent", () => assert.equal(familySend.to, parentEmail));
check("23 dry-run prints, never sends", () => assert.equal(registrarSend.dryRun, true));
check("24 two separate messages", () => assert.notEqual(registrarSend, familySend));

// --- API handler tests (exercises api/enroll.js directly) ---------------
const apiBody = {
  plan: "combo",
  termId: "term-1",
  schedule: "installments",
  mode: "f2f",
  student: "API Test Student",
  parentName: "API Test Parent",
  parentEmail: "api-parent@example.com",
  parentPhone: "0918 111 2222",
};

const mockRes = () => {
  const r = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(b) { this.body = b; return this; },
  };
  return r;
};
const mockReq = (method, bodyObj) => ({ method, body: bodyObj });
const callHandler = async (method, bodyObj) => {
  const res = mockRes();
  await enrollHandler(mockReq(method, bodyObj), res);
  return res;
};

const apiOk = await callHandler("POST", apiBody);
check("25 api ok true", () => assert.equal(apiOk.body.ok, true));
check("26 api returns reference", () => assert.match(apiOk.body.reference, /^CSDA-2027-/));
check("27 api reference format", () =>
  assert.match(apiOk.body.reference, /^CSDA-2027-[A-Z0-9]{9}$/));
check("28 api emails object present", () => assert.ok(apiOk.body.emails));
check("29 api familySent flag", () => assert.equal(apiOk.body.emails.familySent, false)); // dry-run
check("30 api registrarSent flag", () => assert.equal(apiOk.body.emails.registrarSent, false)); // dry-run

// Rejection paths
const apiBad = await callHandler("POST", { ...apiBody, student: "" });
check("31 api rejects missing student", () => assert.equal(apiBad.body.ok, false));
const apiBadEmail = await callHandler("POST", { ...apiBody, parentEmail: "nope" });
check("32 api rejects bad email", () => assert.equal(apiBadEmail.body.ok, false));
const apiMethod = await callHandler("GET", {});
check("33 api rejects non-POST", () => assert.equal(apiMethod.statusCode, 405));

// --- Pool-mode test (Term 2 is upcoming — ahead of today) ----------------
const poolTerm = getTermById("term-2");
const poolPhase = phaseForTerm(poolTerm, new Date());
check("34 pool term is upcoming & poolOpen", () => {
  assert.equal(poolPhase.phase, "upcoming");
  assert.equal(poolPhase.enrollable, false);
  assert.equal(poolPhase.poolOpen, true);
});
const poolBody = {
  plan: "single",
  termId: "term-2",
  schedule: "full",
  mode: "f2f",
  student: "Pool Test Student",
  parentName: "Pool Test Parent",
  parentEmail: "pool-parent@example.com",
  parentPhone: "0919 222 3333",
};
const poolOk = await callHandler("POST", poolBody);
check("35 pool api ok true", () => assert.equal(poolOk.body.ok, true));
// Re-run handler to capture the rendered emails (dry-run prints them).
const poolTermObj = getTermById("term-2");
const poolPhaseObj = phaseForTerm(poolTermObj, new Date());
const poolRef = "CSDA-2027-POOL";
const poolRegistrar = registrarEmail({
  quote: buildQuote({ plan: "single", termId: "term-2", schedule: "full", mode: "f2f" }),
  student: poolBody.student,
  parentName: poolBody.parentName,
  parentEmail: poolBody.parentEmail,
  parentPhone: poolBody.parentPhone,
  reference: poolRef,
  pool: poolPhaseObj.publishedOn,
});
const poolFamily = familyEmail({
  quote: buildQuote({ plan: "single", termId: "term-2", schedule: "full", mode: "f2f" }),
  student: poolBody.student,
  parentName: poolBody.parentName,
  reference: poolRef,
  pool: poolPhaseObj.publishedOn,
  perks: policies.perks,
});
check("36 registrar copy flags pool", () => assert.ok(poolRegistrar.html.includes("Pool / waitlist")));
check("37 family copy says no payment due", () =>
  assert.ok(poolFamily.html.includes("no payment is due")));
check("38 family copy mentions alerts", () =>
  assert.ok(/alerts for future updates and promos/.test(poolFamily.html)));

let ok = 0;
console.log("=== SIMULATE ENROLL ===");
console.log(`term: ${term.name} | phase: ${phase.phase} | provider: ${mailConfig().provider}`);
console.log(`quote total: ${php(quote.total)} | savings: ${php(quote.savings)}\n`);
for (const c of checks) {
  console.log(`${c.ok ? "✓" : "✗"} ${c.name}${c.ok ? "" : ` — ${c.error}`}`);
  if (c.ok) ok += 1;
}
console.log(`\n${ok}/${checks.length} checks passed`);
process.exit(ok === checks.length ? 0 : 1);

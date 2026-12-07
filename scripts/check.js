/**
 * scripts/check.js — the whole contract, as assertions.
 *
 * Proves the calendar still lands on eight Saturdays per term (Term 1),
 * prices still match their arithmetic, payment splits add up, the
 * enrollment clock derives the right phases, and the emails carry the
 * bank details that match the Fees screen.
 *
 * Run: npm run check. If it fails, do not ship.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { terms, fees, school, payment, enrollmentNoticeWindow } from "../data/program.js";
import { buildQuote, PLANS, round2 } from "../lib/quote.js";
import {
  phaseForTerm,
  earlyBirdUntilOf,
  effectivePublishedOn,
  session3Date,
  countdownParts,
  parseDate,
  addDays,
  toIso,
} from "../lib/phase.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

let passed = 0;
let failed = 0;
const sections = [];

function section(name, fn) {
  sections.push(name);
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}\n    ${err.message}`);
  }
}

function isSaturday(iso) {
  return parseDate(iso).getUTCDay() === 6;
}

console.log("CSDA 2027 term — check\n");

// §1 — School facts
section("§1 school facts", () => {
  assert.equal(school.name, "Cordillera School of Digital Arts");
  assert.equal(school.enrollmentInbox, "horizonenrollments.csda@gmail.com");
  assert.equal(school.contacts.length, 2);
  const noelle = school.contacts.find((c) => c.name === "Noelle Quitos");
  const jofel = school.contacts.find((c) => c.name === "Jofel Valencia");
  assert.ok(noelle && noelle.tel === "0956 5977 279");
  assert.ok(jofel && jofel.tel === "0925 787 4791");
  // school.phone must be Jofel's number — never Noelle's.
  assert.equal(school.phone, jofel.tel);
  assert.notEqual(school.phone, noelle.tel);
});

// §2 — Term 1 calendar: eight Saturdays
section("§2 Term 1 has eight Saturday sessions", () => {
  const t1 = terms[0];
  assert.equal(t1.sessions.length, 8);
  for (const s of t1.sessions) {
    assert.ok(isSaturday(s.date), `${s.date} is a Saturday`);
  }
  assert.equal(t1.sessions[0].date, "2027-01-09");
  assert.equal(t1.sessions[7].date, "2027-03-06", "session 8 moves to Mar 6");
  assert.ok(!t1.sessions.some((s) => s.date === "2027-02-27"), "Feb 27 break skipped");
  // Session 3 is the refund cutoff.
  assert.equal(t1.sessions[2].date, "2027-01-23");
});

// §3 — Term 2–4 boundaries fall on Saturdays
section("§3 Term 2–4 boundaries are Saturdays", () => {
  for (const term of terms.slice(1)) {
    assert.ok(isSaturday(term.startDate), `${term.name} starts on a Saturday`);
    assert.ok(isSaturday(term.endDate), `${term.name} ends on a Saturday`);
  }
});

// §4 — Published dates and inheritance
section("§4 publication & inheritance", () => {
  assert.equal(terms[0].publishedOn, "2026-11-01");
  assert.equal(terms[0].earlyBirdUntil, "2026-12-15");
  // From Term 2 onward, terms inherit the previous term's closing day.
  assert.equal(effectivePublishedOn(terms[1]), session3Date(terms[0]));
  assert.equal(effectivePublishedOn(terms[1]), "2027-01-23");
  // Early bird runs 15 days from publication when not pinned.
  assert.equal(earlyBirdUntilOf({ publishedOn: "2027-01-23" }), addDays("2027-01-23", 15));
});

// §5 — Enrollment notice window
section("§5 enrollment notice window", () => {
  assert.equal(enrollmentNoticeWindow.from, "2027-01-02");
  assert.equal(enrollmentNoticeWindow.to, "2027-01-08");
});

// §6 — Fee arithmetic
section("§6 fee arithmetic", () => {
  assert.equal(fees.perSession * 8, fees.term, "8 × per-session = term price");
  assert.equal(fees.term * 0.85, fees.earlyBird, "early bird is 15% off");
  assert.equal(fees.term - fees.earlyBird, fees.earlyBirdSave);
  assert.equal(fees.term * 2 * 0.875, fees.combo, "combo is 12.5% off two terms");
  assert.equal(fees.term * 2 - fees.combo, fees.comboSave);
  assert.equal(fees.term * 4 - fees.fullYear, fees.fullYearSave);
  assert.equal(fees.term * 0.9, fees.siblingTermPrice, "sibling 10% off");
  assert.equal(fees.term * 2 * 0.8, fees.legacyTwoTerms, "legacy 20% off two terms");
  assert.equal(fees.term * 4 * 0.8, fees.legacyFourTerms, "legacy 20% off four terms");
  assert.equal(fees.testDrive, 1000);
  assert.equal(fees.testDriveAdminFee, 350);
});

// §7 — Quote engine: single term
section("§7 quote — single term", () => {
  const q = buildQuote({ plan: "term", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.term);
  assert.equal(q.payments.length, 1);
  assert.equal(q.payments[0].amount, fees.term);
});

// §8 — Quote engine: early bird
section("§8 quote — early bird", () => {
  const q = buildQuote({ plan: "earlyBird", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.earlyBird);
  assert.equal(q.savings, fees.earlyBirdSave);
});

// §9 — Quote engine: combo & full-year schedules
section("§9 quote — combo & full-year", () => {
  const combo = buildQuote({ plan: "combo", termId: "term-1", schedule: "full" });
  assert.equal(combo.total, fees.combo);

  const comboSplit = buildQuote({ plan: "combo", termId: "term-1", schedule: "perTerm" });
  assert.equal(comboSplit.payments.length, 2, "two term payments");
  const sum = comboSplit.payments.reduce((a, p) => a + p.amount, 0);
  assert.equal(round2(sum), comboSplit.total, "payment splits add up to the total");
  assert.equal(comboSplit.payments[0].dueOn, "2027-01-09");
  assert.equal(comboSplit.payments[1].dueOn, "2027-03-13");

  const fullYear = buildQuote({ plan: "fullYear", termId: "term-1", schedule: "perTerm" });
  assert.equal(fullYear.payments.length, 4, "four term payments");
  const sum4 = fullYear.payments.reduce((a, p) => a + p.amount, 0);
  assert.equal(round2(sum4), fullYear.total, "full-year splits add up");
});

// §10 — Quote engine: discounts
section("§10 quote — sibling & legacy discounts", () => {
  const sib = buildQuote({ plan: "term", termId: "term-1", schedule: "full", siblings: 1 });
  assert.equal(sib.total, fees.siblingTermPrice);
  assert.equal(sib.discountLabel, "1 sibling · 10% off");

  const legacy = buildQuote({
    plan: "combo",
    termId: "term-1",
    schedule: "full",
    legacyFamily: true,
  });
  assert.equal(legacy.total, round2(fees.combo * 0.8));
  assert.equal(legacy.discountLabel, "Legacy family · 20% off");
});

// §11 — Quote engine: test drive
section("§11 quote — test drive", () => {
  const q = buildQuote({ plan: "testDrive", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.testDrive + fees.testDriveAdminFee);
  assert.equal(q.adminFee, fees.testDriveAdminFee);
});

// §12 — Enrollment clock: phases around key dates
section("§12 enrollment clock phases", () => {
  const t1 = terms[0];
  // Before publication → upcoming, pool open.
  const pre = phaseForTerm(t1, parseDate("2026-10-01"));
  assert.equal(pre.phase, "upcoming");
  assert.equal(pre.poolOpen, true);

  // During early bird → earlyBird.
  const early = phaseForTerm(t1, parseDate("2026-12-01"));
  assert.equal(early.phase, "earlyBird");
  assert.equal(early.earlyBird, true);
  assert.equal(early.enrollable, true);

  // After early bird, before session 3 → open.
  const open = phaseForTerm(t1, parseDate("2026-12-20"));
  assert.equal(open.phase, "open");
  assert.equal(open.earlyBird, false);

  // From session 3 → late.
  const late = phaseForTerm(t1, parseDate("2027-01-23"));
  assert.equal(late.phase, "late");
  assert.equal(late.lateNotice, true);
});

// §13 — Countdown helper
section("§13 countdown helper", () => {
  const far = countdownParts("2027-01-09", parseDate("2027-01-01"));
  assert.equal(far.days, 8);
  assert.equal(far.future, true);
  const past = countdownParts("2027-01-01", parseDate("2027-01-09"));
  assert.equal(past.future, false);
});

// §14 — Bank details: Fees screen text vs data
section("§14 bank details consistency", () => {
  const feesScreen = readFileSync(
    join(__dirname, "..", "components", "screens", "fees.tsx"),
    "utf8",
  );
  assert.ok(feesScreen.includes("payment.bank"), "Fees screen renders the bank");
  assert.ok(feesScreen.includes("payment.accountNumber"), "Fees screen renders the account number");
  assert.ok(feesScreen.includes("payment.accountName"), "Fees screen renders the account name");
  const templates = readFileSync(
    join(__dirname, "..", "lib", "templates.js"),
    "utf8",
  );
  assert.ok(templates.includes("payment.accountNumber"), "emails render the same account number");
  // The rendered values come from data/program.js and must match.
  assert.equal(payment.bank, "Security Bank Corporation");
  assert.equal(payment.accountName, "Cordillera School of Digital Arts, Inc.");
  assert.equal(payment.accountNumber, "0000007820893");
});

// §15 — Plan catalog sanity
section("§15 plan catalog", () => {
  assert.ok(PLANS.length >= 5);
  for (const plan of PLANS) {
    assert.ok(plan.id && plan.label && plan.base > 0);
  }
});

console.log(`\n${passed} sections passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}

/**
 * scripts/check.js — the whole contract, as assertions.
 *
 * Proves the calendar lands on three 14-week terms of Mon/Wed/Fri
 * (42 sessions each), prices still match their arithmetic, payment
 * splits add up, the enrollment clock derives the right phases, and the
 * emails carry the bank details that match the Fees screen.
 *
 * Run: npm run check. If it fails, do not ship.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { terms, fees, school, payment, schedule, enrollmentNoticeWindow } from "../data/program.js";
import { buildQuote, PLANS, round2 } from "../lib/quote.js";
import {
  phaseForTerm,
  earlyBirdUntilOf,
  effectivePublishedOn,
  closingDayOf,
  countdownParts,
  parseDate,
  addDays,
  toIso,
} from "../lib/phase.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

let passed = 0;
let failed = 0;

function section(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}\n    ${err.message}`);
  }
}

function isWeekday(iso, expected) {
  return parseDate(iso).getUTCDay() === expected;
}

console.log("CSDA 2027 term classes — check\n");

// §1 — School facts
section("§1 school facts", () => {
  assert.equal(school.name, "Cordillera School of Digital Arts");
  assert.equal(school.program, "CSDA 2027 Term Classes");
  assert.equal(school.enrollmentInbox, "horizonenrollments.csda@gmail.com");
  assert.equal(school.contacts.length, 2);
  const noelle = school.contacts.find((c) => c.name === "Noelle Quitos");
  const jofel = school.contacts.find((c) => c.name === "Jofel Valencia");
  assert.ok(noelle && noelle.tel === "0956 5977 279");
  assert.ok(jofel && jofel.tel === "0925 787 4791");
  assert.equal(school.phone, jofel.tel);
  assert.notEqual(school.phone, noelle.tel);
});

// §2 — Schedule: Mon/Wed/Fri, three time slots, F2F + Online
section("§2 weekly schedule", () => {
  assert.deepEqual(schedule.days, ["Monday", "Wednesday", "Friday"]);
  assert.equal(schedule.timeSlots.length, 3);
  assert.equal(schedule.format, "Face-to-Face (F2F) + Online");
  assert.equal(schedule.timeSlots[0].label, "9:00 AM – 12:00 NN");
  assert.equal(schedule.timeSlots[1].label, "1:00 – 4:00 PM");
  assert.equal(schedule.timeSlots[2].label, "5:00 – 7:00 PM");
  assert.equal(schedule.timeSlots[0].mode, "F2F");
  assert.equal(schedule.timeSlots[2].mode, "Online");
});

// §3 — Three 14-week terms, each starting on a Monday
section("§3 three 14-week terms", () => {
  assert.equal(terms.length, 3);
  for (const term of terms) {
    assert.equal(term.weeks, 14, `${term.name} is 14 weeks`);
    assert.equal(term.sessions, 42, `${term.name} is 42 sessions (3 days × 14 weeks)`);
    assert.ok(isWeekday(term.startDate, 1), `${term.name} starts on Monday`);
    assert.ok(isWeekday(term.endDate, 5) || isWeekday(term.endDate, 6) || isWeekday(term.endDate, 0),
      `${term.name} ends on a weekend`);
    // Modules sum to the term session count.
    const moduleSum = term.modules.reduce((a, m) => a + m.sessions, 0);
    assert.equal(moduleSum, 42, `${term.name} modules sum to 42 sessions`);
    assert.equal(term.modules.length, 4, `${term.name} has 4 modules`);
  }
  assert.equal(terms[0].startDate, "2027-01-11");
  assert.equal(terms[0].endDate, "2027-04-17");
  assert.equal(terms[1].startDate, "2027-05-03");
  assert.equal(terms[2].startDate, "2027-08-23");
});

// §3b — Term names and the Term 3 capstone
section("§3b term names & capstone", () => {
  assert.equal(terms[0].name, "Character Concept Design to 3D");
  assert.equal(terms[1].name, "Original Content Production and Worldbuilding");
  assert.equal(terms[2].name, "Animation Production: 2D to 3D");
  assert.equal(terms[2].culminatingOutput, "Final Capstone — Original Animated Short");
});

// §4 — Terms are contiguous with 2-week breaks
section("§4 term breaks are ~2 weeks", () => {
  const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
  // Term 1 ends Apr 17, Term 2 starts May 3 → 16-day gap (2-week break).
  assert.equal(daysBetween(terms[0].endDate, terms[1].startDate), 16);
  // Term 2 ends Aug 6, Term 3 starts Aug 23 → 17-day gap (2-week break).
  assert.equal(daysBetween(terms[1].endDate, terms[2].startDate), 17);
});

// §5 — Enrollment windows and inheritance
section("§5 enrollment windows", () => {
  assert.equal(terms[0].enrollmentFrom, "2026-12-01");
  assert.equal(terms[0].enrollmentTo, "2027-01-10");
  assert.equal(terms[1].enrollmentFrom, "2027-04-18");
  assert.equal(terms[1].enrollmentTo, "2027-05-02");
  assert.equal(terms[2].enrollmentFrom, "2027-08-07");
  assert.equal(terms[2].enrollmentTo, "2027-08-22");
  // Term 1 publishedOn is explicit; later terms inherit the previous
  // term's enrollment-open day.
  assert.equal(terms[0].publishedOn, "2026-12-01");
  assert.equal(effectivePublishedOn(terms[1]), terms[0].enrollmentFrom);
  assert.equal(effectivePublishedOn(terms[2]), terms[1].enrollmentFrom);
  // Early bird: pinned for Term 1; 15 days from publication otherwise.
  assert.equal(terms[0].earlyBirdUntil, "2026-12-15");
  assert.equal(earlyBirdUntilOf({ publishedOn: "2027-04-18" }), addDays("2027-04-18", 15));
  assert.equal(closingDayOf(terms[0]), "2027-01-10");
});

// §6 — Enrollment notice window
section("§6 enrollment notice window", () => {
  assert.equal(enrollmentNoticeWindow.from, "2027-01-02");
  assert.equal(enrollmentNoticeWindow.to, "2027-01-08");
});

// §7 — Fee arithmetic
section("§7 fee arithmetic", () => {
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
  // Session counts reflect the 42-session model.
  assert.equal(fees.sessionsPerTerm, 42);
  assert.equal(fees.comboSessions, 84);
  assert.equal(fees.fullYearSessions, 126);
  assert.equal(fees.termCount, 3);
});

// §8 — Quote engine: single term
section("§8 quote — single term", () => {
  const q = buildQuote({ plan: "term", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.term);
  assert.equal(q.sessions, 42);
  assert.equal(q.payments.length, 1);
  assert.equal(q.payments[0].amount, fees.term);
});

// §9 — Quote engine: early bird
section("§9 quote — early bird", () => {
  const q = buildQuote({ plan: "earlyBird", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.earlyBird);
  assert.equal(q.savings, fees.earlyBirdSave);
});

// §10 — Quote engine: combo & full-year schedules
section("§10 quote — combo & full-year", () => {
  const combo = buildQuote({ plan: "combo", termId: "term-1", schedule: "full" });
  assert.equal(combo.total, fees.combo);
  assert.equal(combo.sessions, 84);

  const comboSplit = buildQuote({ plan: "combo", termId: "term-1", schedule: "perTerm" });
  assert.equal(comboSplit.payments.length, 2, "two term payments");
  const sum = comboSplit.payments.reduce((a, p) => a + p.amount, 0);
  assert.equal(round2(sum), comboSplit.total, "payment splits add up to the total");
  assert.equal(comboSplit.payments[0].dueOn, "2027-01-11");
  assert.equal(comboSplit.payments[1].dueOn, "2027-05-03");

  const fullYear = buildQuote({ plan: "fullYear", termId: "term-1", schedule: "perTerm" });
  assert.equal(fullYear.payments.length, 3, "three term payments");
  const sum3 = fullYear.payments.reduce((a, p) => a + p.amount, 0);
  assert.equal(round2(sum3), fullYear.total, "full-year splits add up");
  assert.equal(fullYear.payments[2].dueOn, "2027-08-23");
});

// §11 — Quote engine: discounts
section("§11 quote — sibling & legacy discounts", () => {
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

// §12 — Quote engine: test drive
section("§12 quote — test drive", () => {
  const q = buildQuote({ plan: "testDrive", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.testDrive + fees.testDriveAdminFee);
  assert.equal(q.adminFee, fees.testDriveAdminFee);
});

// §13 — Enrollment clock: phases around key dates
section("§13 enrollment clock phases", () => {
  const t1 = terms[0];
  // Before the window → upcoming, pool open.
  const pre = phaseForTerm(t1, parseDate("2026-11-20"));
  assert.equal(pre.phase, "upcoming");
  assert.equal(pre.poolOpen, true);

  // During early bird → earlyBird.
  const early = phaseForTerm(t1, parseDate("2026-12-10"));
  assert.equal(early.phase, "earlyBird");
  assert.equal(early.earlyBird, true);
  assert.equal(early.enrollable, true);

  // After early bird, before window closes → open.
  const open = phaseForTerm(t1, parseDate("2026-12-20"));
  assert.equal(open.phase, "open");
  assert.equal(open.earlyBird, false);

  // After the term ends → closed.
  const closed = phaseForTerm(t1, parseDate("2027-04-18"));
  assert.equal(closed.phase, "closed");
  assert.equal(closed.enrollable, false);
});

// §14 — Countdown helper
section("§14 countdown helper", () => {
  const far = countdownParts("2027-01-11", parseDate("2027-01-01"));
  assert.equal(far.days, 10);
  assert.equal(far.future, true);
  const past = countdownParts("2027-01-01", parseDate("2027-01-11"));
  assert.equal(past.future, false);
});

// §15 — Bank details: Fees screen text vs data
section("§15 bank details consistency", () => {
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
  assert.equal(payment.bank, "Security Bank Corporation");
  assert.equal(payment.accountName, "Cordillera School of Digital Arts, Inc.");
  assert.equal(payment.accountNumber, "0000007820893");
});

// §16 — Plan catalog sanity
section("§16 plan catalog", () => {
  assert.ok(PLANS.length >= 5);
  for (const plan of PLANS) {
    assert.ok(plan.id && plan.label && plan.base > 0);
  }
});

console.log(`\n${passed} sections passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}

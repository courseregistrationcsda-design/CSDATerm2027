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

import { terms, fees, school, payment, schedule, enrollmentNoticeWindow, faqs, faqCategories } from "../data/program.js";
import { buildQuote, PLANS, round10, MODES, SCHEDULES } from "../lib/quote.js";
import {
  phaseForTerm,
  earlyBirdUntilOf,
  enrollmentOpenOf,
  effectivePublishedOn,
  closingDayOf,
  countdownParts,
  parseDate,
  addDays,
  toIso,
  nextTermStart,
  isEarlyBirdActive,
  activeEarlyBirdTerm,
  nextEarlyBirdWindow,
  weekStartDate,
  termMilestones,
  termSessions,
  formatDateLong,
  isClassDay,
  isHoliday,
} from "../lib/phase.js";
import { campaignAnchors, phases } from "../data/program.js";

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

// §3c — The session calendar fits inside the published term windows
section("§3c session calendar fits the term windows", () => {
  for (const term of terms) {
    const sessions = termSessions(term);
    assert.equal(sessions.length, term.sessions, `${term.name} has ${term.sessions} class days`);
    assert.equal(sessions[0], term.startDate, `${term.name} starts on its first class day`);

    // The last class must fall inside the term's own window. It used to
    // overrun (the walk skipped national holidays but still counted 42
    // sessions, so Term 1 ran on to April 21 while the term was published
    // as ending April 17).
    assert.ok(
      sessions[sessions.length - 1] <= term.endDate,
      `${term.name} ends on or before its published end date ` +
        `(${sessions[sessions.length - 1]} <= ${term.endDate})`,
    );

    // Every module's run of sessions sits inside the term window too.
    let cursor = 0;
    for (const mod of term.modules) {
      const first = sessions[cursor];
      const last = sessions[cursor + mod.sessions - 1];
      assert.ok(first >= term.startDate && last <= term.endDate,
        `${term.name} · ${mod.name} runs inside the term window (${first} – ${last})`);
      cursor += mod.sessions;
    }
    assert.equal(cursor, term.sessions, `${term.name} modules consume every session`);

    // The milestone checkpoints are real class days, and not a national
    // holiday — a payment deadline has to land on a day school is open.
    for (const [label, iso] of Object.entries(termMilestones(term))) {
      assert.ok(isClassDay(parseDate(iso)), `${term.name} ${label} checkpoint is a class day (${iso})`);
      assert.ok(!isHoliday(parseDate(iso)), `${term.name} ${label} checkpoint is not a holiday (${iso})`);
    }
  }
});

// §3d — Dates read the way a parent reads them
section("§3d long date format", () => {
  assert.equal(formatDateLong("2027-02-22"), "February 22, 2027");
  assert.equal(formatDateLong("2027-03-29"), "March 29, 2027");
  assert.equal(formatDateLong("2027-11-08"), "November 8, 2027");
  assert.equal(formatDateLong("2027-04-17"), "April 17, 2027");
  assert.equal(formatDateLong(null), "", "no date renders as nothing");
  // A long date never contains an ISO fragment.
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(formatDateLong("2027-01-11")));
  // The format does not depend on the reader's timezone.
  assert.equal(formatDateLong("2027-02-22"), "February 22, 2027");
});

// §4 — Terms are contiguous with 2-week breaks
section("§4 term breaks are ~2 weeks", () => {
  const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
  // Term 1 ends Apr 17, Term 2 starts May 3 → 16-day gap (2-week break).
  assert.equal(daysBetween(terms[0].endDate, terms[1].startDate), 16);
  // Term 2 ends Aug 6, Term 3 starts Aug 23 → 17-day gap (2-week break).
  assert.equal(daysBetween(terms[1].endDate, terms[2].startDate), 17);
});

// §4b — The roadmap calendar matches the term data
section("§4b roadmap periods match the terms", () => {
  // The roadmap writes each period by hand ("Jan 11 – Apr 17"). It has to
  // agree with the term data, or the timeline and the term screen tell
  // different stories.
  const short = (iso) => {
    const d = parseDate(iso);
    const month = d.toLocaleDateString("en-US", { month: "short" });
    return `${month} ${d.getDate()}`;
  };
  const phaseByName = (name) => phases.find((p) => p.name === name);
  for (const term of terms) {
    const phase = phaseByName(`Term ${term.index}`);
    assert.ok(phase, `the roadmap has a phase for ${term.name}`);
    assert.equal(phase.period, `${short(term.startDate)} – ${short(term.endDate)}`,
      `${term.name} reads "${short(term.startDate)} – ${short(term.endDate)}" on the roadmap`);
  }
  // The breaks run from the day after a term ends to the day before the
  // next one starts.
  const break1 = phaseByName("Term Break 1");
  assert.equal(break1.period,
    `${short(addDays(terms[0].endDate, 1))} – ${short(addDays(terms[1].startDate, -1))}`);
  const break2 = phaseByName("Term Break 2");
  assert.equal(break2.period,
    `${short(addDays(terms[1].endDate, 1))} – ${short(addDays(terms[2].startDate, -1))}`);
});

// §5 — Enrollment windows and inheritance
section("§5 enrollment windows", () => {
  // Rule: a new term activates enrollments 1 week after launch (startDate),
  // and early-bird promos run for the next 10 days from enrollment opening.
  assert.equal(terms[0].enrollmentFrom, "2026-12-01");
  assert.equal(terms[0].enrollmentTo, "2027-04-17");
  assert.equal(terms[1].enrollmentFrom, "2027-05-10");
  assert.equal(terms[1].enrollmentTo, "2027-08-06");
  assert.equal(terms[2].enrollmentFrom, "2027-08-30");
  assert.equal(terms[2].enrollmentTo, "2027-11-27");
  // Term 1 publishedOn is explicit; later terms inherit the previous
  // term's enrollment-open day.
  assert.equal(terms[0].publishedOn, "2026-12-01");
  assert.equal(effectivePublishedOn(terms[1]), terms[0].enrollmentFrom);
  assert.equal(effectivePublishedOn(terms[2]), terms[1].enrollmentFrom);
  // Enrollment opens at the explicit enrollmentFrom window when set;
  // falls back to startDate + 7 otherwise. T1 uses an explicit window
  // (open now); T2/T3 derive from start + 7 (== their enrollmentFrom).
  assert.equal(enrollmentOpenOf(terms[0]), terms[0].enrollmentFrom);
  assert.equal(enrollmentOpenOf(terms[0]), "2026-12-01");
  assert.equal(enrollmentOpenOf(terms[1]), addDays(terms[1].startDate, 7));
  assert.equal(enrollmentOpenOf(terms[1]), "2027-05-10");
  assert.equal(enrollmentOpenOf(terms[2]), "2027-08-30");
  // Term 1 has a published December 27 deadline; later terms retain the
  // default 10-day window from their enrollment-open date.
  assert.equal(terms[0].earlyBirdUntil, "2026-12-27");
  assert.equal(earlyBirdUntilOf(terms[0]), "2026-12-27");
  assert.equal(earlyBirdUntilOf(terms[1]), "2027-05-20");
  assert.equal(earlyBirdUntilOf(terms[2]), "2027-09-09");
  assert.equal(closingDayOf(terms[0]), "2027-04-17");
  assert.equal(isEarlyBirdActive(terms[0], new Date("2026-12-27T23:59:59")), true);
  assert.equal(isEarlyBirdActive(terms[0], new Date("2026-12-28T00:00:00")), false);
});

// §6 — Enrollment notice window
section("§6 enrollment notice window", () => {
  assert.equal(enrollmentNoticeWindow.from, "2027-01-02");
  assert.equal(enrollmentNoticeWindow.to, "2027-01-08");
});

// §7 — Fee arithmetic (base rates, tier discounts, module rates)
section("§7 fee arithmetic", () => {
  const r10 = (n) => Math.round(n / 10) * 10;
  const f2f = fees.termF2F;
  const on = fees.termOnline;

  // Base rates.
  assert.equal(fees.sessionsPerTerm, 42);
  assert.equal(fees.termCount, 3);
  assert.equal(fees.comboSessions, 84);
  assert.equal(fees.fullYearSessions, 126);
  assert.equal(r10(f2f * 1.1), on, "Online base is F2F +10% (rounded to ₱10)");

  // Bundle tiers: price = round10(regularBase × (1 − discount/100)).
  // single — 0% off
  assert.equal(r10(f2f * 1), fees.bundles.single.f2f);
  assert.equal(r10(on * 1), fees.bundles.single.online);
  // barkada — 10% off (1 term)
  assert.equal(r10(f2f * 0.9), fees.bundles.barkada.f2f);
  assert.equal(r10(on * 0.9), fees.bundles.barkada.online);
  assert.equal(f2f - fees.bundles.barkada.f2f, fees.bundles.barkada.save.f2f);
  // combo — 12.5% off (2 terms)
  assert.equal(r10(f2f * 2 * 0.875), fees.bundles.combo.f2f);
  assert.equal(r10(on * 2 * 0.875), fees.bundles.combo.online);
  assert.equal(r10(f2f * 2), fees.bundles.combo.reg.f2f);
  assert.equal(r10(on * 2), fees.bundles.combo.reg.online);
  assert.equal(fees.bundles.combo.reg.f2f - fees.bundles.combo.f2f, fees.bundles.combo.save.f2f);
  // earlyBird — 15% off (1 term)
  assert.equal(r10(f2f * 0.85), fees.bundles.earlyBird.f2f);
  assert.equal(r10(on * 0.85), fees.bundles.earlyBird.online);
  assert.equal(f2f - fees.bundles.earlyBird.f2f, fees.bundles.earlyBird.save.f2f);
  // fullYear — 18% off (3 terms)
  assert.equal(r10(f2f * 3 * 0.82), fees.bundles.fullYear.f2f);
  assert.equal(r10(on * 3 * 0.82), fees.bundles.fullYear.online);
  assert.equal(r10(f2f * 3), fees.bundles.fullYear.reg.f2f);
  assert.equal(r10(on * 3), fees.bundles.fullYear.reg.online);
  assert.equal(fees.bundles.fullYear.reg.f2f - fees.bundles.fullYear.f2f, fees.bundles.fullYear.save.f2f);
  // legacy — 20% off (1 term / full year)
  assert.equal(r10(f2f * 0.8), fees.bundles.legacyTerm.f2f);
  assert.equal(r10(on * 0.8), fees.bundles.legacyTerm.online);
  assert.equal(r10(f2f * 3 * 0.8), fees.bundles.legacyFullYear.f2f);
  assert.equal(r10(on * 3 * 0.8), fees.bundles.legacyFullYear.online);

  // Module rates: F2F = round10(termBase × sessions/42); Online = +10%;
  // promo (2+ modules) = 10% off.
  for (const m of fees.modules) {
    assert.equal(r10(f2f * m.sessions / 42), m.f2f, `module ${m.index} F2F rate`);
    assert.equal(r10(m.f2f * 1.1), m.online, `module ${m.index} Online rate`);
    assert.equal(r10(m.f2f * 0.9), m.f2fPromo, `module ${m.index} F2F promo`);
    assert.equal(r10(m.online * 0.9), m.onlinePromo, `module ${m.index} Online promo`);
  }
  // Modules sum to a full term.
  const moduleSum = fees.modules.reduce((a, m) => a + m.sessions, 0);
  assert.equal(moduleSum, 42, "module session counts sum to 42");

  // Test drive.
  assert.equal(fees.testDrive, 1500);
  assert.equal(fees.testDriveSessions, 3);
  assert.equal(fees.testDriveAttended, 1150);
  assert.equal(fees.testDriveAdminFee, 350);
  assert.equal(fees.testDriveAttended + fees.testDriveAdminFee, fees.testDrive);
});

// §8 — Quote engine: single term (F2F & Online)
section("§8 quote — single term", () => {
  const q = buildQuote({ plan: "single", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.bundles.single.f2f);
  assert.equal(q.mode, "f2f");
  assert.equal(q.sessions, 42);
  assert.equal(q.payments.length, 1);
  assert.equal(q.payments[0].amount, fees.bundles.single.f2f);

  const online = buildQuote({
    plan: "single",
    termId: "term-1",
    schedule: "full",
    mode: "online",
  });
  assert.equal(online.total, fees.bundles.single.online);
  assert.equal(online.mode, "online");
});

// §9 — Quote engine: early bird
section("§9 quote — early bird", () => {
  const q = buildQuote({ plan: "earlyBird", termId: "term-1", schedule: "full" });
  assert.equal(q.total, fees.bundles.earlyBird.f2f);
  assert.equal(q.savings, fees.bundles.earlyBird.save.f2f);
  assert.equal(q.discountLabel, "15% off");
});

// §10 — Quote engine: payment schemes anchored to the term calendar
section("§10 quote — payment schemes", () => {
  const combo = buildQuote({ plan: "combo", termId: "term-1", schedule: "full" });
  assert.equal(combo.total, fees.bundles.combo.f2f);
  assert.equal(combo.sessions, 84);
  assert.equal(combo.payments.length, 1, "full = one payment");
  assert.equal(combo.payments[0].dueOn, "2027-01-11", "full due at term start");

  // half — 2 payments: enrollment + term start
  const comboHalf = buildQuote({ plan: "combo", termId: "term-1", schedule: "half" });
  assert.equal(comboHalf.payments.length, 2, "half = two payments");
  assert.equal(comboHalf.payments[0].dueOn, "at enrollment");
  assert.equal(comboHalf.payments[1].dueOn, "2027-01-11");
  const halfSum = comboHalf.payments.reduce((a, p) => a + p.amount, 0);
  assert.equal(round10(halfSum), comboHalf.total, "half splits add up");

  // installments — 3 payments: 50% down, 30% mid-term, 20% at the end
  const comboInst = buildQuote({ plan: "combo", termId: "term-1", schedule: "installments" });
  assert.equal(comboInst.payments.length, 3, "installments = three payments");
  assert.equal(comboInst.payments[0].dueOn, "at enrollment");
  assert.equal(comboInst.payments[1].dueOn, "2027-06-14", "30% due at week 7 of Term 2");
  assert.equal(comboInst.payments[2].dueOn, "2027-07-19", "20% due at week 12 of Term 2");
  const instSum = comboInst.payments.reduce((a, p) => a + p.amount, 0);
  assert.equal(round10(instSum), comboInst.total, "installments add up");

  // All schedule ids are offered in the wizard.
  assert.ok(SCHEDULES.some((s) => s.id === "full"));
  assert.ok(SCHEDULES.some((s) => s.id === "half"));
  assert.ok(SCHEDULES.some((s) => s.id === "installments"));

  // Online combo uses the Online base.
  const comboOnline = buildQuote({
    plan: "combo",
    termId: "term-1",
    schedule: "full",
    mode: "online",
  });
  assert.equal(comboOnline.total, fees.bundles.combo.online);
});

// §10b — The 3-installment plan: 50% down, 30% mid-term, 20% at the end
section("§10b installment plan — 50 / 30 / 20", () => {
  const q = buildQuote({ plan: "single", termId: "term-1", schedule: "installments" });
  assert.equal(q.payments.length, 3, "three payments");

  // Amounts: 50% down, 30% mid-term, and whatever is left at the end.
  const [down, mid, last] = q.payments;
  assert.equal(down.amount, round10(q.total * 0.5), "50% down");
  assert.equal(mid.amount, round10(q.total * 0.3), "30% mid-term");
  assert.equal(down.amount + mid.amount + last.amount, q.total, "the three payments sum to the total");
  assert.equal(down.dueOn, "at enrollment", "the down payment falls at enrollment");
  assert.equal(down.label, "50% down");
  assert.equal(mid.label, "30% mid-term");
  assert.equal(last.label, "20% final");

  // Dates: week 7 (midterms) and week 12 (final projects) of the term.
  assert.equal(mid.dueOn, "2027-02-22", "30% due at week 7 — the midterms checkpoint");
  assert.equal(last.dueOn, "2027-03-29", "20% due at week 12 — the final-projects checkpoint");
  // Both fall on a Monday, so the due dates are class days.
  assert.ok(isWeekday(mid.dueOn, 1), "the mid-term due date is a Monday");
  assert.ok(isWeekday(last.dueOn, 1), "the final due date is a Monday");
  // The dates are the campaign anchors themselves, not a hand-kept copy:
  // the term screen publishes the same day for "Week 7 — Midterms" and
  // "Week 12 — Final Projects".
  const term1 = terms.find((t) => t.id === "term-1");
  assert.equal(mid.dueOn, weekStartDate(term1, 7), "30% due on the week-7 campaign anchor");
  assert.equal(last.dueOn, weekStartDate(term1, 12), "20% due on the week-12 campaign anchor");
  // A due date must not depend on the reader's timezone.
  assert.equal(
    weekStartDate(term1, 7),
    "2027-02-22",
    "the week-7 anchor is the Monday of that week, everywhere",
  );

  // A multi-term plan is billed across the whole programme, not inside
  // its first term.
  const full = buildQuote({ plan: "fullYear", termId: "term-1", schedule: "installments" });
  assert.equal(full.payments[1].dueOn, "2027-06-14", "30% at week 7 of Term 2");
  assert.equal(full.payments[2].dueOn, "2027-11-08", "20% at week 12 of Term 3");
  assert.equal(
    full.payments.reduce((a, p) => a + p.amount, 0),
    full.total,
    "the full-year installments still sum to the total",
  );
  // Same rule for every term the anchor can land on.
  const term2 = terms.find((t) => t.id === "term-2");
  const term3 = terms.find((t) => t.id === "term-3");
  assert.equal(full.payments[1].dueOn, weekStartDate(term2, 7), "30% on Term 2's week-7 anchor");
  assert.equal(full.payments[2].dueOn, weekStartDate(term3, 12), "20% on Term 3's week-12 anchor");

  // The wizard spells the split out so parents see it before choosing.
  const instLabel = SCHEDULES.find((s) => s.id === "installments").label;
  assert.ok(instLabel.includes("50%") && instLabel.includes("30%") && instLabel.includes("20%"),
    "the 3-part option states the 50/30/20 split");
});

// §11 — Quote engine: barkada & legacy tiers (non-stackable)
section("§11 quote — barkada & legacy tiers", () => {
  const barkada = buildQuote({ plan: "barkada", termId: "term-1", schedule: "full" });
  assert.equal(barkada.total, fees.bundles.barkada.f2f);
  assert.equal(barkada.discountLabel, "10% off");

  const legacyTerm = buildQuote({
    plan: "legacy",
    termId: "term-1",
    schedule: "full",
    legacyScope: "term",
  });
  assert.equal(legacyTerm.total, fees.bundles.legacyTerm.f2f);
  assert.equal(legacyTerm.discountLabel, "20% off");

  const legacyFull = buildQuote({
    plan: "legacy",
    termId: "term-1",
    schedule: "full",
    legacyScope: "fullYear",
  });
  assert.equal(legacyFull.total, fees.bundles.legacyFullYear.f2f);
  assert.equal(legacyFull.payments.length, 1, "legacy full-year full = one payment");
});

// §12 — Quote engine: individual modules & test drive
section("§12 quote — modules & test drive", () => {
  // One module — no promo.
  const m1 = buildQuote({ plan: "modules", termId: "term-1", schedule: "full", moduleIds: [1] });
  assert.equal(m1.total, fees.modules[0].f2f);
  assert.equal(m1.sessions, 7);
  assert.equal(m1.savings, 0, "single module has no promo");

  // Two modules — 10% promo applies.
  const m1m2 = buildQuote({
    plan: "modules",
    termId: "term-1",
    schedule: "full",
    moduleIds: [1, 2],
  });
  assert.equal(m1m2.total, fees.modules[0].f2fPromo + fees.modules[1].f2fPromo);
  assert.equal(m1m2.sessions, 17);
  assert.equal(m1m2.savings > 0, true, "2+ modules trigger the 10% promo");

  // Online module pricing.
  const m1Online = buildQuote({
    plan: "modules",
    termId: "term-1",
    schedule: "full",
    mode: "online",
    moduleIds: [1],
  });
  assert.equal(m1Online.total, fees.modules[0].online);

  // Test drive.
  const td = buildQuote({ plan: "testDrive", termId: "term-1", schedule: "full" });
  assert.equal(td.total, fees.testDrive);
  assert.equal(td.adminFee, fees.testDriveAdminFee);
  assert.equal(td.sessions, fees.testDriveSessions);
});

// §13 — Enrollment clock: phases around key dates
section("§13 enrollment clock phases", () => {
  const t1 = terms[0];
  // Before the window → upcoming, pool open.
  const pre = phaseForTerm(t1, parseDate("2026-11-20"));
  assert.equal(pre.phase, "upcoming");
  assert.equal(pre.poolOpen, true);

  // During early bird → earlyBird (enrollment opened 2026-12-01, promo runs 10d).
  const early = phaseForTerm(t1, parseDate("2026-12-05"));
  assert.equal(early.phase, "earlyBird");
  assert.equal(early.earlyBird, true);
  assert.equal(early.enrollable, true);

  // After early bird, before window closes → open.
  const open = phaseForTerm(t1, parseDate("2027-02-01"));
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

// §15b — Email anti-spam: RFC 7962 List-Unsubscribe on every send path
section("§15b email anti-spam headers", () => {
  const emailSrc = readFileSync(join(__dirname, "..", "lib", "email.js"), "utf8");
  assert.ok(
    /"List-Unsubscribe":\s*`<mailto:\$\{SCHOOL_EMAIL\}>`/.test(emailSrc),
    "sendMail attaches List-Unsubscribe pointing at the school inbox",
  );
  assert.ok(
    /"List-Unsubscribe-Post":\s*"List-Unsubscribe=One-Click"/.test(emailSrc),
    "sendMail attaches List-Unsubscribe-Post",
  );
  // Both transports receive the headers — Resend JSON body and nodemailer.
  assert.ok(
    /body:\s*JSON\.stringify\(\{[\s\S]*?headers,\s*\}\)/.test(emailSrc),
    "Resend payload includes the headers",
  );
  assert.ok(
    /transport\.sendMail\(\{[\s\S]*?headers\s*\}\)/.test(emailSrc),
    "nodemailer sendMail includes the headers",
  );
});

// §16 — Plan catalog & mode sanity
section("§16 plan catalog", () => {
  const ids = ["single", "barkada", "combo", "earlyBird", "fullYear", "legacy", "modules", "testDrive"];
  assert.equal(PLANS.length, ids.length, "eight plans in the catalog");
  for (const plan of PLANS) {
    assert.ok(plan.id && plan.label && plan.subtitle);
    assert.ok(ids.includes(plan.id), `${plan.id} is a known plan`);
  }
  assert.equal(MODES.length, 2, "F2F and Online modes");
  assert.deepEqual(MODES.map((m) => m.id), ["f2f", "online"]);
});

// §17 — FAQ content
section("§17 faq content", () => {
  assert.equal(faqs.length, 13, "thirteen FAQ entries");
  assert.equal(faqCategories.length, 5, "five FAQ categories");
  // Every FAQ has a category, question and answer.
  for (const faq of faqs) {
    assert.ok(faq.category, "FAQ has a category");
    assert.ok(faqCategories.includes(faq.category), `${faq.category} is a known category`);
    assert.ok(faq.q && faq.q.length > 5, "FAQ has a question");
    assert.ok(faq.a && faq.a.length > 10, "FAQ has an answer");
  }
  // No placeholder text remains.
  const allText = faqs.map((f) => `${f.q} ${f.a}`).join(" ");
  assert.ok(!allText.includes("TBC"), "no TBC placeholders remain");
  assert.ok(!allText.includes("to be confirmed"), "no placeholder questions remain");
  // Key facts from the FAQ appear in the data.
  assert.ok(allText.includes("₱25,270"), "FAQ lists the F2F base rate");
  assert.ok(allText.includes("₱27,800"), "FAQ lists the Online base rate");
  assert.ok(allText.includes("₱1,500"), "FAQ lists the test drive price");
  assert.ok(allText.includes("₱601.67"), "FAQ lists the per-session F2F rate");
});

// §18 — Landing countdown & early-bird CTA helpers
section("§18 landing countdown & early-bird CTA", () => {
  const t1 = terms[0];
  const t2 = terms[1];
  const t3 = terms[2];

  // nextTermStart returns the soonest future term (by start date).
  assert.equal(nextTermStart(parseDate("2026-12-01"))?.startDate, t1.startDate);
  assert.equal(nextTermStart(parseDate("2027-01-11"))?.startDate, t2.startDate);
  assert.equal(nextTermStart(parseDate("2027-12-01")), null, "no future terms after year end");

  // Term 1's early bird remains active through its published deadline.
  assert.equal(isEarlyBirdActive(t1, parseDate("2026-12-05")), true);
  assert.equal(isEarlyBirdActive(t1, parseDate("2026-12-27")), true, "last day of window");
  assert.equal(isEarlyBirdActive(t1, parseDate("2026-12-28")), false, "after window closes");
  assert.equal(isEarlyBirdActive(t1, parseDate("2026-11-25")), false, "before window opens");

  // activeEarlyBirdTerm picks the live one.
  assert.equal(activeEarlyBirdTerm(parseDate("2026-12-05")), t1);
  assert.equal(activeEarlyBirdTerm(parseDate("2026-11-25")), null, "no active window before T1 enrollment");
  assert.equal(activeEarlyBirdTerm(parseDate("2026-12-28")), null);

  // nextEarlyBirdWindow points at the upcoming window when none is live.
  const win = nextEarlyBirdWindow(parseDate("2026-11-25"));
  assert.equal(win.term.id, t1.id);
  assert.equal(win.opensOn, t1.enrollmentFrom);
  assert.equal(win.closesOn, earlyBirdUntilOf(t1));
});

// §19 — Campaign anchors & calendar phases are finalized
section("§19 campaign anchors & calendar content", () => {
  assert.ok(campaignAnchors.length >= 3, "at least three campaign anchors");
  for (const anchor of campaignAnchors) {
    assert.ok(anchor.id && anchor.label, "anchor has id and label");
    assert.ok(anchor.note && anchor.note.length > 10, "anchor has a note");
    // Finalized wording — no internal campaign-note phrasing remains.
    assert.ok(!anchor.note.includes("enrollees"), "anchor note is finalized");
    assert.ok(!anchor.note.includes("Tease"), "no internal tease wording");
    assert.ok(!anchor.note.includes("campaign"), "no campaign wording in anchors");
  }

  // Calendar phases: finalized milestones, no promo-push language.
  assert.ok(phases.length >= 6, "at least six calendar phases");
  for (const phase of phases) {
    assert.ok(phase.name && phase.period && phase.activity && phase.milestone);
    assert.ok(!phase.milestone.includes("push"), "milestone is finalized, not a promo push");
    assert.ok(!phase.milestone.includes("launch"), "milestone is finalized, not a launch note");
  }
});

// §20 — The in-app "Check email" preview mirrors the family email the
// server actually sends (lib/templates.js → familyEmail).
section("§20 confirmation email preview mirrors the sent email", () => {
  const indexHtml = readFileSync(join(__dirname, "..", "index.html"), "utf8");
  const templates = readFileSync(join(__dirname, "..", "lib", "templates.js"), "utf8");
  const emailLib = readFileSync(join(__dirname, "..", "lib", "email.js"), "utf8");

  // The preview is built from the same quote the server quotes with.
  assert.ok(
    /function familyEmailHtml\(r\)/.test(indexHtml),
    "the preview has its own family-email builder",
  );
  assert.ok(
    /buildQuote\(\{plan:e\.plan,mode:e\.mode,termId:e\.termId,schedule:e\.schedule/.test(indexHtml),
    "the preview quotes with the same plan/mode/term/schedule",
  );

  // Next steps: the client list and the server list must be the same words.
  const serverSteps = [...templates.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1].trim());
  assert.ok(serverSteps.length >= 4, "the server email carries its next-steps list");
  for (const step of serverSteps) {
    assert.ok(
      indexHtml.includes(step),
      `the preview repeats the server's next step — "${step}"`,
    );
  }

  // Structure: reference, what you picked, payment schedule, total, perk.
  for (const marker of [
    "Reference number:",
    "What you picked",
    "Payment schedule",
    "Total:",
    "Value-added perk",
  ]) {
    assert.ok(indexHtml.includes(marker), `the preview renders "${marker}"`);
    assert.ok(templates.includes(marker), `the sent email renders "${marker}"`);
  }

  // Bank details stay in the email only — never in the app preview.
  const previewFn = indexHtml.slice(
    indexHtml.indexOf("function familyEmailHtml(r)"),
    indexHtml.indexOf("function enrollmentSubject(r)"),
  );
  assert.ok(
    !/PAYMENT\.accountNumber/.test(previewFn) && !/Security Bank/.test(previewFn),
    "the preview never exposes the bank account number",
  );
  assert.ok(
    /CSDA never shows them on the app/.test(previewFn),
    "the preview says where the bank details are",
  );

  // The reply action must target the school inbox, not the recipient — and
  // it must be the inbox the mail was actually sent with.
  assert.ok(
    /function replyHref\(r\)/.test(indexHtml) &&
      /const inbox=meta\.replyTo\|\|SCHOOL\.enrollmentInbox/.test(indexHtml) &&
      /return "mailto:"\+inbox/.test(indexHtml),
    "the reply link addresses the school enrollment inbox",
  );
  assert.ok(
    !/mailto:"\+recip/.test(indexHtml),
    "no mailto still addresses the recipient directly",
  );

  // The server tells the client which subject/sender/reply-to it used, so
  // the preview cannot drift from the email that was actually sent.
  const enrollApi = readFileSync(join(__dirname, "..", "api", "enroll.js"), "utf8");
  for (const field of ["subject", "fromName", "fromAddress", "replyTo", "title", "pool"]) {
    assert.ok(
      enrollApi.includes(`${field}: `) && indexHtml.includes(`meta.${field}`),
      `the server returns and the client reads the email's ${field}`,
    );
  }
  assert.ok(
    /mailIdentity\(\)/.test(enrollApi) && /mailIdentity\(\)/.test(emailLib),
    "the reply-to and From come from the configured mail identity",
  );

  // One subject builder, shared by the handler, the Next.js route and the
  // preview — so all three always agree.
  assert.ok(
    /export function enrollmentSubject/.test(templates),
    "the subject line has a single builder",
  );
  assert.ok(
    /enrollmentSubject\(\{ student, planLabel: quote\.planLabel, pool \}\)/.test(enrollApi),
    "the serverless handler uses the shared subject builder",
  );
  const nextRoute = readFileSync(join(__dirname, "..", "app", "api", "enroll", "route.ts"), "utf8");
  assert.ok(
    /enrollmentSubject\(\{ student, planLabel: quote\.planLabel, pool \}\)/.test(nextRoute),
    "the Next.js route uses the shared subject builder",
  );

  // Pool mode: the family email and the preview must agree on the wording
  // and on how the opening date is formatted.
  assert.ok(
    /Your \$\{pool \? "pool request" : "enrollment request"\}/.test(templates),
    "the family email greets a pool request as a pool request",
  );
  assert.ok(
    /Your \$\{pool\?"pool request":"enrollment request"\}/.test(indexHtml),
    "the preview greets a pool request as a pool request",
  );
  assert.ok(
    /formatPoolDate\(pool\)/.test(templates) && /formatPoolDate\(pool\)/.test(indexHtml),
    "the pool opening date is formatted the same way in the email and the preview",
  );
  assert.ok(
    /export function formatPoolDate/.test(templates),
    "the pool date formatter is shared",
  );

  // A payment with no due date reads "on enrollment" in both.
  assert.ok(
    /"on enrollment"/.test(templates) && /"on enrollment"/.test(indexHtml),
    "a payment without a due date reads 'on enrollment' in both",
  );

  // An email that was never sent must not read as delivered.
  assert.ok(
    /r\.mailSent!==false/.test(indexHtml) && /Preview email/.test(indexHtml),
    "an unsent email is labelled as a preview, not as delivered",
  );
});

console.log(`\n${passed} sections passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}

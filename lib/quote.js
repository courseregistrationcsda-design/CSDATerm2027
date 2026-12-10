/**
 * lib/quote.js — the fee engine.
 *
 * Pure functions, no side effects. Runs in the browser (live quote in the
 * wizard) AND on the server (POST /api/enroll rebuilds the quote here from
 * the submitted choices, so the price in the email cannot be forged by
 * editing the page).
 *
 * Pricing model (CSDA 2027 Term Classes):
 *   - Base rate per 42-session term: ₱25,270 (F2F) / ₱27,800 (Online, +10%).
 *   - Bundle tiers are NON-STACKABLE — pick one. Each tier applies its own
 *     discount to the regular base.
 *   - Individual module rates are identical across all 3 terms; a 10% promo
 *     applies when 2+ modules are taken.
 *   - Prices round to the nearest ₱10 (round10).
 */

import { fees, terms } from "../data/program.js";
import { addDays, parseDate } from "./phase.js";

/** Plan catalog — every plan a parent can pick in the wizard. */
export const PLANS = [
  {
    id: "single",
    label: "Single Term",
    subtitle: "Regular rate · 42 sessions",
    termsCovered: 1,
    sessions: fees.sessionsPerTerm,
    discount: 0,
  },
  {
    id: "barkada",
    label: "Barkada / Sibling",
    subtitle: "10% off · per head",
    termsCovered: 1,
    sessions: fees.sessionsPerTerm,
    discount: 10,
  },
  {
    id: "combo",
    label: "2-Term Combo",
    subtitle: "12.5% off · 84 sessions",
    termsCovered: 2,
    sessions: fees.comboSessions,
    discount: 12.5,
  },
  {
    id: "earlyBird",
    label: "Early Bird Term 1",
    subtitle: "15% off · ends 15 days before term start",
    termsCovered: 1,
    sessions: fees.sessionsPerTerm,
    discount: 15,
  },
  {
    id: "fullYear",
    label: "Full-Year 3-Term",
    subtitle: "18% off · 126 sessions",
    termsCovered: 3,
    sessions: fees.fullYearSessions,
    discount: 18,
  },
  {
    id: "legacy",
    label: "CSDA Legacy",
    subtitle: "20% off · alumni / past workshoppers",
    termsCovered: 0, // scope-dependent (1 term or full year)
    sessions: 0,
    discount: 20,
  },
  {
    id: "modules",
    label: "Individual Modules",
    subtitle: "Pick specific skill modules",
    termsCovered: 0,
    sessions: 0,
    discount: 0,
  },
  {
    id: "testDrive",
    label: "Test Drive",
    subtitle: "Week 1 · 3 online sessions",
    termsCovered: 0,
    sessions: fees.testDriveSessions,
    discount: 0,
  },
];

export const getPlan = (id) => PLANS.find((plan) => plan.id === id);

/** Delivery-mode options. */
export const MODES = [
  { id: "f2f", label: "Face-to-Face (F2F)" },
  { id: "online", label: "Online / After-Office (+10%)" },
];

/** Payment schedules offered in the wizard. */
export const SCHEDULES = [
  { id: "full", label: "Pay in full" },
  { id: "half", label: "Pay half — 50% now, 50% at term start" },
  { id: "installments", label: "Pay in 3 — 50% down, 30% mid-term, 20% at the end" },
];

/** Friendly labels for each schedule id. */
export const PAYMENT_SCHEMES = {
  full: "Pay in full",
  half: "Pay half — 50% now, 50% at term start",
  installments: "Pay in 3 — 50% down, 30% mid-term, 20% at the end",
};

/**
 * The 3-installment plan: how much of the total falls at each point.
 * The final installment takes whatever is left, so the three payments
 * always sum to the total exactly.
 */
export const INSTALLMENT_SPLIT = { down: 50, mid: 30, final: 20 };

/**
 * Which week of the term each installment falls in. Week 7 is the
 * midterms checkpoint and week 12 the final-projects checkpoint — the
 * same two anchors the calendar publishes — and both land on a Monday,
 * so the due dates are class days.
 */
export const INSTALLMENT_WEEKS = { mid: 7, final: 12 };

/** The Monday of the given 1-based week of a term. */
export function weekDate(term, week) {
  if (!term || !term.startDate) return null;
  return addDays(term.startDate, (week - 1) * 7);
}

/**
 * The terms a plan covers: the first covered term, the last one, and
 * the list between them. A plan that starts at Term 2 and covers two
 * terms runs Term 2 → Term 3.
 */
function coveredSpan(term, termsCovered) {
  if (!term) return { first: null, last: null, list: [] };
  const idx = terms.findIndex((t) => t.id === term.id);
  if (idx < 0) return { first: term, last: term, list: [term] };
  const count = Math.max(1, termsCovered || 1);
  const list = terms.slice(idx, idx + count);
  return { first: list[0] || term, last: list[list.length - 1] || term, list };
}

/**
 * The term that holds the midpoint of the covered programme — the term
 * whose midterms checkpoint the 30% installment lands on. When the
 * midpoint falls in a break between terms, it is the term that follows.
 */
function midTermOf(span) {
  const { first, last, list } = span;
  if (!first || !last) return null;
  const days = Math.round((parseDate(last.endDate) - parseDate(first.startDate)) / 86400000);
  const midIso = addDays(first.startDate, Math.floor(days / 2));
  return list.find((t) => t.endDate >= midIso) || last;
}

/** Round to nearest ₱10. */
function round10Local(n) {
  return Math.round(n / 10) * 10;
}

/**
 * Build the list of payments for a schedule, anchored to the term's
 * calendar dates.
 *
 * - "full"          → 1 payment, due at term start.
 * - "half"          → 2 payments: 50% at enrollment, 50% at term start.
 * - "installments"  → 3 payments: 50% down at enrollment, 30% at the
 *                     midterms checkpoint (week 7), and the remaining 20%
 *                     at the final-projects checkpoint (week 12).
 *
 * The installment dates follow the whole covered programme, so a
 * multi-term plan is not asked for its last payment in Term 1: the 30%
 * falls at week 7 of the term holding the programme's midpoint, and the
 * final 20% at week 12 of the last term it covers.
 *
 * Amounts round to the nearest ₱10; the final installment absorbs any
 * rounding remainder so the payments always sum exactly to `planTotal`.
 *
 * `dueOn` is "at enrollment" for the enrollment-time payment, and an ISO
 * date for the rest.
 */
export function paymentSchedule(planTotal, schedule, term, termsCovered = 1) {
  const total = round10Local(planTotal);
  const start = term && term.startDate ? term.startDate : null;
  if (schedule === "half") {
    const a = round10Local(total / 2);
    const b = total - a;
    return [
      { label: "50% deposit", amount: a, dueOn: "at enrollment" },
      { label: "50% balance", amount: b, dueOn: start },
    ];
  }
  if (schedule === "installments") {
    const down = round10Local((total * INSTALLMENT_SPLIT.down) / 100);
    const mid = round10Local((total * INSTALLMENT_SPLIT.mid) / 100);
    const rest = total - down - mid;
    const span = coveredSpan(term, termsCovered);
    return [
      { label: "50% down", amount: down, dueOn: "at enrollment" },
      {
        label: "30% mid-term",
        amount: mid,
        dueOn: weekDate(midTermOf(span), INSTALLMENT_WEEKS.mid),
      },
      {
        label: "20% final",
        amount: rest,
        dueOn: weekDate(span.last, INSTALLMENT_WEEKS.final),
      },
    ];
  }
  // full (default)
  return [{ label: "Full payment", amount: total, dueOn: start }];
}

/** Round to the nearest ₱10 without floating-point drift. */
export function round10(n) {
  return Math.round(n / 10) * 10;
}

/** Round to 2 decimals without floating-point drift. */
export function round2(n) {
  return Math.round(n * 100) / 100;
}

/** The regular (undiscounted) base rate for a delivery mode. */
function baseRate(mode) {
  return mode === "online" ? fees.termOnline : fees.termF2F;
}

/** Regular total (before tier discount) for a bundle plan. */
function regularBase(plan, mode, legacyScope) {
  const rate = baseRate(mode);
  if (plan === "legacy") {
    return legacyScope === "fullYear" ? round10(rate * 3) : round10(rate * 1);
  }
  const planDef = getPlan(plan);
  return round10(rate * planDef.termsCovered);
}

/**
 * Build the full quote for a set of choices.
 *
 * @param {object} choices
 * @param {string} choices.plan          plan id from PLANS
 * @param {string} [choices.mode]        delivery mode: "f2f" | "online"
 * @param {string} choices.termId        first term the plan covers
 * @param {string} choices.schedule      schedule id from SCHEDULES
 * @param {number[]} [choices.moduleIds] module indices (1-based) for the
 *                                       "modules" plan
 * @param {string} [choices.legacyScope] "term" | "fullYear" (legacy plan)
 * @returns quote object: lines, total, savings, schedule, due dates
 */
export function buildQuote({
  plan,
  mode = "f2f",
  termId,
  schedule,
  moduleIds = [],
  legacyScope = "term",
}) {
  const planDef = getPlan(plan);
  if (!planDef) throw new Error(`Unknown plan: ${plan}`);
  if (!["f2f", "online"].includes(mode)) throw new Error(`Unknown mode: ${mode}`);

  const term = termId ? terms.find((t) => t.id === termId) : null;
  if (termId && !term) throw new Error(`Unknown term: ${termId}`);

  // --- resolve base, savings, sessions, terms covered ------------------
  let planTotal; // price the enrollee pays
  let regularTotal; // undiscounted reference price
  let planSavings;
  let sessions;
  let termsCovered;

  if (plan === "modules") {
    if (!Array.isArray(moduleIds) || moduleIds.length === 0) {
      throw new Error("Select at least one module");
    }
    for (const idx of moduleIds) {
      if (!Number.isInteger(idx) || idx < 1 || idx > fees.modules.length) {
        throw new Error(`Unknown module: ${idx}`);
      }
    }
    const promo = moduleIds.length >= 2;
    regularTotal = moduleIds.reduce((sum, idx) => {
      const m = fees.modules[idx - 1];
      return sum + (mode === "online" ? m.online : m.f2f);
    }, 0);
    planTotal = moduleIds.reduce((sum, idx) => {
      const m = fees.modules[idx - 1];
      const price =
        promo && mode === "online"
          ? m.onlinePromo
          : promo
            ? m.f2fPromo
            : mode === "online"
              ? m.online
              : m.f2f;
      return sum + price;
    }, 0);
    planSavings = regularTotal - planTotal;
    sessions = moduleIds.reduce((s, idx) => s + fees.modules[idx - 1].sessions, 0);
    termsCovered = 0;
  } else if (plan === "testDrive") {
    planTotal = fees.testDrive;
    regularTotal = fees.testDrive;
    planSavings = 0;
    sessions = fees.testDriveSessions;
    termsCovered = 0;
  } else {
    regularTotal = regularBase(plan, mode, legacyScope);
    const discount = planDef.discount;
    planTotal = round10(regularTotal * (1 - discount / 100));
    planSavings = regularTotal - planTotal;
    sessions = planDef.sessions;
    termsCovered =
      plan === "legacy"
        ? legacyScope === "fullYear"
          ? 3
          : 1
        : planDef.termsCovered;
  }

  const adminFee = plan === "testDrive" ? fees.testDriveAdminFee : 0;

  // --- schedule ----------------------------------------------------------
  // Payments are anchored to the term's calendar dates via paymentSchedule:
  // full → 1 payment at term start; half → 2 (enrollment + term start);
  // installments → 3 (50% down, 30% mid-term, 20% at the end).
  // `termsCovered` tells the engine how many terms the plan spans, so the
  // installment dates follow the whole programme and not just term 1.
  const payments = paymentSchedule(planTotal, schedule, term, termsCovered);

  // --- lines ------------------------------------------------------------
  const lines = [];
  if (plan === "testDrive") {
    lines.push({ label: `Test drive — ${fees.testDriveSessions} sessions`, amount: fees.testDriveAttended });
    lines.push({ label: "Admin fee", amount: fees.testDriveAdminFee });
  } else {
    lines.push({ label: planDef.label, amount: round10(planTotal) });
    if (planSavings > 0) {
      lines.push({
        label: `${planDef.discount}% off`,
        amount: -round10(planSavings),
      });
    }
  }

  return {
    plan: planDef.id,
    planLabel: planDef.label,
    planSubtitle: planDef.subtitle,
    mode,
    modeLabel: mode === "online" ? "Online / After-Office" : "Face-to-Face",
    termId,
    termName: term ? term.name : null,
    schedule,
    sessions,
    lines,
    regularTotal: round10(regularTotal),
    planTotal: round10(planTotal),
    discountAmount: round10(planSavings),
    discountLabel: planSavings > 0 ? `${planDef.discount}% off` : null,
    adminFee,
    total: round10(planTotal),
    savings: round10(planSavings),
    payments,
  };
}

/** Format a PHP amount for display. */
export function php(n) {
  return `₱${Math.round(n).toLocaleString("en-US")}`;
}

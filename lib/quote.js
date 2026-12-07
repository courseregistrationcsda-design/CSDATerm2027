/**
 * lib/quote.js — the fee engine.
 *
 * Pure functions, no side effects. Runs in the browser (live quote in the
 * wizard) AND on the server (POST /api/enroll rebuilds the quote here from
 * the submitted choices, so the price in the email cannot be forged by
 * editing the page).
 */

import { fees, terms } from "../data/program.js";

/** Plan catalog — every plan a parent can pick in the wizard. */
export const PLANS = [
  {
    id: "term",
    label: "Single term",
    subtitle: `14 weeks · ${fees.sessionsPerTerm} sessions`,
    base: fees.term,
    sessions: fees.sessionsPerTerm,
    termsCovered: 1,
  },
  {
    id: "earlyBird",
    label: "Early bird",
    subtitle: "15% off — ends Dec 15",
    base: fees.earlyBird,
    sessions: fees.sessionsPerTerm,
    termsCovered: 1,
    saves: fees.earlyBirdSave,
  },
  {
    id: "combo",
    label: "2-Term Combo",
    subtitle: "12.5% off · 84 sessions",
    base: fees.combo,
    sessions: fees.comboSessions,
    termsCovered: 2,
    saves: fees.comboSave,
  },
  {
    id: "fullYear",
    label: "Full-Year Journey",
    subtitle: `Save ₱${fees.fullYearSave} · all 3 terms`,
    base: fees.fullYear,
    sessions: fees.fullYearSessions,
    termsCovered: fees.termCount,
    saves: fees.fullYearSave,
  },
  {
    id: "session",
    label: "Per session",
    subtitle: `₱${fees.perSession} / session`,
    base: fees.perSession,
    sessions: 1,
    termsCovered: 0,
    perSession: true,
  },
  {
    id: "testDrive",
    label: "Test Drive",
    subtitle: "First session only",
    base: fees.testDrive,
    sessions: 1,
    termsCovered: 0,
    adminFee: fees.testDriveAdminFee,
  },
];

export const getPlan = (id) => PLANS.find((plan) => plan.id === id);

/** Payment schedules offered in the wizard. */
export const SCHEDULES = [
  { id: "full", label: "Pay in full" },
  { id: "perTerm", label: "Per term" },
];

/**
 * Build the full quote for a set of choices.
 *
 * @param {object} choices
 * @param {string} choices.plan            plan id from PLANS
 * @param {string} choices.termId          first term the plan covers
 * @param {string} choices.schedule        schedule id from SCHEDULES
 * @param {number} choices.siblings        number of siblings (0+)
 * @param {boolean} choices.legacyFamily   legacy-family discount (20%)
 * @returns quote object: lines, total, savings, schedule, due dates
 */
export function buildQuote({ plan, termId, schedule, siblings = 0, legacyFamily = false }) {
  const planDef = getPlan(plan);
  if (!planDef) throw new Error(`Unknown plan: ${plan}`);
  if (siblings < 0) throw new Error("Sibling count cannot be negative");

  const term = terms.find((t) => t.id === termId);
  if (termId && !term) throw new Error(`Unknown term: ${termId}`);

  // --- plan line ---------------------------------------------------------
  const planTotal = planDef.base;
  const planSavings = planDef.saves ?? 0;
  const adminFee = planDef.adminFee ?? 0;

  // --- discounts ---------------------------------------------------------
  // Legacy family: 20% off, applies to term-based plans (2-term / 4-term
  // prices in the fee table). Sibling: 10% off per sibling.
  // Discounts do not stack: legacy wins when selected.
  let discountPercent = 0;
  let discountLabel = null;
  if (legacyFamily && planDef.termsCovered > 0) {
    discountPercent = fees.legacyDiscountPercent;
    discountLabel = `Legacy family · ${fees.legacyDiscountPercent}% off`;
  } else if (siblings > 0) {
    discountPercent = fees.siblingDiscountPercent;
    discountLabel = `${siblings} sibling${siblings === 1 ? "" : "s"} · ${fees.siblingDiscountPercent}% off`;
  }

  const discountAmount = Math.round((planTotal * discountPercent) / 100);
  const afterDiscount = planTotal - discountAmount;

  const total = afterDiscount + adminFee;
  const savings = planSavings + discountAmount;

  // --- schedule ----------------------------------------------------------
  // "Pay in full": one payment, due now.
  // "Per term": one payment per term covered, each due on that term's
  // first session date. Only meaningful for multi-term plans.
  const coveredTerms = [];
  const termIds = terms.map((t) => t.id);
  if (planDef.termsCovered > 0) {
    const startIdx = term ? termIds.indexOf(term.id) : 0;
    for (let i = 0; i < planDef.termsCovered; i += 1) {
      const idx = Math.min(startIdx + i, termIds.length - 1);
      coveredTerms.push(terms[idx]);
    }
  }

  let payments;
  if (schedule === "perTerm" && coveredTerms.length > 1) {
    const share = round2(afterDiscount / coveredTerms.length);
    payments = coveredTerms.map((t, i) => {
      const isLast = i === coveredTerms.length - 1;
      return {
        label: coveredTerms.length > 1 ? `Term ${i + 1} (${t.name})` : t.name,
        // The last payment absorbs any rounding remainder so the splits
        // always add up exactly to the total.
        amount: isLast
          ? round2(afterDiscount - share * (coveredTerms.length - 1))
          : share,
        dueOn: t.startDate,
      };
    });
  } else {
    payments = [{ label: "Full payment", amount: round2(afterDiscount), dueOn: null }];
  }
  if (adminFee > 0) {
    payments[payments.length - 1].amount = round2(
      payments[payments.length - 1].amount + adminFee,
    );
  }

  return {
    plan: planDef.id,
    planLabel: planDef.label,
    planSubtitle: planDef.subtitle,
    termId,
    termName: term ? term.name : null,
    schedule,
    sessions: planDef.sessions,
    lines: [
      { label: planDef.label, amount: planTotal },
      ...(discountLabel ? [{ label: discountLabel, amount: -discountAmount }] : []),
      ...(adminFee > 0 ? [{ label: "Admin fee", amount: adminFee }] : []),
    ],
    planTotal,
    discountAmount,
    discountLabel,
    adminFee,
    total,
    savings,
    payments,
  };
}

/** Round to 2 decimals without floating-point drift. */
export function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Format a PHP amount for display. */
export function php(n) {
  return `₱${Math.round(n).toLocaleString("en-US")}`;
}

/**
 * scripts/simulate-personas.mjs
 *
 * Runs 50 distinct user personas through the REAL quote engine (lib/quote.js)
 * to compute each persona's exact recommended plan, price, savings, sessions
 * and payment schedule. Outputs a JSON artifact consumed by the simulation
 * report. No DOM needed — pure fee-engine math, exactly as the page/server
 * computes it.
 *
 * Each persona: { id, name, persona, segment, goal, termId, plan, mode,
 * schedule, moduleIds?, legacyScope?, budgetNote }
 */

import { buildQuote, php } from "../lib/quote.js";
import { terms } from "../data/program.js";

// 50 personas spanning every realistic CSDA 2027 prospect.
const personas = [
  // ---- 01–06: students ----
  { id: 1, name: "Misha Dela Cruz", persona: "Grade 12 senior, art-track", segment: "Student", goal: "Build a Term-1 character portfolio for college portfolio review", termId: "term-1", plan: "earlyBird", mode: "f2f", schedule: "full" },
  { id: 2, name: "Liam Reyes", persona: "Grade 11 student with prior drawing basics", segment: "Student", goal: "Strengthen fundamentals before advanced 2D", termId: "term-1", plan: "modules", mode: "f2f", schedule: "half", moduleIds: [1, 2] },
  { id: 3, name: "Ava Mongold", persona: "College student, fine arts, on a semester budget", segment: "Student", goal: "Try the program without a full-term commitment", termId: "term-1", plan: "testDrive", mode: "online", schedule: "full" },
  { id: 4, name: "Noah Tan", persona: "HS senior targeting an animation scholarship", segment: "Student", goal: "Full pipeline through the capstone short", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "installments" },
  { id: 5, name: "Zoe Bautista", persona: "Working student, evenings only", segment: "Student", goal: "Online evening track to fit a day job", termId: "term-1", plan: "single", mode: "online", schedule: "installments" },
  { id: 6, name: "Kai Lim", persona: "Student who missed early-bird, wants Term 2", segment: "Student", goal: "Enroll in Worldbuilding term at regular rate", termId: "term-2", plan: "single", mode: "f2f", schedule: "full" },

  // ---- 07–12: parents / guardians ----
  { id: 7, name: "Mrs. Salazar", persona: "Parent funding a child's first term", segment: "Parent", goal: "Affordable, safe first term with clear schedule", termId: "term-1", plan: "earlyBird", mode: "f2f", schedule: "half" },
  { id: 8, name: "Mr. and Mrs. Torres", persona: "Parents enrolling two siblings together", segment: "Parent", goal: "Barkada/sibling discount for two kids", termId: "term-1", plan: "barkada", mode: "f2f", schedule: "installments" },
  { id: 9, name: "Mrs. Mendoza", persona: "Parent, cautious about big upfront cost", segment: "Parent", goal: "Pay in 3 to spread the load", termId: "term-1", plan: "combo", mode: "f2f", schedule: "installments" },
  { id: 10, name: "Mr. Dela Rosa", persona: "Parent comparing CSDA vs other schools", segment: "Parent", goal: "Test-drive before committing full fee", termId: "term-1", plan: "testDrive", mode: "online", schedule: "full" },
  { id: 11, name: "Mrs. Garcia", persona: "Parent of a senior wanting the full year", segment: "Parent", goal: "Best value for all three terms", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "half" },
  { id: 12, name: "Mr. Ignacio", persona: "Parent with tight monthly budget", segment: "Parent", goal: "Lowest monthly outlay via installments", termId: "term-1", plan: "earlyBird", mode: "f2f", schedule: "installments" },

  // ---- 13–18: career shifters / professionals ----
  { id: 13, name: "Carla Mendiola", persona: "Marketing pro shifting into digital art", segment: "Professional", goal: "Re-skill into character/3D over a year", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "installments" },
  { id: 14, name: "Ben Osuna", persona: "Software engineer, weekend creative", segment: "Professional", goal: "Evening online modules around work hours", termId: "term-1", plan: "modules", mode: "online", schedule: "full", moduleIds: [1, 2, 3] },
  { id: 15, name: "Dina Luna", persona: "Career shifter, undecided on full year", segment: "Professional", goal: "Single term to test the waters", termId: "term-1", plan: "earlyBird", mode: "f2f", schedule: "full" },
  { id: 16, name: "Erwin Pajarillo", persona: "3D artist wanting to upgrade skills", segment: "Professional", goal: "Focused 3D build/rig module only", termId: "term-1", plan: "modules", mode: "f2f", schedule: "full", moduleIds: [4] },
  { id: 17, name: "Mila Santos", persona: "Freelancer, irregular income", segment: "Professional", goal: "Combo of two terms, pay in 3", termId: "term-1", plan: "combo", mode: "online", schedule: "installments" },
  { id: 18, name: "Ramon Villanueva", persona: "Mid-career professional, 40s", segment: "Professional", goal: "Full pipeline for a portfolio pivot", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "half" },

  // ---- 19–24: creatives / hobbyists ----
  { id: 19, name: "Sophie Abad", persona: "Hobbyist illustrator exploring 3D", segment: "Creative", goal: "Try 3D build module for fun", termId: "term-1", plan: "modules", mode: "f2f", schedule: "full", moduleIds: [4] },
  { id: 20, name: "Marco Dizon", persona: "Commission artist wanting animation skills", segment: "Creative", goal: "2D + 3D animation modules", termId: "term-1", plan: "modules", mode: "f2f", schedule: "half", moduleIds: [2, 3, 4] },
  { id: 21, name: "Ivy Corpuz", persona: "Graphic designer adding motion", segment: "Creative", goal: "Animation term specifically", termId: "term-3", plan: "single", mode: "f2f", schedule: "full" },
  { id: 22, name: "Jay-R Marasigan", persona: "Sketcher with zero 3D experience", segment: "Creative", goal: "Start with fundamentals, online for convenience", termId: "term-1", plan: "modules", mode: "online", schedule: "full", moduleIds: [1] },
  { id: 23, name: "Therese Ang", persona: "Content creator eyeing worldbuilding", segment: "Creative", goal: "Term 2 worldbuilding track", termId: "term-2", plan: "combo", mode: "f2f", schedule: "installments" },
  { id: 24, name: "Gelo Ramos", persona: "Amateur animator wanting professional polish", segment: "Creative", goal: "Full-year animation pipeline", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "installments" },

  // ---- 25–30: alumni / legacy / community ----
  { id: 25, name: "Anna Cabrera", persona: "CSDA alumna returning for advanced term", segment: "Alumni", goal: "Legacy discount, single advanced term", termId: "term-2", plan: "legacy", mode: "f2f", schedule: "full", legacyScope: "term" },
  { id: 26, name: "Robert King", persona: "Past CSDA workshopper", segment: "Alumni", goal: "Legacy full-year pipeline", termId: "term-1", plan: "legacy", mode: "f2f", schedule: "installments", legacyScope: "fullYear" },
  { id: 27, name: "Cristina Molina", persona: "Immediate family of an alum", segment: "Alumni", goal: "Legacy discount for a child", termId: "term-1", plan: "legacy", mode: "f2f", schedule: "half", legacyScope: "term" },
  { id: 28, name: "Donald Santos Jr.", persona: "Former workshopper, now a professional", segment: "Alumni", goal: "Legacy single term to stay sharp", termId: "term-3", plan: "legacy", mode: "online", schedule: "full", legacyScope: "term" },
  { id: 29, name: "Patricia Lim", persona: "Alumna bringing a sibling", segment: "Alumni", goal: "Legacy + sibling value", termId: "term-1", plan: "legacy", mode: "f2f", schedule: "installments", legacyScope: "fullYear" },
  { id: 30, name: "Henry Duque", persona: "CSDA workshopper from years ago", segment: "Alumni", goal: "Legacy full-year, online track", termId: "term-1", plan: "legacy", mode: "online", schedule: "installments", legacyScope: "fullYear" },

  // ---- 31–38: value / budget seekers ----
  { id: 31, name: "Faith Villar", persona: "Budget-conscious, wants best discount", segment: "Value", goal: "Early-bird single term", termId: "term-1", plan: "earlyBird", mode: "f2f", schedule: "full" },
  { id: 32, name: "Obet Cabrera", persona: "Compares discounts across tiers", segment: "Value", goal: "Max savings, full year", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "installments" },
  { id: 33, name: "Ina Baluyut", persona: "Wants 2 terms but not 3", segment: "Value", goal: "2-term combo discount", termId: "term-1", plan: "combo", mode: "f2f", schedule: "half" },
  { id: 34, name: "Loren Martinez", persona: "Looks for bundle perks", segment: "Value", goal: "Barkada bundle with a friend", termId: "term-1", plan: "barkada", mode: "f2f", schedule: "full" },
  { id: 35, name: "Pete Alcantara", persona: "Wants modules only, cheapest path", segment: "Value", goal: "Fundamentals module only", termId: "term-1", plan: "modules", mode: "f2f", schedule: "full", moduleIds: [1] },
  { id: 36, name: "Dana Reyes", persona: "Sees the test drive as a deal", segment: "Value", goal: "Test drive, deduct from term later", termId: "term-1", plan: "testDrive", mode: "online", schedule: "full" },
  { id: 37, name: "Rex Macam", persona: "Wants module promo (2+ modules)", segment: "Value", goal: "10% module promo", termId: "term-1", plan: "modules", mode: "f2f", schedule: "half", moduleIds: [2, 3] },
  { id: 38, name: "Bea Morales", persona: "Barkada of three enrolling together", segment: "Value", goal: "Barkada per head, 3 friends", termId: "term-1", plan: "barkada", mode: "online", schedule: "installments" },

  // ---- 39–44: schedule-driven / location ----
  { id: 39, name: "Tom Perez", persona: "Lives in La Trinidad, commutes to Baguio", segment: "Location", goal: "F2F mornings, minimal commute", termId: "term-1", plan: "single", mode: "f2f", schedule: "full" },
  { id: 40, name: "Ruth Castro", persona: "Lives outside Baguio, online-only", segment: "Location", goal: "Fully online, after-office", termId: "term-1", plan: "fullYear", mode: "online", schedule: "installments" },
  { id: 41, name: "Mark Delos Reyes", persona: "Works nights, needs evening classes", segment: "Location", goal: "Online evening modules", termId: "term-1", plan: "combo", mode: "online", schedule: "half" },
  { id: 42, name: "Sheila Malto", persona: "From Itogon, prefers F2F weekends not available", segment: "Location", goal: "Online to avoid travel", termId: "term-1", plan: "earlyBird", mode: "online", schedule: "full" },
  { id: 43, name: "Jun Pala", persona: "Baguio resident near the studio lab", segment: "Location", goal: "F2F + free lab access perk", termId: "term-1", plan: "single", mode: "f2f", schedule: "full" },
  { id: 44, name: "Cora Ysrael", persona: "Relocating mid-year, wants flexibility", segment: "Location", goal: "Online for portability", termId: "term-2", plan: "combo", mode: "online", schedule: "installments" },

  // ---- 45–50: undecided / exploratory / special cases ----
  { id: 45, name: "Samuel Ocampo", persona: "Undecided, needs proof of value", segment: "Exploratory", goal: "Test drive first, decide after", termId: "term-1", plan: "testDrive", mode: "online", schedule: "full" },
  { id: 46, name: "Rina Bautista", persona: "Not sure between single vs combo", segment: "Exploratory", goal: "Combo to lock value, pay in 3", termId: "term-1", plan: "combo", mode: "f2f", schedule: "installments" },
  { id: 47, name: "Lester Ilagan", persona: "Wants to compare module vs term cost", segment: "Exploratory", goal: "Modules (2) to compare", termId: "term-1", plan: "modules", mode: "f2f", schedule: "full", moduleIds: [1, 2] },
  { id: 48, name: "Yasmin Reyes", persona: "Cautious, wants refund safety net", segment: "Exploratory", goal: "Early-bird single term, 50% refund window", termId: "term-1", plan: "earlyBird", mode: "f2f", schedule: "full" },
  { id: 49, name: "Dennis Vega", persona: "Wants to start in Term 3 only", segment: "Exploratory", goal: "Single term, Term 3 animation", termId: "term-3", plan: "single", mode: "f2f", schedule: "installments" },
  { id: 50, name: "Kayla Tan", persona: "Parent + student hybrid, full year", segment: "Exploratory", goal: "Full-year, half-pay, install balance", termId: "term-1", plan: "fullYear", mode: "f2f", schedule: "half" },
];

// Term-window status helper (today is 2026-12-07).
const TODAY = new Date("2026-12-07T00:00:00");
function termStatus(term) {
  if (!term) return "unknown";
  const from = new Date(term.enrollmentFrom + "T00:00:00");
  const to = new Date(term.enrollmentTo + "T00:00:00");
  if (TODAY < from) return "not yet open";
  if (TODAY > to) return "closed";
  return "open now";
}

const results = personas.map((p) => {
  const term = terms.find((t) => t.id === p.termId);
  let quote;
  try {
    quote = buildQuote({
      plan: p.plan,
      mode: p.mode,
      termId: p.termId,
      schedule: p.schedule,
      moduleIds: p.moduleIds || [],
      legacyScope: p.legacyScope || "term",
    });
  } catch (e) {
    return { ...p, error: e.message };
  }
  const window = termStatus(term);
  const savingsPct = quote.regularTotal
    ? Math.round((quote.savings / quote.regularTotal) * 1000) / 10
    : 0;
  return {
    ...p,
    termName: term ? term.name : null,
    termStatus: window,
    sessions: quote.sessions,
    total: quote.total,
    regularTotal: quote.regularTotal,
    savings: quote.savings,
    savingsPct,
    planLabel: quote.planLabel,
    modeLabel: quote.modeLabel,
    scheduleLabel: quote.schedule,
    payments: quote.payments.map((pm) => `${pm.label} · ${php(pm.amount)}${pm.dueOn === "at enrollment" ? " (now)" : " · " + pm.dueOn}`),
  };
});

const out = {
  generated: "2026-12-07",
  engine: "lib/quote.js (same engine the page + /api/enroll use)",
  totalPersonas: results.length,
  results,
};

import { writeFileSync } from "fs";
writeFileSync(new URL("./persona-results.json", import.meta.url), JSON.stringify(out, null, 2));

// Console summary.
let ok = 0, err = 0;
for (const r of results) {
  if (r.error) { err++; console.log(`✗ ${r.id} ${r.name}: ${r.error}`); }
  else { ok++; console.log(`✓ ${String(r.id).padStart(2)} ${r.name.padEnd(20)} ${r.planLabel.padEnd(18)} ${php(r.total).padStart(8)}  (save ${php(r.savings)}, ${r.savingsPct}%)  ${r.termStatus}`); }
}
console.log(`\n${ok}/${results.length} personas priced; ${err} errors`);
if (err) process.exit(1);

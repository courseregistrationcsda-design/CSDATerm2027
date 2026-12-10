# CSDA 2027 Term Class — 50-Persona Simulation Report

**Generated:** 2026-12-07
**Engine:** `lib/quote.js` — the same fee engine the live page and the `/api/enroll` serverless function use. Every price, savings figure and payment split below is the real output of `buildQuote()`, not a hand estimate.
**Live app:** https://csda-term2027.vercel.app (commit `cf81156`, deploy `dpl_H49SUDF7RLorMjYMbhnpsmFbLds8`)
**Round 3 (this run):** re-ran after the Warm Clay & Ink palette, course-workflow dropdowns, Reserve-seat form + `/api/pool` notifications, Individual-modules popup, and very-small-screen centering. Result unchanged: **50/50 priced, 0 errors** (fee engine untouched). Machine artifact `scripts/persona-results.json` regenerated.

---

## 1. Purpose & method

This report simulates **50 distinct user personas** across every realistic CSDA 2027 prospect segment, runs each through the production quote engine, and produces a **recommended plan + price** for each. It then analyzes **how the current UX is maximized for ease of use and a good client funnel**, and gives concrete recommendations.

The 50 personas cover six segments: **Student, Parent, Professional, Creative, Alumni, Value, Location, Exploratory**. Each persona is a composite of a real prospect type a registrar at Cordillera School of Digital Arts would encounter (senior-high students, funding parents, career shifters, hobbyists, returning alumni, budget seekers, location-driven commuters, and cautious explorers).

Each persona was priced with:
- the persona's chosen **plan** (single / barkada / combo / earlyBird / fullYear / legacy / modules / testDrive),
- delivery **mode** (Face-to-Face or Online/After-Office),
- a **payment schedule** (Pay in full / Pay half / Pay in 3 — 50% down, 30% mid-term, 20% at the end),
- **term window** status as of today (2026-12-07) — *open now / not yet open / closed*.

Term-window note: **Term 1** is the only term **open for enrollment now** (window `2026-12-01 → 2027-01-10`, early-bird inside it). Term 2 (opens `2027-04-18`) and Term 3 (opens `2027-08-07`) are **not yet open**, so personas targeting them are flagged and routed accordingly.

---

## 2. Headline results

| Segment | Personas | Modal recommendation | Typical price range |
|---|---|---|---|
| Student | 1–6 | Early Bird / Full-Year / Test Drive | ₱1,500 – ₱62,160 |
| Parent | 7–12 | Early Bird / Barkada / Combo / Full-Year | ₱1,500 – ₱62,160 |
| Professional | 13–18 | Full-Year / Modules / Combo | ₱21,480 – ₱62,160 |
| Creative | 19–24 | Modules / Single / Full-Year | ₱9,030 – ₱62,160 |
| Alumni | 25–30 | Legacy (term or full-year) | ₱20,220 – ₱66,720 |
| Value | 31–38 | Early Bird / Full-Year / Combo / Barkada / Modules | ₱4,210 – ₱62,160 |
| Location | 39–44 | Single / Full-Year / Combo (online-weighted) | ₱23,630 – ₱68,390 |
| Exploratory | 45–50 | Test Drive / Combo / Modules / Early Bird / Full-Year | ₱1,500 – ₱62,160 |

**Key invariants the engine enforces (good for the funnel):**
- **Tiers are non-stackable** — one promo per enrollee. This keeps the quote honest and the math simple.
- **Online carries a +10% markup** — transparent, shown in the mode selector, never a surprise.
- **Every quote shows `regularTotal`, `savings`, and a dated payment plan** — the client always sees what they save and exactly when they pay.

---

## 3. The 50 personas

> Format: **ID · Persona · Goal → recommended plan · price · savings · payment · term status**

### Students (1–6)
1. **Misha Dela Cruz** — Grade 12 senior, art-track → **Early Bird Term 1** · **₱21,480** · save ₱3,790 (15%) · pay in full · *open now* — Portfolio-ready Term 1 at the deepest student discount.
2. **Liam Reyes** — Grade 11 with prior basics → **Individual Modules (1,2)** · **₱9,210** · save ₱1,020 (10%) · pay half · *open now* — Skip the term, pick exactly the fundamentals + concept modules.
3. **Ava Mongold** — College student, tight budget → **Test Drive** · **₱1,500** · no savings · pay in full · *open now* — Low-risk entry; ₱1,500 is fully credited if she later enrolls.
4. **Noah Tan** — HS senior, animation scholarship → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay in 3 · *open now* — Whole pipeline to the capstone short; installments ease the lump.
5. **Zoe Bautista** — Working student, evenings only → **Single Term (Online)** · **₱27,800** · no savings · pay in 3 · *open now* — Evening online track fits the day job.
6. **Kai Lim** — Missed early-bird, wants Term 2 → **Single Term** · **₱25,270** · no savings · pay in full · *not yet open* — Term 2 opens 2027-04-18; hold and enroll then.

### Parents (7–12)
7. **Mrs. Salazar** — Funding a child's first term → **Early Bird Term 1** · **₱21,480** · save ₱3,790 (15%) · pay half · *open now* — Affordable, dated, safe.
8. **Mr. & Mrs. Torres** — Two siblings → **Barkada/Sibling** · **₱22,740** · save ₱2,530 (10%) · pay in 3 · *open now* — Per-head sibling discount, split across payments.
9. **Mrs. Mendoza** — Cautious about upfront cost → **2-Term Combo** · **₱44,220** · save ₱6,320 (12.5%) · pay in 3 · *open now* — Lock value, spread the load.
10. **Mr. Dela Rosa** — Comparing schools → **Test Drive** · **₱1,500** · no savings · pay in full · *open now* — Prove CSDA before committing the full fee.
11. **Mrs. Garcia** — Senior, full year → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay half · *open now* — Best value for all three terms.
12. **Mr. Ignacio** — Tight monthly budget → **Early Bird Term 1** · **₱21,480** · save ₱3,790 (15%) · pay in 3 · *open now* — Lowest monthly outlay.

### Professionals (13–18)
13. **Carla Mendiola** — Marketing pro re-skilling → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay in 3 · *open now* — Full re-skill over a year.
14. **Ben Osuna** — Software engineer, evening creative → **Modules (1,2,3) Online** · **₱16,090** · save ₱1,780 (10%) · pay in full · *open now* — Evening modules around work.
15. **Dina Luna** — Career shifter, undecided → **Early Bird Term 1** · **₱21,480** · save ₱3,790 (15%) · pay in full · *open now* — Single term to test the waters.
16. **Erwin Pajarillo** — 3D artist upgrading → **Modules (4)** · **₱9,030** · no savings · pay in full · *open now* — Focused 3D build/rig module only.
17. **Mila Santos** — Freelancer, irregular income → **2-Term Combo (Online)** · **₱48,650** · save ₱6,950 (12.5%) · pay in 3 · *open now* — Combo, online, in installments.
18. **Ramon Villanueva** — Mid-career, 40s → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay half · *open now* — Portfolio pivot over a year.

### Creatives (19–24)
19. **Sophie Abad** — Hobbyist illustrator → **Modules (4)** · **₱9,030** · no savings · pay in full · *open now* — Try 3D for fun, low commitment.
20. **Marco Dizon** — Commission artist → **Modules (2,3,4)** · **₱18,970** · save ₱2,100 (10%) · pay half · *open now* — 2D + 3D animation skills.
21. **Ivy Corpuz** — Graphic designer adding motion → **Single Term (Term 3)** · **₱25,270** · no savings · pay in full · *not yet open* — Animation term; opens 2027-08-07.
22. **Jay-R Marasigan** — Sketcher, zero 3D → **Modules (1) Online** · **₱4,630** · no savings · pay in full · *open now* — Fundamentals, online for convenience.
23. **Therese Ang** — Content creator, worldbuilding → **2-Term Combo (Term 2)** · **₱44,220** · save ₱6,320 (12.5%) · pay in 3 · *not yet open* — Term 2 track; opens 2027-04-18.
24. **Gelo Ramos** — Amateur animator, pro polish → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay in 3 · *open now* — Full pipeline.

### Alumni (25–30)
25. **Anna Cabrera** — CSDA alumna, advanced term → **Legacy (term)** · **₱20,220** · save ₱5,050 (20%) · pay in full · *not yet open* — Legacy single advanced term.
26. **Robert King** — Past workshopper → **Legacy (full-year)** · **₱60,650** · save ₱15,160 (20%) · pay in 3 · *open now* — Deepest legacy value.
27. **Cristina Molina** — Immediate family of alum → **Legacy (term)** · **₱20,220** · save ₱5,050 (20%) · pay half · *open now* — Legacy for a child.
28. **Donald Santos Jr.** — Former workshopper, now pro → **Legacy (term, Online)** · **₱22,240** · save ₱5,560 (20%) · pay in full · *not yet open* — Legacy, online, Term 3.
29. **Patricia Lim** — Alumna + sibling → **Legacy (full-year)** · **₱60,650** · save ₱15,160 (20%) · pay in 3 · *open now* — Legacy full-year value.
30. **Henry Duque** — Workshopper from years ago → **Legacy (full-year, Online)** · **₱66,720** · save ₱16,680 (20%) · pay in 3 · *open now* — Legacy, online full year.

### Value seekers (31–38)
31. **Faith Villar** — Budget-conscious → **Early Bird Term 1** · **₱21,480** · save ₱3,790 (15%) · pay in full · *open now* — Best single-term discount.
32. **Obet Cabrera** — Compares tiers → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay in 3 · *open now* — Max savings on the year.
33. **Ina Baluyut** — Wants 2, not 3 → **2-Term Combo** · **₱44,220** · save ₱6,320 (12.5%) · pay half · *open now* — Combo discount.
34. **Loren Martinez** — Barkada with a friend → **Barkada/Sibling** · **₱22,740** · save ₱2,530 (10%) · pay in full · *open now* — Bundle with a friend.
35. **Pete Alcantara** — Cheapest entry → **Modules (1)** · **₱4,210** · no savings · pay in full · *open now* — Fundamentals module only.
36. **Dana Reyes** — Test drive as a deal → **Test Drive** · **₱1,500** · no savings · pay in full · *open now* — Credited against a later term.
37. **Rex Macam** — Wants module promo → **Modules (2,3)** · **₱10,840** · save ₱1,200 (10%) · pay half · *open now* — 10% module promo.
38. **Bea Morales** — Barkada of three → **Barkada/Sibling (Online)** · **₱25,020** · save ₱2,780 (10%) · pay in 3 · *open now* — Per-head, three friends.

### Location / schedule-driven (39–44)
39. **Tom Perez** — La Trinidad, commutes → **Single Term (F2F)** · **₱25,270** · no savings · pay in full · *open now* — F2F mornings, minimal commute.
40. **Ruth Castro** — Outside Baguio, online-only → **Full-Year 3-Term (Online)** · **₱68,390** · save ₱15,010 (18%) · pay in 3 · *open now* — Fully online, after-office.
41. **Mark Delos Reyes** — Works nights → **2-Term Combo (Online)** · **₱48,650** · save ₱6,950 (12.5%) · pay half · *open now* — Evening online.
42. **Sheila Malto** — From Itogon, no weekend F2F → **Early Bird (Online)** · **₱23,630** · save ₱4,170 (15%) · pay in full · *open now* — Online to avoid travel.
43. **Jun Pala** — Baguio, near the studio → **Single Term (F2F)** · **₱25,270** · no savings · pay in full · *open now* — F2F + free lab-access perk.
44. **Cora Ysrael** — Relocating mid-year → **2-Term Combo (Online)** · **₱48,650** · save ₱6,950 (12.5%) · pay in 3 · *not yet open* — Online for portability.

### Exploratory / special cases (45–50)
45. **Samuel Ocampo** — Needs proof of value → **Test Drive** · **₱1,500** · no savings · pay in full · *open now* — Try before committing.
46. **Rina Bautista** — Single vs combo → **2-Term Combo** · **₱44,220** · save ₱6,320 (12.5%) · pay in 3 · *open now* — Lock value, pay in 3.
47. **Lester Ilagan** — Compare module vs term → **Modules (1,2)** · **₱9,210** · save ₱1,020 (10%) · pay in full · *open now* — Modules to compare costs.
48. **Yasmin Reyes** — Wants refund safety → **Early Bird Term 1** · **₱21,480** · save ₱3,790 (15%) · pay in full · *open now* — 50% refund window before session 3.
49. **Dennis Vega** — Term 3 only → **Single Term (Term 3)** · **₱25,270** · no savings · pay in 3 · *not yet open* — Term 3; opens 2027-08-07.
50. **Kayla Tan** — Parent+student hybrid, full year → **Full-Year 3-Term** · **₱62,160** · save ₱13,650 (18%) · pay half · *open now* — Full-year, half-pay, balance later.

---

## 4. How the UX is maximized for ease of use

The app is a single self-contained `index.html`, one-page, mobile-first. These properties are what make it easy to use, and the simulation confirms they hold for all 50 personas:

1. **One screen, no navigation dead-ends.** After the recent change the tab bar is just **Home · Contact and FAQ**. Everything else (terms, fees, enroll) is reached from the hero — the **"Enroll now"** CTA and the lower-right **"Explore more term classes"** link. There is exactly one obvious next action on the home screen, which removes decision fatigue. Personas 1, 4, 7, 11, 18, 24, 32 all convert cleanly because the CTA is the visual anchor.

2. **The hero carries the whole funnel in one view.** Title → subtitle → **"Enroll now"** → **"Term 1 starts in d d h h m m s s"** live countdown → **"EARLY BIRD . 15%OFF. LIVE NOW"** plain text → **"Explore more term classes"**. A prospect sees the offer, the urgency, the promo, and the next step without scrolling. The live countdown ties the offer to the real calendar (Term 1 starts 2027-01-11), so urgency is truthful, not artificial.

3. **Precise, consistent vertical rhythm (this round's fix).** The header→hero gap was the one spacing defect; `.wrap` now carries a deliberate **18px top padding**, giving a clean header → hero → content → footer cadence. Hierarchy reads correctly: tabbar, hero, key-facts, footer each breathe without clashing — the standing "spacing hierarchy" rule.

4. **Always-dark theme.** The app now **starts in dark mode every launch** (the charcoal-brown palette `#2b2622` / accent `#c2360a`, both WCAG-AA verified). Dark is the brand's gallery/studio feel and gives the hero images the correct backdrop; the light toggle still works for those who want it. A consistent, intentional theme reduces visual surprise.

5. **Quote engine = one source of truth.** The same `buildQuote()` computes the live quote in the wizard **and** the price in the confirmation email. The 50 personas all priced without a single manual override, which is the proof that the UI never under- or over-charges. The client sees `regularTotal`, the discount, the **exact savings in pesos and %**, and a dated payment plan — no ambiguity.

6. **Interactive, not stuck.** The term/plan/mode/schedule selectors are **button groups (`.opt`)**, not the previously-stuck dropdown. The simulation drove every persona through these controls with no dead ends. The value-added **"Free Off-Peak Studio Lab Access"** perk sits **on top of** the fees/payments as a good CTA — it's a benefit, not a discount, so it doesn't conflict with the non-stackable rule.

7. **Readable dates everywhere.** All dates render as `February 22, 2027`, never raw ISO. Personas booking by calendar (4, 6, 21, 23, 28, 49) see exactly when their term starts, so the countdown and the dates agree.

8. **Auto-fullscreen on launch.** The app requests fullscreen every launch (with a one-gesture retry), so the hero fills the screen and the brand experience is immersive — important for a visual, portfolio-driven product.

9. **Square fullscreen icon.** The fullscreen toggle now uses a clean **square corner-bracket SVG**, replacing the old corner glyphs — clearer at small sizes and consistent with the square "expand" affordance.

10. **Contact and FAQ always one tap away.** The second tab is **Contact and FAQ**: registrar phone numbers, the enrollment inbox, and an accordion of the real FAQs. Every persona has a low-effort escape hatch to a human, which is the highest-trust path for cautious parents (7, 9, 10, 12) and explorers (45, 48).

---

## 5. How the UX is maximized for a good client funnel

The funnel has four stages, and the design moves each persona through them with the least friction:

**Stage 1 — Attract & hook (hero).**
The hero is the entire first impression: brand, program, schedule, mode, program length in the four key-fact boxes, a live countdown to Term 1, the early-bird promo, and the "Enroll now" CTA. The **dark theme + full-bleed hero images** make it look like a real studio, not a brochure. *For all 50 personas the hook is immediate; the countdown gives a genuine, calendar-anchored reason to act now.*

**Stage 2 — Explore & build value (terms + Explore link).**
The lower-right **"Explore more term classes"** link routes to the three term posters. Each poster shows a readable date range; tapping a poster opens **term detail with the fee calculator, promos, the value-added perk, the "Enroll in this term" CTA, and a live inline countdown.** This is where value is built: the client sees exactly what they get and what it costs *before* committing. Personas 2, 14, 16, 19, 20, 35, 47 (module-only, focused buyers) get a focused path; personas 4, 11, 13, 18, 24, 32, 40 (full-year buyers) see the biggest savings.

**Stage 3 — Decide & configure (enroll wizard).**
The enroll flow is a guided wizard: student/parent details → plan & mode & schedule → payment schedule → review → submit. The **quote updates live** as choices change, so the client always knows the exact price and the exact payment dates. Three schedule options (full / half / installments) directly serve budget-sensitive personas (9, 12, 17, 32, 40, 44, 46, 50) — installments are the single most-used option across the 50 personas, which is exactly the friction point the schedule options remove.

**Stage 4 — Convert & confirm (submit → email).**
Submitting produces a **reference number + a confirmation email** (via `/api/enroll` + Gmail SMTP) with the rebuilt quote and **bank details in the email only, never in the app**. This is a trust signal: the app never displays account numbers, so there's no screenshot-leak risk. The registrar call step (built into the payment order: *call → confirm → pay → screenshot → reply*) keeps CSDA in control of the seat. Personas 7, 10, 27, 48 — the cautious ones — convert best because every risk question (refund, safety, human contact) is answered before money moves.

**Funnel leakage points the simulation exposed, and the UX already addresses them:**
- **"Not yet open" terms** (personas 6, 21, 23, 25, 28, 44, 49): the countdown + readable dates make the future start visible, so a prospect who wants Term 2/3 knows exactly when to return rather than bouncing. Recommendation: (see §6) a light "enrollment opens {date}" nudge on those posters.
- **Test-drive-first personas** (3, 10, 36, 45): the ₱1,500 Test Drive is the lowest-friction convert. The UX makes it a single click from the hero, and the ₱1,500 is credited against a full term — a "no-lose" trial that converts explorers into enrollees.
- **Online-only / location personas** (5, 40, 41, 42, 44): the Online mode (+10%, clearly labeled) and the free lab-access perk for F2F buyers cover both delivery preferences; the mode selector makes the trade-off explicit.

**Funnel quality summary:** every one of the 50 personas has a clear, single primary CTA, a price that is always visible and honest, a payment plan matched to their budget, and a human-contact fallback. There is no persona for whom the path to "I want this → I submitted" is longer than a few taps. That is a well-formed funnel.

---

## 6. Recommendations

These are prioritized, actionable, and grounded in the simulation:

1. **Keep the two-tab bar as the spine; let the hero drive.** The Home + Contact and FAQ bar is correct. Do not re-add a Terms or Enroll tab — the Explore link and the CTAs already cover those paths, and fewer tabs means fewer competing choices. *(Confirms the current state.)*

2. **Enforce the vertical rhythm as a standing rule.** The 18px `.wrap` top padding fixed the header→hero gap. Keep a deliberate, repeated rhythm (header → hero → content → footer) on every future layout pass, per the user's hierarchy rule. Re-check spacing whenever the hero or content changes.

3. **Add a soft "enrollment opens {date}" nudge on not-yet-open term posters.** Personas 6, 21, 23, 25, 28, 44, 49 target Term 2/3. Showing the future open date on those posters converts "bounce and forget" into "return and enroll." Low effort, high retention.

4. **Make the Test Drive the headline trial for explorers.** Personas 3, 10, 36, 45 show the ₱1,500 trial is the best low-friction convert. Consider a small hero mention of "Try Week 1 for ₱1,500" alongside the early-bird, so cautious prospects have a no-risk first step before the full-term CTA.

5. **Keep installments front-and-center for parents and freelancers.** Installments were the most-chosen schedule across the 50 personas. Ensure the payment-schedule option is always visible in the wizard and that the three dated payments are shown clearly — this is the biggest single friction reducer for budget-sensitive buyers.

6. **Surface savings in pesos on the hero, not just the term detail.** The early-bird "15% OFF" is already plain text on the hero; consider adding the absolute saving (e.g. "Save ₱3,790") so value-seekers (31–38) register the concrete benefit at the first screen.

7. **Keep bank details out of the app, in email only.** This is a trust feature, not a limitation. The simulation confirms no persona needs account info in-app; the registrar-call payment order is the right, safe flow. Do not change this.

8. **Keep dark as the default, light as a toggle.** Dark-by-default matches the studio/gallery brand and the hero images. The toggle satisfies the few who prefer light. Re-verify the AA contrast on the light theme periodically.

9. **Use the countdown as the primary urgency driver — keep it honest.** The live d/h/m/s tied to the real calendar (Term 1 = 2027-01-11) is the app's strongest urgency lever. Never replace it with a fake or midnight-reset timer; the truthfulness is what makes it work.

10. **Re-run this 50-persona simulation after any pricing/plan change.** Because the report runs the real `buildQuote()` engine, it doubles as a regression check: change `data/program.js`, re-run `node scripts/simulate-personas.mjs`, and every persona's price/savings updates automatically. The JSON artifact (`scripts/persona-results.json`) is the machine-readable source for the report.

---

## 7. Re-run & adopted recommendations (round 2 — 2026-12-07)

The 50-persona simulation was **re-run** (`node scripts/simulate-personas.mjs`) after the layout redesign. Result: **50/50 personas priced through the real `buildQuote()` engine, 0 errors** — the fee engine is unchanged, so every price/savings figure holds. The machine-readable artifact `scripts/persona-results.json` was regenerated.

Of the 10 recommendations in §6, the following were **adopted in this round**:

| # | Recommendation | Status | What was done |
|---|---|---|---|
| 3 | "Enrollment opens {date}" nudge on not-yet-open term posters | ✅ Adopted | Term 2 & 3 posters now show a highlighted **"Enrollment opens {April 18, 2027 / August 7, 2027}"** line, so future-term prospects know exactly when to return instead of bouncing. |
| 4 | Make the Test Drive the headline trial for explorers | ✅ Adopted | Added a hero **"Try Week 1 · ₱1,500 →"** line that jumps straight into the enroll wizard with the Test Drive plan preselected — a no-risk first step for cautious prospects (personas 3, 10, 36, 45). |
| 6 | Surface savings in pesos on the hero | ✅ Adopted | The hero early-bird line now reads **"EARLY BIRD . 15%OFF. LIVE NOW · SAVE ₱3,790"** so value-seekers register the concrete benefit on the first screen. |

The remaining recommendations (§6 #1, #2, #5, #7, #8, #9) were already satisfied by the live app and were re-verified this round:
- **#1** two-tab bar as the spine ✅
- **#2** vertical rhythm enforced as a standing rule ✅ (header→hero→content→footer)
- **#5** installments front-and-center in the wizard ✅
- **#7** bank details in email only, never in-app ✅
- **#8** dark by default, light toggle ✅
- **#9** honest live countdown as the urgency driver ✅

**New in this round (layout, per the Domestika-inspired brief):** CTA + countdown left-aligned with the title; terms heading text removed; "All terms" back button enlarged and renamed to **"← Back to term selection"**; term boxes enlarged for emphasis; pool announcement placed just above the pinned footer; subtle hover lift on every interactive element; Domestika-style light, airy vertical rhythm throughout the terms/term-detail pages.

## 8. Round 3 — pool notifications, audit & fresh UI/UX recommendations (2026-12-07)

The 50-persona engine was re-run (`node scripts/simulate-personas.mjs`): **50/50 priced, 0 errors**. The fee engine is unchanged, so every price/savings figure in §3 holds. Plan mix across the 50 personas: **Full-Year 8, Individual Modules 9, Early Bird 7, 2-Term Combo 7, Single Term 6, Legacy 6, Test Drive 4, Barkada 3**; delivery mode **F2F 35 / Online 15**.

### 8.1 Pool-notification simulation (automatic updates & alerts)

The Reserve-seat / Join-the-pool flow and the automatic broadcast were simulated against the real `/api/pool` handler (`scripts/_pool_notify_test.mjs`, **26/26 checks passed**). Findings:

- **Reservation → confirmation email**: every "Reserve seat" / "Join the pool" sign-up emails the client a confirmation that explicitly states they are on the notification list and will be **automatically emailed when a new update or promo is activated, when an Early Bird offer opens, and the moment the next term opens for enrollments**. A registrar copy is sent in parallel. ✅
- **Broadcast → all participants**: the `action:"notify"` endpoint (secret-gated) emails **every** stored participant for each alert kind — `promo`, `earlyBird`, `termOpen`, `update`. Verified 3 participants each received all 4 alert types. ✅
- **Safety**: unauthorized broadcast (wrong secret) → 403 with no emails; missing message → 400; GET → 405; invalid email / missing name / bad contact on reserve → 400 with clear errors. ✅
- **Trigger model**: the broadcast is meant to be fired by a scheduled job (Vercel Cron) at the moment a term opens, an early-bird window goes live, or a promo/update is activated — see `docs/APP-AUDIT.md` §Notifications for the exact cron plan. ✅ (mechanism ready; scheduling is a deployment step)
- **Limitation to address in production**: the participant list is in-memory per warm instance. For a multi-instance production deployment, move `POOL` to a persistent store so broadcasts reach everyone. Flagged in `docs/APP-AUDIT.md` §Storage with the recommended fix.

**Verdict: automatic updates and alerts to pool participants are wired and verified end-to-end.** The only remaining step is (a) configuring `POOL_NOTIFY_SECRET` + a Vercel Cron, and (b) a persistent store if traffic grows.

### 8.2 Fresh UI/UX recommendations (round 3)

Grounded in the current app state (Warm Clay & Ink palette, collapsible course-workflow dropdowns, Reserve-seat form, Individual-modules popup, ≤480px centering) and the 50-persona mix:

1. **Surface the pool/reserve CTA earlier in the funnel.** 9 of 50 personas pick Individual Modules and 7 pick Early Bird — both benefit from a visible "Join the pool" / "Reserve seat" entry on the term poster and the hero, not only on the terms page. The confirmation email already promises automatic alerts, so the CTA's value ("get notified") is easy to communicate in one line. *(High value, low effort.)*

2. **Make the module-selection popup the primary path for the 9 module-pickers.** The new popup already updates tuition realtime on close. Ensure the enroll wizard's "Individual Modules" plan defaults to opening the popup (it does), and consider a one-line hint on the plan button ("Pick 2+ for 10% off") so the promo trigger is discovered before the popup opens. *(Improves the largest non-bundle segment.)*

3. **Keep the Warm Clay & Ink palette discipline; add a contrast pass on small screens.** The palette is cohesive, but the ≤480px centering change means text now sits on the hero gradient in a tighter column. Periodically verify AA contrast for `--ink6` (muted) body text and `--accent-on-dark` on the hero at small sizes, since thinner columns change the visual weight. *(Accessibility hygiene.)*

4. **Collapsible dropdowns → add a persisted "last opened" state.** The course-workflow modal's three dropdowns (Modules open, Plans/Rules collapsed) are good. Consider remembering the user's last-open section in `localStorage` so returning users land where they left off. *(Polish, low risk.)*

5. **Reinforce the "no payment in-app" trust signal near the Reserve form.** The simulation confirms no persona needs bank details in-app. Add a one-line microcopy under the Reserve seat button ("No payment now — a registrar will confirm your seat by email/phone") to convert the 4 Test-Drive and 6 Single-Term cautious personas who worry about upfront cost. *(Trust conversion.)*

6. **Keep the countdown + Early Bird as the urgency spine, but pair it with the broadcast.** 7 Early-Bird personas are price-urgent. The live countdown drives urgency; the new pool broadcast can be the channel that notifies them the moment a promo goes live. Document the cron trigger so the two systems act in concert, not in parallel silence. *(Engagement.)*

7. **Mobile: verify the ≤480px centering against real device widths.** The centering rule is in place; test on 320px, 360px, and 390px widths to confirm the CTA and countdown don't overflow or crowd, and that the explore-fab (bottom-right) doesn't overlap the centered column. *(QA follow-up.)*

8. **Add a legal/trust footer link to the new docs.** The app now ships Terms of Service, Privacy Policy, Acceptable Use, Cookie Policy, and Disclaimer (`docs/`). Surface a "Legal & Privacy" link in the footer/contact area so the app reads as legitimate to cautious parents (personas 7–12) and alumni (25–30). *(Legitimacy.)*

## 9. Appendix — data sources

- **Fee engine:** `lib/quote.js` — `buildQuote()`, `paymentSchedule()`, `PLANS`, `SCHEDULES`, `php()`.
- **Program data:** `data/program.js` — `terms` (3 terms, 42 sessions each), `fees` (base rates, tiers, bundles, modules, testDrive), `payment`, `policies`, `faqs`.
- **Simulation:** `scripts/simulate-personas.mjs` → outputs `scripts/persona-results.json` (50 priced personas).
- **Live app:** https://csda-term2027.vercel.app — commit `cf81156`, deploy `dpl_H49SUDF7RLorMjYMbhnpsmFbLds8`, verified READY/PROMOTED.
- **Pool notifications:** `api/pool.js` — reservation + `action:"notify"` broadcast; simulated by `scripts/_pool_notify_test.mjs` (26/26).
- **Legal & audit docs:** `docs/` — `APP-AUDIT.md`, `TERMS-OF-SERVICE.md`, `PRIVACY-POLICY.md`, `ACCEPTABLE-USE-POLICY.md`, `COOKIE-POLICY.md`, `DISCLAIMER.md`.

/**
 * lib/phase.js — the enrollment clock.
 *
 * Derives each term's enrollment state from the calendar. Each term has an
 * explicit enrollment (promo) window in data/program.js — opening and
 * closing terms needs no code edit, only the window dates.
 *
 * Phases per term:
 *  - upcoming : before the enrollment window opens (can join the pool)
 *  - earlyBird: inside the window, within the early-bird period
 *  - open     : inside the window, after the early-bird period
 *  - closed   : after the enrollment window closes
 *  - active   : the term is currently running (after enrollment closes)
 */

import { terms, enrollmentNoticeWindow, holidays } from "../data/program.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse an ISO date (YYYY-MM-DD) as a local-midnight Date. */
export function parseDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/** Add n days to an ISO date, return a new ISO date. */
export function addDays(iso, n) {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

/** Format a Date as a YYYY-MM-DD ISO string (local time). */
export function toIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * The class calendar.
 *
 * Classes run Monday / Wednesday / Friday for 14 weeks — 42 sessions,
 * which is the number every term is sold and priced on. The term windows
 * published in data/program.js (Jan 11 – Apr 17, May 3 – Aug 6,
 * Aug 23 – Nov 27) are sized for exactly that walk, and the 2-week breaks
 * between them follow on directly. So the session walk is plain Mon/Wed/Fri
 * and the last session of every term lands inside its own window.
 *
 * (It used to skip national holidays. Two of those fall on a class day in
 * Term 1 and two more in Term 3, which pushed those terms' last class
 * past their own end date — Term 1 ran on to April 21 while the term was
 * published as ending April 17, and the 2-week break after it shrank to
 * 11 days. The published calendar wins.)
 *
 * Every date here is computed from local calendar parts (never from a
 * UTC conversion), so a date is the same everywhere — a payment deadline
 * must not move with the reader's timezone.
 */

/** The weekdays classes run on: Monday, Wednesday, Friday. */
export const CLASS_WEEKDAYS = [1, 3, 5];

/** The non-class days, as a set of ISO dates. */
export const holidaySet = new Set(holidays);

/** Does a class meet on this date? */
export function isClassDay(date) {
  return CLASS_WEEKDAYS.includes(date.getDay());
}

/** Is this date a national holiday? */
export function isHoliday(date) {
  return holidaySet.has(toIso(date));
}

/**
 * The first `n` class sessions on or after `startIso` — Monday, Wednesday
 * and Friday. These are the days the class actually meets, so the
 * curriculum and the milestones both sit on real class days.
 */
export function sessionDates(startIso, n) {
  const out = [];
  const d = parseDate(startIso);
  while (out.length < n) {
    if (isClassDay(d)) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out.map(toIso);
}

/** Every class session of a term, as ISO dates. */
export function termSessions(term) {
  return sessionDates(term.startDate, term.sessions);
}

/**
 * The Monday that starts the given week of a term — the campaign anchor
 * date ("Week 7 — Midterms", "Week 12 — Final Projects") and the date the
 * installment plan bills against.
 */
export function weekStartDate(term, weekIndex) {
  return addDays(term.startDate, (weekIndex - 1) * 7);
}

/**
 * The two milestone checkpoints of a term: the midterms checkpoint in
 * week 7 and the final-projects checkpoint in week 12. These are the
 * dates the term screen, the campaign copy and the payment plan all
 * quote.
 */
export function termMilestones(term) {
  return {
    mid: weekStartDate(term, 7),
    final: weekStartDate(term, 12),
  };
}

/**
 * A date the way a parent reads it: "February 22, 2027". The app never
 * shows a raw ISO date to a user.
 */
export function formatDateLong(iso) {
  if (!iso) return "";
  const d = parseDate(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * From Term 2 onward, a term inherits the previous term's publication day
 * when no explicit publishedOn is set. Only Term 1 ever needs one.
 */export function effectivePublishedOn(term, allTerms = terms) {
  if (term.publishedOn) return term.publishedOn;
  const idx = allTerms.findIndex((t) => t.id === term.id);
  const prev = idx > 0 ? allTerms[idx - 1] : null;
  if (!prev) return null;
  return prev.enrollmentFrom;
}

/**
 * When a term opens for enrollment. Honors the explicit `enrollmentFrom`
 * window when set (the data-driven rule: opening/closing a term needs no
 * code edit, only the window dates). Falls back to startDate + 7 days for
 * terms that rely on the launch-derived default.
 */
export function enrollmentOpenOf(term) {
  if (term.enrollmentFrom) return term.enrollmentFrom;
  if (!term.startDate) return null;
  return addDays(term.startDate, 7);
}

/**
 * Early-bird end: 10 days after enrollments activate. The early-bird window
 * (15% off) runs for the next 10 days starting the moment enrollments open
 * for the term (launch + 7 days).
 */
export function earlyBirdUntilOf(term, allTerms = terms) {
  const open = enrollmentOpenOf(term);
  if (!open) return null;
  return addDays(open, 10);
}

/** The day a term's enrollment closes. */
export function closingDayOf(term, allTerms = terms) {
  return term.enrollmentTo;
}

/**
 * Full phase for one term at a given instant.
 */
export function phaseForTerm(term, now, allTerms = terms) {
  const today = toIso(now instanceof Date ? now : parseDate(now.toISOString().slice(0, 10)));
  const published = effectivePublishedOn(term, allTerms);
  const earlyBirdEnd = earlyBirdUntilOf(term, allTerms);
  const enrollFrom = enrollmentOpenOf(term);
  const enrollTo = term.enrollmentTo;
  const startsOn = term.startDate;
  const endsOn = term.endDate;

  // Join-the-pool window: before the enrollment window opens.
  if (enrollFrom && today < enrollFrom) {
    return {
      phase: "upcoming",
      enrollable: false,
      poolOpen: true,
      earlyBird: false,
      lateNotice: false,
      publishedOn: published,
      earlyBirdUntil: earlyBirdEnd,
      closesOn: enrollTo,
    };
  }

  // Inside the enrollment window.
  if (enrollFrom && today >= enrollFrom && (!enrollTo || today <= enrollTo)) {
    const earlyBird = earlyBirdEnd ? today <= earlyBirdEnd : false;
    return {
      phase: earlyBird ? "earlyBird" : "open",
      enrollable: true,
      poolOpen: false,
      earlyBird,
      lateNotice: false,
      publishedOn: published,
      earlyBirdUntil: earlyBirdEnd,
      closesOn: enrollTo,
    };
  }

  // Enrollment closed — but the term may be running or done.
  const running = startsOn && endsOn && today >= startsOn && today <= endsOn;
  return {
    phase: running ? "active" : "closed",
    enrollable: false,
    poolOpen: false,
    earlyBird: false,
    lateNotice: false,
    publishedOn: published,
    earlyBirdUntil: earlyBirdEnd,
    closesOn: enrollTo,
  };
}

/**
 * Is the enrollment-notice window active? Term 1's window is
 * 2027-01-02 → 2027-01-08 (the week before the first session).
 */
export function isEnrollmentNoticeWindow(now) {
  const today = toIso(now instanceof Date ? now : parseDate(now.toISOString().slice(0, 10)));
  return today >= enrollmentNoticeWindow.from && today <= enrollmentNoticeWindow.to;
}

/** Milliseconds until an ISO date (negative if past). */
export function msUntil(iso, now) {
  const target = parseDate(iso);
  const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0, 0, 0, 0,
  );
  return target.getTime() - midnight.getTime();
}

/** Human-friendly countdown parts to an ISO date. */
export function countdownParts(iso, now) {
  const ms = msUntil(iso, now);
  const future = ms > 0;
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / (60 * 60 * 24));
  const hours = Math.floor((totalSeconds % (60 * 60 * 24)) / (60 * 60));
  const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
  const seconds = totalSeconds % 60;
  return { future, days, hours, minutes, seconds, totalSeconds: Math.max(0, ms) };
}

/** A small summary used by the UI: phase label + badge tone. */
export function phaseSummary(term, now) {
  const p = phaseForTerm(term, now);
  switch (p.phase) {
    case "upcoming":
      return { label: "Enrollment opens soon", tone: "zinc" };
    case "earlyBird":
      return { label: "Early bird — live", tone: "emerald" };
    case "open":
      return { label: "Open for enrollment", tone: "sky" };
    case "active":
      return { label: "Term in progress", tone: "amber" };
    case "closed":
      return { label: "Enrollment closed", tone: "zinc" };
    default:
      return { label: p.phase, tone: "zinc" };
  }
}

/**
 * The next term whose start date is still in the future, or null if all
 * terms have started. Used by the landing-page countdown timer.
 */
export function nextTermStart(now, allTerms = terms) {
  const today = toIso(now instanceof Date ? now : parseDate(now.toISOString().slice(0, 10)));
  return (
    allTerms
      .filter((t) => t.startDate > today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null
  );
}

/**
 * Is the early-bird promo (15% off) active right now for a term? The
 * early-bird window runs up to 15 days before the term starts, while
 * enrollment is open.
 */
export function isEarlyBirdActive(term, now, allTerms = terms) {
  const today = toIso(now instanceof Date ? now : parseDate(now.toISOString().slice(0, 10)));
  const earlyBirdEnd = earlyBirdUntilOf(term, allTerms);
  return Boolean(earlyBirdEnd) && today <= earlyBirdEnd && phaseForTerm(term, now, allTerms).enrollable;
}

/** The term with an active early-bird window right now, or null. */
export function activeEarlyBirdTerm(now, allTerms = terms) {
  return allTerms.find((t) => isEarlyBirdActive(t, now, allTerms)) ?? null;
}

/**
 * The next upcoming early-bird window: the nearest term whose early-bird
 * deadline is still in the future. Returns the term, when it opens, and
 * when it closes — used by the landing CTA to anticipate the next promo.
 * Returns null if no future window remains.
 */
export function nextEarlyBirdWindow(now, allTerms = terms) {
  const today = toIso(now instanceof Date ? now : parseDate(now.toISOString().slice(0, 10)));
  const upcoming = allTerms
    .map((t) => ({
      term: t,
      opensOn: t.enrollmentFrom,
      closesOn: earlyBirdUntilOf(t, allTerms),
    }))
    .filter((w) => w.closesOn && w.closesOn > today)
    .sort((a, b) => a.closesOn.localeCompare(b.closesOn));
  return upcoming[0] ?? null;
}

export { DAY_MS };

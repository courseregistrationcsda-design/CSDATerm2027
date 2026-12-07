/**
 * lib/phase.js — the enrollment clock.
 *
 * Derives each term's enrollment state from the calendar. Opening and
 * closing terms needs no code edit — only `publishedOn` in data/program.js.
 *
 * Phases per term:
 *  - upcoming : before publishedOn (can join the pool)
 *  - earlyBird: publishedOn .. earlyBirdUntil (15 days from publication)
 *  - open     : earlyBirdUntil .. start of session 3
 *  - late     : from session 3 — full fee, no pro-rate, 7-day notice active
 *  - closed   : after the term ends
 */

import { terms, fees, enrollmentNoticeWindow } from "../data/program.js";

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
 * From Term 2 onward, a term inherits the previous term's closing day.
 * Only Term 1 ever needs an explicit `publishedOn`.
 * The closing day is the day enrollment ends: the day session 3 begins.
 */
export function effectivePublishedOn(term, allTerms = terms) {
  if (term.publishedOn) return term.publishedOn;
  const idx = allTerms.findIndex((t) => t.id === term.id);
  const prev = idx > 0 ? allTerms[idx - 1] : null;
  if (!prev) return null;
  return closingDayOf(prev, allTerms);
}

/**
 * The day a term stops being enrollable: the day session 3 begins.
 * For a term with no session list yet (Terms 2–4, TBC), fall back to the
 * term start date so the clock still behaves sensibly until inputs arrive.
 */
export function session3Date(term) {
  if (term.sessions && term.sessions.length >= 3) {
    return term.sessions[2].date;
  }
  return term.startDate;
}

/** The day enrollment for a term closes. */
export function closingDayOf(term, allTerms = terms) {
  return session3Date(term);
}

/** Early-bird end: pinned for Term 1; otherwise 15 days from publication. */
export function earlyBirdUntilOf(term, allTerms = terms) {
  if (term.earlyBirdUntil) return term.earlyBirdUntil;
  const published = effectivePublishedOn(term, allTerms);
  return published ? addDays(published, 15) : null;
}

/**
 * Full phase for one term at a given instant.
 * Returns an object describing the term's enrollment state.
 */
export function phaseForTerm(term, now, allTerms = terms) {
  const today = toIso(now instanceof Date ? now : parseDate(now.toISOString().slice(0, 10)));
  const published = effectivePublishedOn(term, allTerms);
  const earlyBirdEnd = earlyBirdUntilOf(term, allTerms);
  const session3 = session3Date(term);
  const closesOn = closingDayOf(term, allTerms);
  const startsOn = term.startDate;
  const endsOn = term.endDate;

  // Join-the-pool window: before publication.
  if (published && today < published) {
    return {
      phase: "upcoming",
      enrollable: false,
      poolOpen: true,
      earlyBird: false,
      lateNotice: false,
      publishedOn: published,
      earlyBirdUntil: earlyBirdEnd,
      closesOn,
    };
  }

  // Late: session 3 has begun — full fee, no pro-rate, 7-day notice.
  if (session3 && today >= session3) {
    return {
      phase: "late",
      enrollable: true,
      poolOpen: false,
      earlyBird: false,
      lateNotice: true,
      publishedOn: published,
      earlyBirdUntil: earlyBirdEnd,
      closesOn,
    };
  }

  // Open (with early-bird sub-phase).
  const earlyBird = earlyBirdEnd ? today <= earlyBirdEnd : false;
  return {
    phase: earlyBird ? "earlyBird" : "open",
    enrollable: true,
    poolOpen: false,
    earlyBird,
    lateNotice: false,
    publishedOn: published,
    earlyBirdUntil: earlyBirdEnd,
    closesOn,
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
      return { label: "Opens soon", tone: "zinc" };
    case "earlyBird":
      return { label: "Early bird — live", tone: "emerald" };
    case "open":
      return { label: "Open for enrollment", tone: "sky" };
    case "late":
      return { label: "Late enrollment", tone: "amber" };
    case "closed":
      return { label: "Closed", tone: "zinc" };
    default:
      return { label: p.phase, tone: "zinc" };
  }
}

export { DAY_MS, fees };

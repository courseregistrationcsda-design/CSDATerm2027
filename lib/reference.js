/**
 * lib/reference.js — the single generator for human-readable reference IDs.
 *
 * Format: CSDA-2027-<6-char base36 timestamp><3-char base36 random>
 * e.g. CSDA-2027-M3F2Q1K8X. Every handler (enroll, pool, Terminal fallback)
 * calls this one function, so the format can never drift between surfaces.
 */

/** Generate a predictable, human-readable reference number. */
export function makeReference() {
  const ts = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `CSDA-2027-${ts}${rand}`;
}

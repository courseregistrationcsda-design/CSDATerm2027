/**
 * lib/enrolled.ts — a lightweight, client-only record that a seat has
 * been reserved through the Enroll screen.
 *
 * The app has no database or login. Once a visitor completes the enroll
 * wizard and the registrar confirmation is created, we persist a marker
 * in localStorage so the absence slip (an enrolled-students-only
 * feature) can be gated without a backend.
 *
 * The marker is intentionally non-sensitive: it holds only the student
 * name and the enrollment reference — no email, payment, or identity
 * beyond what the user themselves typed.
 */

const KEY = "csda.enrolled.v1";

export interface EnrolledMarker {
  student: string;
  reference: string;
  enrolledAt: string;
}

export function getEnrolled(): EnrolledMarker | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.student === "string" &&
      typeof parsed.reference === "string"
    ) {
      return parsed as EnrolledMarker;
    }
    return null;
  } catch {
    return null;
  }
}

export function setEnrolled(marker: EnrolledMarker): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(marker));
  } catch {
    // Storage may be unavailable (private mode, quota). The absence slip
    // gate simply stays closed in that case — enrollment still succeeded.
  }
}

export function clearEnrolled(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // no-op
  }
}

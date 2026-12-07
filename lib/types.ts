/**
 * Domain types for the CSDA 2027 Term class app.
 *
 * These describe the shape of the data the app renders. When real inputs
 * arrive, they should conform to these types — no component changes needed.
 */

/** A term (e. 2027 first term). */
export interface Term {
  id: string;
  name: string;
  /** ISO date strings, e. "2027-01-15". */
  startDate: string;
  endDate: string;
  /** Key term-level facts shown to students (placeholder until inputs arrive). */
  highlights: string[];
}

/** Day-of-week identifiers used in section schedules. */
export type Weekday =
  | "MON"
  | "TUE"
  | "WED"
  | "THU"
  | "FRI"
  | "SAT"
  | "SUN";

/** A scheduled meeting for a section. */
export interface ScheduleItem {
  weekday: Weekday;
  /** "08:30" — 24h time. */
  startTime: string;
  endTime: string;
  room: string;
}

/** A class section (a course offering students can enroll in). */
export interface Section {
  id: string;
  /** Display label, e. "Section A". */
  label: string;
  schedule: ScheduleItem[];
  instructor: string;
  capacity: number;
  enrolled: number;
}

/** A course offered in the term. */
export interface Course {
  id: string;
  code: string; // e. "CSDA 101"
  title: string;
  description: string;
  credits: number;
  sections: Section[];
}

/** A news / announcement item shown on the home page. */
export interface Announcement {
  id: string;
  title: string;
  body: string;
  /** ISO date string. */
  date: string;
}

/** A block of "what you need to know" info for the info page. */
export interface InfoBlock {
  id: string;
  title: string;
  paragraphs: string[];
}

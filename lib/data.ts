import type {
  Announcement,
  Course,
  InfoBlock,
  Term,
} from "./types";

/**
 * PLACEHOLDER DATA — replace with real inputs when they arrive.
 *
 * Everything the app renders comes from this module, so real inputs only
 * need to be dropped in here (or in a data source behind the same functions).
 */

export const term: Term = {
  id: "2027-term-1",
  name: "CSDA 2027 — First Term",
  startDate: "2027-01-15",
  endDate: "2027-05-21",
  highlights: [
    "Registration opens for all returning students",
    "New course offerings released for the 2027 term",
    "Consultation windows available before classes begin",
  ],
};

/**
 * Placeholder courses. Structure mirrors the real input format defined in
 * `lib/types.ts`.
 */
export const courses: Course[] = [
  {
    id: "csda-101",
    code: "CSDA 101",
    title: "Foundations of Data & Computation",
    description:
      "Introductory course covering the core concepts of data organization, computation, and algorithmic thinking.",
    credits: 3,
    sections: [
      {
        id: "csda-101-a",
        label: "Section A",
        schedule: [
          { weekday: "MON", startTime: "08:30", endTime: "10:00", room: "Lab 1" },
          { weekday: "WED", startTime: "08:30", endTime: "10:00", room: "Lab 1" },
        ],
        instructor: "TBD",
        capacity: 40,
        enrolled: 0,
      },
      {
        id: "csda-101-b",
        label: "Section B",
        schedule: [
          { weekday: "TUE", startTime: "13:00", endTime: "14:30", room: "Lab 2" },
          { weekday: "THU", startTime: "13:00", endTime: "14:30", room: "Lab 2" },
        ],
        instructor: "TBD",
        capacity: 40,
        enrolled: 0,
      },
    ],
  },
  {
    id: "csda-201",
    code: "CSDA 201",
    title: "Data Structures & Analysis",
    description:
      "Data structures, algorithms, and the analytical methods used to evaluate computational solutions.",
    credits: 3,
    sections: [
      {
        id: "csda-201-a",
        label: "Section A",
        schedule: [
          { weekday: "MON", startTime: "10:30", endTime: "12:00", room: "Rm 301" },
          { weekday: "WED", startTime: "10:30", endTime: "12:00", room: "Rm 301" },
        ],
        instructor: "TBD",
        capacity: 35,
        enrolled: 0,
      },
    ],
  },
  {
    id: "csda-301",
    code: "CSDA 301",
    title: "Applied Data Systems Project",
    description:
      "Hands-on project course where students build a complete data-driven application from requirement to deployment.",
    credits: 3,
    sections: [
      {
        id: "csda-301-a",
        label: "Section A",
        schedule: [
          { weekday: "FRI", startTime: "15:00", endTime: "17:30", room: "Studio 1" },
        ],
        instructor: "TBD",
        capacity: 24,
        enrolled: 0,
      },
    ],
  },
];

export const announcements: Announcement[] = [
  {
    id: "ann-1",
    title: "2027 Term course offerings are now published",
    body: "Browse the full course list under Courses and plan your term ahead of registration.",
    date: "2027-12-01",
  },
  {
    id: "ann-2",
    title: "Registration window dates to be announced",
    body: "Registration for the 2027 term will open once the final schedule is confirmed. Check back here for updates.",
    date: "2027-12-01",
  },
];

export const infoBlocks: InfoBlock[] = [
  {
    id: "term-dates",
    title: "Term dates",
    paragraphs: [
      "The 2027 first term runs from the start date to the end date shown on the home page.",
      "All deadlines and schedules reference these term dates.",
    ],
  },
  {
    id: "how-to-register",
    title: "How to register",
    paragraphs: [
      "Registration details are provided on the Register page.",
      "This section will be filled in with the exact steps once the registration inputs are confirmed.",
    ],
  },
  {
    id: "policies",
    title: "Academic policies",
    paragraphs: [
      "Course load limits, withdrawal rules, and grading policies apply to all 2027 term enrollments.",
      "Policy text will be added here once the official inputs are provided.",
    ],
  },
  {
    id: "support",
    title: "Who to contact",
    paragraphs: [
      "For registration and scheduling questions, reach the department office during consultation hours.",
      "Contact details and consultation hours will be listed here when inputs arrive.",
    ],
  },
];

/** Look up a course by id; returns undefined when not found. */
export function getCourseById(id: string): Course | undefined {
  return courses.find((course) => course.id === id);
}

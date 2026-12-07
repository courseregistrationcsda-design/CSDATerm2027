/**
 * data/program.js — the single source of truth.
 *
 * Every price, date, session, paragraph and fact on the site lives here.
 * The pages, the quote engine, the emails and the receipts all read from
 * this file. Change a price, a date or a paragraph here and nowhere else,
 * then run `npm run check`.
 *
 * Facts sourced from the CSDA handover (2027 program, Bookreative Edition).
 * Values marked TBC are genuinely unknown in the handover and must be
 * confirmed with the school before being filled in.
 */

export const school = {
  name: "Cordillera School of Digital Arts",
  shortName: "CSDA",
  program: "Creative Digital Arts Program",
  edition: "Bookreative Edition",
  address:
    "3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio 2600",
  facebook: "https://facebook.com/CordilleraSchoolofDigitalArts",
  messenger: "https://m.me/CordilleraSchoolofDigitalArts",
  enrollmentInbox: "horizonenrollments.csda@gmail.com",
  partners: ["DTI", "SSF"],
  // Registrar contacts — each keeps its own number. Never mix these up.
  contacts: [
    {
      name: "Noelle Quitos",
      role: "Registrar",
      tel: "0956 5977 279",
      telHref: "+639565977279",
    },
    {
      name: "Jofel Valencia",
      role: "Registrar",
      tel: "0925 787 4791",
      telHref: "+639257874791",
    },
  ],
  // school.phone / phoneDisplay is Jofel's number, per the handover.
  phone: "0925 787 4791",
  phoneHref: "+639257874791",
  phoneDisplay: "0925 787 4791",
};

export const discordUrl = "https://discord.gg/auw6AT5pXV";

/** Term themes are a design choice (poster colours); dates are facts. */
export const terms = [
  {
    id: "term-1",
    index: 1,
    name: "Creative Writing",
    color: "#c2410c",
    startDate: "2027-01-09",
    endDate: "2027-03-06",
    // Term 1 was published and its early-bird deadline is pinned (advertised).
    publishedOn: "2026-11-01",
    earlyBirdUntil: "2026-12-15",
    // Mid-term break: Feb 27 is skipped; session 8 moves to Mar 6.
    breakDates: ["2027-02-27"],
    sessions: [
      { date: "2027-01-09", topic: "TBC" },
      { date: "2027-01-16", topic: "TBC" },
      { date: "2027-01-23", topic: "TBC" },
      { date: "2027-01-30", topic: "TBC" },
      { date: "2027-02-06", topic: "TBC" },
      { date: "2027-02-13", topic: "TBC" },
      { date: "2027-02-20", topic: "TBC" },
      { date: "2027-03-06", topic: "TBC" },
    ],
    note: "Mid-term break on Feb 27; session 8 moves to Mar 6.",
  },
  {
    id: "term-2",
    index: 2,
    name: "Illustration",
    color: "#0e7490",
    startDate: "2027-03-13",
    endDate: "2027-05-15",
    // publishedOn is inherited from Term 1's closing day by lib/phase.js.
    publishedOn: null,
    earlyBirdUntil: null,
    breakDates: [],
    sessions: [], // Session dates for Terms 2-4 are TBC in the handover.
    note: "Eight Saturdays, 9:00 AM – 12:00 PM. Session dates to be confirmed.",
  },
  {
    id: "term-3",
    index: 3,
    name: "Bookreative!",
    color: "#7c3aed",
    startDate: "2027-05-22",
    endDate: "2027-07-17",
    publishedOn: null,
    earlyBirdUntil: null,
    breakDates: [],
    sessions: [],
    note: "Eight Saturdays, 9:00 AM – 12:00 PM. Session dates to be confirmed.",
  },
  {
    id: "term-4",
    index: 4,
    name: "Graphic Design",
    color: "#15803d",
    startDate: "2027-07-24",
    endDate: "2027-09-18",
    publishedOn: null,
    earlyBirdUntil: null,
    breakDates: [],
    sessions: [],
    note: "Eight Saturdays, 9:00 AM – 12:00 PM. Session dates to be confirmed.",
  },
];

/** Program facts that appear as the four home key facts. */
export const keyFacts = [
  "8 Saturdays per term",
  "9:00 AM – 12:00 PM",
  "Juniors 8–11 · Teens 12+",
  "Four terms across 2027",
];

/** Enrollment notice window (Term 1): 2027-01-02 → 2027-01-08. */
export const enrollmentNoticeWindow = {
  from: "2027-01-02",
  to: "2027-01-08",
};

export const sessionTime = "9:00 AM – 12:00 PM";

export const fees = {
  perSession: 650,
  term: 5200,
  earlyBird: 4420, // 15% off — save ₱780
  earlyBirdSave: 780,
  combo: 9100, // 12.5% off — save ₱1,300 (16 sessions)
  comboSave: 1300,
  comboSessions: 16,
  fullYear: 17000, // save ₱3,800 (32 sessions)
  fullYearSave: 3800,
  fullYearSessions: 32,
  sessionsPerTerm: 8,
  termCount: 4,
  siblingDiscountPercent: 10,
  siblingTermPrice: 4680, // 10% off the single-term price
  legacyDiscountPercent: 20,
  legacyTwoTerms: 8320, // 20% off 2 × ₱5,200
  legacyFourTerms: 16640, // 20% off 4 × ₱5,200
  testDrive: 1000,
  testDriveAdminFee: 350,
};

export const payment = {
  bank: "Security Bank Corporation",
  accountName: "Cordillera School of Digital Arts, Inc.",
  accountNumber: "0000007820893",
  /** The order is fixed and must not be shortened. */
  order: [
    "Call the registrar first",
    "Confirm the amount",
    "Only then pay",
    "Screenshot the slip",
    "Reply to the confirmation email with it",
  ],
  notice:
    "Do not send money before you have spoken to a registrar. A seat is not " +
    "verified until that call happens, and CSDA will never ask you to " +
    "deposit to a personal account.",
};

export const policies = {
  refund:
    "Before the 3rd session → 50% refund. After the 3rd session → nothing. " +
    "Test Drive: same, less the ₱350 admin fee.",
};

/** Seven common questions. Answers are TBC until the school supplies them. */
export const faqs = [
  { q: "FAQ 1 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
  { q: "FAQ 2 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
  { q: "FAQ 3 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
  { q: "FAQ 4 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
  { q: "FAQ 5 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
  { q: "FAQ 6 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
  { q: "FAQ 7 — to be confirmed", a: "TBC — answer to be added when the FAQ inputs arrive." },
];

export const getTermById = (id) => terms.find((term) => term.id === id);

/**
 * data/program.js — the single source of truth.
 *
 * Every price, date, session, paragraph and fact on the site lives here.
 * The pages, the quote engine, the emails and the receipts all read from
 * this file. Change a price, a date or a paragraph here and nowhere else,
 * then run `npm run check`.
 *
 * Program: CSDA 2027 Term Classes — Annual Term & Campaign Calendar.
 * Three 14-week terms, Mon/Wed/Fri. Fundamentals modules run Online in the
 * evening; the rest run Face-to-Face in Baguio.
 */

export const school = {
  name: "Cordillera School of Digital Arts",
  shortName: "CSDA",
  program: "CSDA 2027 Term Classes",
  edition: "Annual Term & Campaign Calendar",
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

/** The weekly class schedule and delivery formats. */
export const schedule = {
  days: ["Monday", "Wednesday", "Friday"],
  // Morning and afternoon run Face-to-Face; the evening fundamentals
  // modules run Online.
  timeSlots: [
    { label: "9:00 AM – 12:00 NN", start: "09:00", end: "12:00", mode: "F2F" },
    { label: "1:00 – 4:00 PM", start: "13:00", end: "16:00", mode: "F2F" },
    { label: "5:00 – 7:00 PM", start: "17:00", end: "19:00", mode: "Online" },
  ],
  format: "Face-to-Face (F2F) + Online",
};

/** Campaign anchors that repeat every term. */
export const campaignAnchors = [
  {
    id: "midterms",
    label: "Week 7 — Midterms",
    note: "Tease student progress around midterms to attract the next batch of enrollees.",
  },
  {
    id: "final-projects",
    label: "Week 12 — Final Projects",
    note: "Showcase final projects to attract the next batch of enrollees.",
  },
  {
    id: "promo-gaps",
    label: "Promo Gaps — 2 weeks between terms",
    note: "Built-in transition windows for open houses, trial classes, and portfolio showcases.",
  },
];

/**
 * The three 14-week terms. Each runs Mon/Wed/Fri → 3 days × 14 weeks =
 * 42 sessions. `enrollmentFrom`/`enrollmentTo` is the promo window when
 * the term is open for sign-ups.
 *
 * Each term carries its `modules`: a list with the module name, the
 * session count, the delivery mode (F2F or Online) and the time slot it
 * runs in. Module session counts always sum to 42.
 */
export const terms = [
  {
    id: "term-1",
    index: 1,
    name: "Character Concept Design to 3D",
    color: "#c2410c",
    startDate: "2027-01-11",
    endDate: "2027-04-17",
    weeks: 14,
    sessions: 42,
    // Pre-Term 1 enrollment & promo window: Dec – Jan 10.
    publishedOn: "2026-12-01",
    earlyBirdUntil: "2026-12-15",
    enrollmentFrom: "2026-12-01",
    enrollmentTo: "2027-01-10",
    modules: [
      { name: "Character Design Fundamentals", sessions: 7, mode: "Online", slot: "5:00 – 7:00 PM" },
      { name: "Concept Art for Character Design", sessions: 10, mode: "F2F", slot: "9:00 AM – 12:00 NN" },
      { name: "2D Character Animation", sessions: 10, mode: "F2F", slot: "1:00 – 4:00 PM" },
      { name: "3D Character Build and Rig", sessions: 15, mode: "F2F", slot: "9:00 AM – 12:00 NN" },
    ],
  },
  {
    id: "term-2",
    index: 2,
    name: "Original Content Production and Worldbuilding",
    color: "#0e7490",
    startDate: "2027-05-03",
    endDate: "2027-08-06",
    weeks: 14,
    sessions: 42,
    // Enrollment opens during Term Break 1 promo window (Apr 18 – May 2).
    publishedOn: null,
    earlyBirdUntil: null,
    enrollmentFrom: "2027-04-18",
    enrollmentTo: "2027-05-02",
    modules: [
      { name: "Prop and Environment Design Fundamentals", sessions: 7, mode: "Online", slot: "5:00 – 7:00 PM" },
      { name: "Visual Development (incl. Storytelling & Creative Writing)", sessions: 10, mode: "F2F", slot: "9:00 AM – 12:00 NN" },
      { name: "2D Background Design", sessions: 10, mode: "F2F", slot: "1:00 – 4:00 PM" },
      { name: "3D Environment Build", sessions: 15, mode: "F2F", slot: "9:00 AM – 12:00 NN" },
    ],
  },
  {
    id: "term-3",
    index: 3,
    name: "Animation Production: 2D to 3D",
    color: "#7c3aed",
    startDate: "2027-08-23",
    endDate: "2027-11-27",
    weeks: 14,
    sessions: 42,
    // Enrollment opens during Term Break 2 promo window (Aug 7 – Aug 22).
    publishedOn: null,
    earlyBirdUntil: null,
    enrollmentFrom: "2027-08-07",
    enrollmentTo: "2027-08-22",
    culminatingOutput: "Final Capstone — Original Animated Short",
    modules: [
      { name: "Animation Fundamentals", sessions: 7, mode: "Online", slot: "5:00 – 7:00 PM" },
      { name: "2D Animation", sessions: 10, mode: "F2F", slot: "9:00 AM – 12:00 NN" },
      { name: "Japanese Animation", sessions: 10, mode: "F2F", slot: "1:00 – 4:00 PM" },
      { name: "3D Animation", sessions: 15, mode: "F2F", slot: "9:00 AM – 12:00 NN" },
    ],
  },
];

/** The calendar phases (pre-term, breaks, year-end). */
export const phases = [
  {
    name: "Pre-Term 1",
    period: "Dec – Jan 10",
    activity: "Enrollment & Promo Window",
    milestone: "Final push for Term 1 sign-ups; early-bird offers",
  },
  {
    name: "Term 1",
    period: "Jan 11 – Apr 17",
    activity: "Character Concept Design to 3D",
    milestone: "14 weeks / 42 sessions",
  },
  {
    name: "Term Break 1",
    period: "Apr 18 – May 2",
    activity: "2-Week Break (Promo Window)",
    milestone: "Showcase Term 1 student outputs; launch Term 2 enrollment campaign",
  },
  {
    name: "Term 2",
    period: "May 3 – Aug 6",
    activity: "Original Content Production and Worldbuilding",
    milestone: "14 weeks / 42 sessions",
  },
  {
    name: "Term Break 2",
    period: "Aug 7 – Aug 22",
    activity: "2-Week Break (Promo Window)",
    milestone: "Highlight Worldbuilding projects; push final enrollment for Term 3",
  },
  {
    name: "Term 3",
    period: "Aug 23 – Nov 27",
    activity: "Animation Production: 2D to 3D",
    milestone: "14 weeks / 42 sessions · Final Capstone Animated Short",
  },
  {
    name: "Year-End",
    period: "Nov 28 – Dec 31",
    activity: "Year-End Showcase & Pre-Enrollment",
    milestone: "Demo reel showcase; bundle promos for next year's cycle",
  },
];

/** Enrollment notice window (Term 1): 2027-01-02 → 2027-01-08. */
export const enrollmentNoticeWindow = {
  from: "2027-01-02",
  to: "2027-01-08",
};

/** Program facts that appear as the home key facts. */
export const keyFacts = [
  `${schedule.days.join(" · ")}`,
  schedule.timeSlots.map((t) => t.label).join(" / "),
  schedule.format,
  "3 terms · 14 weeks · 42 sessions each",
];

export const sessionTime = schedule.timeSlots.map((t) => t.label).join(" / ");

export const fees = {
  perSession: 650,
  term: 5200,
  earlyBird: 4420, // 15% off — save ₱780
  earlyBirdSave: 780,
  combo: 9100, // 12.5% off — save ₱1,300
  comboSave: 1300,
  comboSessions: 84, // 2 terms × 42 sessions
  fullYear: 17000, // save ₱3,800
  fullYearSave: 3800,
  fullYearSessions: 126, // 3 terms × 42 sessions
  sessionsPerTerm: 42,
  termCount: 3,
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

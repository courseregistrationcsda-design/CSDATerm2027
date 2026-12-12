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

/**
 * The 2027 non-class days. Classes run Mon/Wed/Fri; these are the days
 * the studio is closed, so the session calendar skips them.
 *
 * The standalone build (index.html) carries its own copy of this list
 * because it is a self-contained file — scripts/check.js asserts the two
 * agree, so they cannot drift apart.
 */
export const holidays = [
  "2027-01-01", // New Year's Day
  "2027-03-26", // Good Friday
  "2027-04-09", // Araw ng Kagitingan
  "2027-08-30", // National Heroes Day (last Monday of August)
  "2027-11-01", // All Saints' Day
  "2027-11-30", // Bonifacio Day
  "2027-12-25", // Christmas Day
];

/** Campaign anchors — things to look forward to, shown on the Terms tab. */
export const campaignAnchors = [
  {
    id: "midterms",
    label: "Week 7 — Midterms",
    note: "A checkpoint where students show their progress mid-term. A milestone to anticipate.",
  },
  {
    id: "final-projects",
    label: "Week 12 — Final Projects",
    note: "The culmination of each term — final projects and portfolio pieces are due.",
  },
  {
    id: "promo-gaps",
    label: "Promo Gaps — 2 weeks between terms",
    note: "Built-in breaks between terms for open houses, trial classes, and showcases.",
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
    endDate: "2027-04-21",
    weeks: 14,
    sessions: 42,
    // Holiday-adjusted: skips Mar 26 (Good Friday) and Apr 9 (Araw ng Kagitingan).
    holidays: ["2027-03-26", "2027-04-09"],
    // Term 1's early-bird offer closes on December 27, 2026 (auto-cutoff 07:00
    // Asia/Manila the next morning).
    publishedOn: "2026-12-01",
    earlyBirdUntil: "2026-12-27",
    enrollmentFrom: "2026-12-01",
    enrollmentTo: "2027-04-21",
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
    startDate: "2027-05-10",
    endDate: "2027-08-13",
    weeks: 14,
    sessions: 42,
    // No MWF holiday inside this window (May 1 and June 12 both fall on
    // Saturdays). Enrollment opens Jan 12, 2027; early bird runs until Apr 25.
    holidays: [],
    publishedOn: null,
    earlyBirdUntil: "2027-04-25",
    enrollmentFrom: "2027-01-12",
    enrollmentTo: "2027-08-13",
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
    startDate: "2027-09-03",
    endDate: "2027-12-17",
    weeks: 14,
    sessions: 42,
    // Holiday-adjusted: the Aug 30 opening and Sep 1 Baguio Charter Day are
    // both skipped, so the first class meets Fri Sep 3; Nov 1 and Dec 8 are
    // skipped too. Enrollment opens May 11, 2027; early bird ends Aug 15.
    holidays: ["2027-08-30", "2027-09-01", "2027-11-01", "2027-12-08"],
    publishedOn: null,
    earlyBirdUntil: "2027-08-15",
    enrollmentFrom: "2027-05-11",
    enrollmentTo: "2027-12-17",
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
    milestone: "Term 1 enrollment opens; early-bird promo runs",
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
    activity: "2-Week Break",
    milestone: "Term 2 enrollment opens",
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
    activity: "2-Week Break",
    milestone: "Term 3 enrollment opens",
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
    activity: "Year-End Showcase",
    milestone: "Demo reel showcase; next-year enrollment opens",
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
  // --- Base rates (per 42-session term) ---
  sessionsPerTerm: 42,
  termCount: 3,
  comboSessions: 84, // 2 × 42
  fullYearSessions: 126, // 3 × 42
  termF2F: 25270, // Face-to-Face regular block (42 sessions)
  termOnline: 27800, // Online / after-office (+10% markup)
  onlineMarkup: 10,

  // --- Bundle tiers (non-stackable: pick ONE) ---
  // Each tier: discount %, terms covered, eligibility.
  tiers: {
    single: {
      discount: 0,
      terms: 1,
      label: "Single Term (Regular Rate)",
      eligibility: "Standard rate for Term 1, 2, or 3 (42 sessions)",
    },
    barkada: {
      discount: 10,
      terms: 1,
      label: "Barkada / Sibling Bundle",
      eligibility: "2 or more friends or siblings enrolling together (per head)",
    },
    combo: {
      discount: 12.5,
      terms: 2,
      label: "2-Term Combo",
      eligibility: "Covers 84 sessions across any two terms",
    },
    earlyBird: {
      discount: 15,
      terms: 1,
      label: "Early Bird Term 1",
      eligibility: "Enroll and pay on or before December 15, 2026",
    },
    fullYear: {
      discount: 18,
      terms: 3,
      label: "Full-Year 3-Term Pipeline",
      eligibility: "Covers all 126 sessions through the Original Animated Short capstone",
    },
    legacy: {
      discount: 20,
      terms: 0, // scope set by the enrollee (1 term or full year)
      label: "CSDA Legacy Bundle",
      eligibility: "Past CSDA workshoppers, alumni, or immediate family",
    },
  },

  // --- Published bundle prices (F2F / Online) ---
  // price = round10(regularBase × (1 − discount/100))
  // online regular = round10(f2f regular × 1.10)
  bundles: {
    single: { f2f: 25270, online: 27800 },
    barkada: { f2f: 22740, online: 25020, save: { f2f: 2530, online: 2780 } },
    combo: {
      f2f: 44220,
      online: 48650,
      reg: { f2f: 50540, online: 55600 },
      save: { f2f: 6320, online: 6950 },
    },
    earlyBird: { f2f: 21480, online: 23630, save: { f2f: 3790, online: 4170 } },
    fullYear: {
      f2f: 62160,
      online: 68390,
      reg: { f2f: 75810, online: 83400 },
      save: { f2f: 13650, online: 15010 },
    },
    legacyTerm: { f2f: 20220, online: 22240, save: { f2f: 5050, online: 5560 } },
    legacyFullYear: { f2f: 60650, online: 66720, save: { f2f: 15160, online: 16680 } },
  },

  // --- Individual module rates (identical across all 3 terms) ---
  // 10% promo applies when 2+ modules are taken.
  modulePromoPercent: 10,
  modules: [
    {
      index: 1,
      sessions: 7,
      label: "Module 1 — Fundamentals",
      f2f: 4210,
      f2fPromo: 3790,
      online: 4630,
      onlinePromo: 4170,
    },
    {
      index: 2,
      sessions: 10,
      label: "Module 2 — Concept Art / VisDev / 2D Anim",
      f2f: 6020,
      f2fPromo: 5420,
      online: 6620,
      onlinePromo: 5960,
    },
    {
      index: 3,
      sessions: 10,
      label: "Module 3 — 2D Char Anim / 2D BG / Japanese Anim",
      f2f: 6020,
      f2fPromo: 5420,
      online: 6620,
      onlinePromo: 5960,
    },
    {
      index: 4,
      sessions: 15,
      label: "Module 4 — 3D Build & Rig / 3D Env / 3D Anim",
      f2f: 9030,
      f2fPromo: 8130,
      online: 9930,
      onlinePromo: 8940,
    },
  ],

  // --- Trial / test drive ---
  testDrive: 1500, // Week 1 reservation
  testDriveSessions: 3, // covers the first 3 online sessions of Module 1
  testDriveAttended: 1150, // covers attended sessions on opt-out
  testDriveAdminFee: 350, // admin fee on opt-out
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
  // Only one promotional discount tier applies per enrollee.
  nonStackable:
    "Only one promotional discount tier applies per enrollee. Tiers do not stack.",
  // Withdrawal: forfeit promo discounts, recompute attended sessions at the
  // standard base rate. 50% refund before the 3rd session.
  withdrawal:
    "Dropping out before the 3rd session → 50% refund. Promotional discounts " +
    "are forfeited and attended sessions are recomputed at the standard base rate. " +
    "After the 3rd session → no refund.",
  refund:
    "50% refund before the 3rd session. After the 3rd session → no refund. " +
    "Test Drive: same rule, less the ₱350 admin fee (₱1,150 covers the 3 " +
    "attended sessions).",
  // Value-added perk instead of stacked cash discounts.
  perks: [
    "Free off-peak studio lab access — workstation and pen-display practice hours at the Upper Bonifacio Studio Lab outside class blocks (valued at ₱80/hr).",
  ],
};

/**
 * FAQs grouped by category. Answers may contain multiple lines; lines
 * starting with "• " render as bullets.
 */
export const faqCategories = [
  "General & Program Track",
  "Schedules & Hybrid Delivery",
  "Equipment & Studio Perks",
  "Tuition, Test Drive & Discounts",
  "Enrollment, Payment & Refund Policies",
];

export const faqs = [
  {
    category: "General & Program Track",
    q: "What is the 2027 Weekday Masterclass Pipeline, and who is it for?",
    a: "It is a 3-term career and portfolio program at our Baguio City Studio Lab built for senior high/college students, gap-year creatives, career shifters, and working professionals who want studio-level training in Character Design, Worldbuilding, and 2D/3D Animation without relocating to Manila.",
  },
  {
    category: "General & Program Track",
    q: "Do I need prior art or 3D experience to join?",
    a: "No. Every term begins with a 7-session Fundamentals module designed to build your core drawing, perspective, or animation basics from the ground up before moving into advanced studio production. If you already have experience, you can also enroll modularly in intermediate 2D or 3D modules.",
  },
  {
    category: "General & Program Track",
    q: "Where are classes held?",
    a: "Face-to-face classes take place at the Cordillera School of Digital Arts (CSDA) Studio Lab, 3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio City.",
  },
  {
    category: "Schedules & Hybrid Delivery",
    q: "How does the Weekday Masterclass schedule work?",
    a: "Each of the three 14-week terms (42 sessions each) runs Monday, Wednesday, and Friday (MWF) using a hybrid-to-studio funnel:\n• Module 1 (7 Sessions — Online): Runs 5:00 PM – 7:00 PM MWF so you can ease in from home—whether you're in Baguio, La Trinidad, Itogon, or Tuba—while finalizing your semester or work schedule.\n• Modules 2–4 (35 Sessions — Face-to-Face): Shifts to our Upper Bonifacio Studio Lab with Morning (9:00 AM – 12:00 NN) and Afternoon (1:00 PM – 4:00 PM) blocks.\n• Need evening or fully online hours? An After-Office / Online MWF track is available for Modules 2–4 with a +10% schedule markup.",
  },
  {
    category: "Schedules & Hybrid Delivery",
    q: "When do the 2027 terms start?",
    a: "• Term 1 (Character): Starts Monday, January 11, 2027\n• Term 2 (Worldbuilding): Starts Monday, May 3, 2027\n• Term 3 (Animation): Starts Monday, August 23, 2027",
  },
  {
    category: "Schedules & Hybrid Delivery",
    q: "What happens if I miss a class?",
    a: "Every session is recorded and uploaded online so missing a day never means falling behind. Enrolled students simply submit a quick Online Absence Slip with their name, date, and reason to access the session replay and catch-up instructions.",
  },
  {
    category: "Equipment & Studio Perks",
    q: "Do I need to buy an expensive laptop or drawing tablet before enrolling?",
    a: "No—especially if you attend Face-to-Face. Our Upper Bonifacio Studio Lab is equipped with studio workstations and pen displays. Active enrollees also get FREE Off-Peak Studio Lab Access (valued at ₱80/hr) outside class hours so you can complete your 2D and 3D assignments on campus without buying gear upfront. (For online sessions, a basic PC/laptop and entry-level pen tablet are recommended.)",
  },
  {
    category: "Equipment & Studio Perks",
    q: "What will I actually finish by the end of each term?",
    a: "Every module ends with concrete, studio-ready portfolio deliverables:\n• Term 1 (Character): 12+ pieces including anatomy studies, turnarounds, splash art, walk/run cycles, and a rigged 3D character.\n• Term 2 (Worldbuilding): Prop sheets, visual development color keys, 2D backgrounds, and a lit, textured 3D environment.\n• Term 3 (Animation): 2D cutout sequences, Japanese animation (genga/douga + VFX), 3D character acting, and an Original Animated Short capstone.",
  },
  {
    category: "Tuition, Test Drive & Discounts",
    q: "How much is tuition, and can I enroll one module or term at a time?",
    a: "Yes—there is zero multi-year lock-in.\n• Full 42-Session Term: ₱25,270 Face-to-Face | ₱27,800 Online / After-Office.\n• Individual Modules: Start at ₱4,210 F2F (₱4,630 Online) for 7-session Fundamentals, ₱6,020 F2F (₱6,620 Online) for 10-session 2D modules, and ₱9,030 F2F (₱9,930 Online) for 15-session 3D modules.",
  },
  {
    category: "Tuition, Test Drive & Discounts",
    q: "Can I try the class before committing to a full term?",
    a: "Yes! We offer a Week 1 Online Test Drive for ₱1,500, covering the first 3 online sessions of Module 1. If you enroll in a full term afterward, the entire ₱1,500 is deducted from your balance. (If you decide not to continue after Session 3, ₱1,150 covers your attended sessions and ₱350 serves as an admin fee.)",
  },
  {
    category: "Tuition, Test Drive & Discounts",
    q: "What discounts and bundles are available right now?",
    a: "• 15% OFF Early Bird Term 1 (Deadline: December 27, 2026): ₱21,480 F2F (₱23,630 Online) — Save up to ₱4,170.\n• 18% OFF Full-Year 3-Term Pipeline: ₱62,160 F2F (₱68,390 Online) for all 126 sessions across Terms 1–3 — Save up to ₱15,010.\n• 12.5% OFF 2-Term Combo: ₱44,220 F2F (₱48,650 Online) for any 2 terms (84 sessions) — Save up to ₱6,950.\n• 10% OFF Barkada / Sibling Bundle: ₱22,740 F2F (₱25,020 Online) per head when 2 or more friends or siblings enroll together.\n• 20% OFF CSDA Legacy Bundle: Exclusive to past CSDA workshoppers, alumni, and immediate family (₱20,220 F2F / ₱22,240 Online for 1 term; ₱60,650 F2F / ₱66,720 Online for the Full Year).\n• (Note: Promotional discounts are non-stackable—one promo tier applies per enrollee.)",
  },
  {
    category: "Enrollment, Payment & Refund Policies",
    q: "How do I reserve a seat? Do I pay online immediately?",
    a: "Nothing is charged upfront on our reservation form. Simply submit your preferred term/module and schedule, and our registrars (Noelle Quitos: 0956 5977 279 or Jofel Valencia: 0925 787 4791) will call you to confirm your slot and send official payment instructions via horizonenrollments.csda@gmail.com.",
  },
  {
    category: "Enrollment, Payment & Refund Policies",
    q: "What is your refund and withdrawal policy?",
    a: "• 50% Refund Guarantee: Enrollees who withdraw before the 3rd session are eligible for a 50% refund of term fees.\n• Discount Forfeiture Rule: Dropping out before the 3rd/4th session waives promotional bundle discounts, recomputing attended sessions at the standard per-session base rate (₱601.67 F2F / ₱661.90 Online).",
  },
];

export const getTermById = (id) => terms.find((term) => term.id === id);

/**
 * samples/build.js — regenerate the email samples.
 *
 * Renders both enrollment emails to samples/*.html so they can be read
 * in a browser. These samples are never sent — they exist for review.
 *
 * Run: node samples/build.js (or npm run samples)
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildQuote } from "../lib/quote.js";
import { registrarEmail, familyEmail } from "../lib/templates.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const quote = buildQuote({
  plan: "earlyBird",
  termId: "term-1",
  schedule: "full",
  siblings: 1,
  legacyFamily: false,
});

const context = {
  quote,
  student: "Sample Student",
  parentName: "Sample Parent",
  parentEmail: "sample.parent@example.com",
  parentPhone: "0917 000 0000",
  reference: "CSDA-2027-SAMPLE",
};

mkdirSync(__dirname, { recursive: true });

writeFileSync(
  join(__dirname, "enroll-registrar.html"),
  registrarEmail(context).html,
  "utf8",
);
writeFileSync(
  join(__dirname, "enroll-family.html"),
  familyEmail(context).html,
  "utf8",
);

console.log("samples regenerated:");
console.log("  samples/enroll-registrar.html");
console.log("  samples/enroll-family.html");

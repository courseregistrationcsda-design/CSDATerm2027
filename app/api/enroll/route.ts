/**
 * POST /api/enroll
 *
 * Rebuilds the quote on the server from the submitted choices (the price
 * in the email cannot be forged by editing the page), generates a
 * reference number, and sends the two enrollment emails at the same time.
 *
 * No card details are collected and nothing is charged. Enrollment details
 * arrive by email and are also forwarded to The Terminal for administration.
 */

import { buildQuote } from "@/lib/quote";
import { phaseForTerm } from "@/lib/phase";
import {
  sendEnrollmentEmails,
  SCHOOL_EMAIL,
  mailIdentity,
} from "@/lib/email";
import {
  registrarEmail,
  familyEmail,
  enrollmentSubject,
  familySubject,
  familyEmailTitle,
  verificationMode,
} from "@/lib/templates";
import { getTermById, school, policies } from "@/data/program";
import { waitUntil } from "@vercel/functions";
import { submitEnrollmentToTerminal } from "@/lib/terminal-submit";

const ENROLLMENT_FROM_EMAIL = "horizonenrollments.csda@gmail.com";
const REGISTRAR_REPLY_EMAIL = "courseregistration.csda@gmail.com";


/** Generate a tracking reference number (not a booking — a tracking ID). */
function generateReference() {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const year = new Date().getFullYear();
  return `CSDA-${year}-${rand}`;
}

/** Basic origin guard when ALLOWED_ORIGIN is configured. */
function originAllowed(request: Request) {
  const allowed = process.env.ALLOWED_ORIGIN;
  if (!allowed) return true;
  const origin = request.headers.get("origin");
  return origin === allowed;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const { plan, termId, schedule, mode, moduleIds, legacyScope, student, parentName, parentEmail, parentPhone } =
    body ?? {};

  // --- validate ----------------------------------------------------------
  if (!plan || !schedule || !student || !parentName || !parentEmail) {
    return Response.json({ ok: false, error: "Missing required fields" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
    return Response.json({ ok: false, error: "Invalid parent email" }, { status: 400 });
  }
  if (mode !== undefined && !["f2f", "online"].includes(mode)) {
    return Response.json({ ok: false, error: "Invalid delivery mode" }, { status: 400 });
  }
  if (moduleIds !== undefined) {
    if (!Array.isArray(moduleIds) || !moduleIds.every((i) => Number.isInteger(i) && i >= 1 && i <= 4)) {
      return Response.json({ ok: false, error: "Invalid module selection" }, { status: 400 });
    }
  }
  if (legacyScope !== undefined && !["term", "fullYear"].includes(legacyScope)) {
    return Response.json({ ok: false, error: "Invalid legacy scope" }, { status: 400 });
  }

  const term = getTermById(termId);
  if (!term) {
    return Response.json({ ok: false, error: "Unknown term" }, { status: 400 });
  }
  const phase = phaseForTerm(term, new Date());
  if (!phase.enrollable) {
    return Response.json(
      { ok: false, error: `Enrollment is not open for ${term.name} right now` },
      { status: 409 },
    );
  }
  // Early bird is only valid during the early-bird window.
  if (plan === "earlyBird" && !phase.earlyBird) {
    return Response.json(
      { ok: false, error: "Early bird has ended for this term" },
      { status: 409 },
    );
  }

  // --- rebuild the quote on the server ----------------------------------
  let quote;
  try {
    quote = buildQuote({
      plan,
      termId,
      schedule,
      mode: mode ?? "f2f",
      moduleIds: moduleIds ?? [],
      legacyScope: legacyScope ?? "term",
    });
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }

  const reference = generateReference();

  // Pool mode — the term is not open for enrollment yet, so the request
  // joins the pool and no payment is due. Mirrors api/enroll.js.
  const pool = phase.poolOpen ? phase.publishedOn || term.enrollmentFrom : false;

  // --- two emails, sent together ----------------------------------------
  let emails;
  try {
    emails = await sendEnrollmentEmails({
      parentEmail,
      registrarEmail: SCHOOL_EMAIL,
      subject: enrollmentSubject({ student, planLabel: quote.planLabel, pool, mode: verificationMode(quote, quote.planLabel) }),
      registrarText: registrarEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks: policies.perks }).text,
      registrarHtml: registrarEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks: policies.perks }).html,
      familyText: familyEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks: policies.perks }).text,
      familyHtml: familyEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks: policies.perks }).html,
      // The registrar copy keeps the bracketed tag; the family copy gets the
      // personal, untagged subject so it lands in Primary.
      familySubject: familySubject({ student, reference }),
      familyFromAddress: ENROLLMENT_FROM_EMAIL,
      familyReplyTo: REGISTRAR_REPLY_EMAIL,

      reference,
      student,
    });
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }

  // Forward the complete submitted form to The Terminal in background.
  // Vercel keeps this task alive without holding the confirmation response.
  try {
    const terminalFields = {
      ...body,
      ...(emails[1].sent ? {
        initial_email: {
          direction: "outbound",
          from: ENROLLMENT_FROM_EMAIL,
          reply_to: REGISTRAR_REPLY_EMAIL,
          to: parentEmail,
          subject: familySubject({ student, reference }),
          message_id: emails[1].messageId || null,
          text: familyEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks: policies.perks }).text,
        },
      } : {}),
    };
    waitUntil(submitEnrollmentToTerminal(terminalFields, reference, quote));
  } catch (err) {
    // Local/test runtimes may not provide a Vercel request context.
    console.error("[terminal:enrollment] background task unavailable", err instanceof Error ? err.message : "unknown error");
  }

  // The exact email the family receives — the in-app preview renders these
  // values instead of rebuilding the subject and sender in the browser.
  const identity = mailIdentity();

  return Response.json({
    ok: true,
    reference,
    quote,
    emails: {
      registrarSent: emails[0].sent,
      familySent: emails[1].sent,
      dryRun: emails[0].dryRun,
    },
    email: {
      subject: familySubject({ student, reference }),
      mode: verificationMode(quote, quote.planLabel),
      fromName: identity.fromName,
      fromAddress: ENROLLMENT_FROM_EMAIL,
      replyTo: REGISTRAR_REPLY_EMAIL,
      title: familyEmailTitle(pool),
      pool: Boolean(pool),
    },
    schoolInbox: school.enrollmentInbox,
  });
}

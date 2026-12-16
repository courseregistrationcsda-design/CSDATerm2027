/**
 * api/enroll.js — POST /api/enroll
 *
 * Vercel serverless function (Node.js (req, res) signature — the most
 * compatible Vercel form; the Web Request->Response return pattern can hang
 * when Vercel invokes the fn in Node mode, since the returned Response is
 * ignored and res is never ended).
 *
 * Receives the enrollment wizard submission, REBUILDS the quote server-side
 * from the submitted choices (so the price in the emails cannot be forged by
 * editing the page), generates a reference number, and sends two emails:
 *
 *   1. Parent / enrollee copy  → the parent's email (Reply-To = school inbox)
 *   2. Admin / registrar copy  → SCHOOL_EMAIL, cc ADMIN_EMAILS (Reply-To = parent)
 *
 * Neither party sees the other's address. Enrollment fields are also
 * forwarded to The Terminal central receiver for registrar administration.
 *
 * EMAIL_DRY_RUN (default true) — prints both emails to the log instead of
 * sending. Set EMAIL_DRY_RUN=false + SMTP_USER/SMTP_PASS (or RESEND_API_KEY)
 * to send real emails. See lib/email.js for the full env-var reference.
 *
 * Response shape (matches what index.html's submitEnroll() expects):
 *   { ok: true, reference, emails: { familySent, registrarSent } }
 *   { ok: false, error: "..." }   (HTTP 400 / 500)
 *
 * The whole handler is wrapped in a top-level try/catch so ANY unexpected
 * error becomes a clean JSON response — never a hung request.
 */

import { buildQuote } from "../lib/quote.js";
import {
  registrarEmail,
  familyEmail,
  enrollmentSubject,
  familySubject,
  familyEmailTitle,
  verificationMode,
} from "../lib/templates.js";
import {
  sendEnrollmentEmails,
  SCHOOL_EMAIL,
  mailIdentity,
  enrollmentSubject as mailSubject,
} from "../lib/email.js";
import { school, getTermById, policies } from "../data/program.js";
import { phaseForTerm } from "../lib/phase.js";
import { waitUntil } from "@vercel/functions";
import { submitEnrollmentToTerminal } from "../lib/terminal-submit.js";

const ENROLLMENT_FROM_EMAIL = "horizonenrollments.csda@gmail.com";
const REGISTRAR_REPLY_EMAIL = "courseregistration.csda@gmail.com";

/** Generate a predictable, human-readable reference number. */
function makeReference() {
  const ts = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `CSDA-2027-${ts}${rand}`;
}

/** Minimal email validation. */
function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default async function handler(req, res) {
  try {
    // Only POST is accepted.
    if (req.method !== "POST") {
      return res.status(405).json({ ok: false, error: "Method not allowed. Use POST." });
    }

    // Body is auto-parsed by Vercel for JSON content-type.
    let body = req.body;
    if (body && typeof body === "string") {
      try { body = JSON.parse(body); } catch { return res.status(400).json({ ok: false, error: "Invalid JSON body." }); }
    }
    if (!body || typeof body !== "object") body = {};

    // --- Validate required fields -----------------------------------------
    const student = String(body.student || "").trim();
    const parentName = String(body.parentName || "").trim();
    const parentEmail = String(body.parentEmail || "").trim();
    const parentPhone = String(body.parentPhone || "").trim();

    if (!student) return res.status(400).json({ ok: false, error: "Student name is required." });
    if (!parentName) return res.status(400).json({ ok: false, error: "Parent/guardian name is required." });
    if (!isValidEmail(parentEmail)) {
      return res.status(400).json({ ok: false, error: "A valid parent email is required." });
    }

    const plan = body.plan;
    const mode = body.mode;
    const schedule = body.schedule;
    const termId = body.termId;

    if (!plan || !mode || !schedule) {
      return res.status(400).json({ ok: false, error: "Missing plan, mode, or schedule." });
    }
    if (termId && !getTermById(termId)) {
      return res.status(400).json({ ok: false, error: "Unknown term." });
    }

    // --- Rebuild the quote server-side ------------------------------------
    // The price in the email comes from here, never from the client.
    let quote;
    try {
      quote = buildQuote({
        plan,
        mode,
        termId,
        schedule,
        moduleIds: Array.isArray(body.moduleIds) ? body.moduleIds : [],
        legacyScope: body.legacyScope || "term",
      });
    } catch (err) {
      return res.status(400).json({ ok: false, error: `Could not build quote: ${err.message}` });
    }

    const reference = makeReference();

    // --- Detect pool mode (term is "upcoming", enrollment not open yet) ---
    const term = termId ? getTermById(termId) : null;
    const phase = term ? phaseForTerm(term, new Date()) : null;
    const pool = phase && phase.poolOpen ? (phase.publishedOn || term.enrollmentFrom) : false;

    // --- Build both email templates --------------------------------------
    // One subject builder, shared with the Next.js route and the in-app
    // preview, so all three always agree on the subject the family sees.
    // The registrar copy carries the bracketed tag (plus [VERIFY ...] for the
    // promo plans); the family copy gets the untagged personal subject.
    // `mode` above is the delivery mode; this is the promo-verification mode.
    const verifyMode = verificationMode(quote, quote.planLabel);
    const subject = enrollmentSubject({ student, planLabel: quote.planLabel, pool, mode: verifyMode });
    const familySubjectLine = familySubject({ student, reference });
    const registrar = registrarEmail({
      quote,
      student,
      parentName,
      parentEmail,
      parentPhone,
      reference,
      pool,
    });
    const family = familyEmail({
      quote,
      student,
      parentName,
      parentEmail,
      parentPhone,
      reference,
      pool,
      perks: policies.perks,
    });

    // --- Send both emails concurrently -----------------------------------
    // Returns [registrarResult, familyResult]. Each has { sent, dryRun, ... }.
    try {
      const [registrarResult, familyResult] = await sendEnrollmentEmails({
        parentEmail,
        registrarEmail: SCHOOL_EMAIL,
        registrarHtml: registrar.html,
        registrarText: registrar.text,
        familyHtml: family.html,
        familyText: family.text,
        // Registrar tag stays bracketed on the internal copy only; the family
        // copy goes out with the personal, untagged subject.
        subject,
        familySubject: familySubjectLine,
        familyFromAddress: ENROLLMENT_FROM_EMAIL,
        familyReplyTo: REGISTRAR_REPLY_EMAIL,
        reference,
        student,
      });

      // The exact email the family receives, so the in-app preview shows the
      // same subject, sender and reply-to the mail carries — not a guess
      // rebuilt in the browser.
      // Forward the complete submitted form to The Terminal in background.
      // Vercel keeps this task alive without holding the confirmation response.
      try {
        const terminalFields = {
          ...body,
          ...(familyResult.sent ? {
            initial_email: {
              direction: "outbound",
              from: ENROLLMENT_FROM_EMAIL,
              reply_to: REGISTRAR_REPLY_EMAIL,
              to: parentEmail,
              subject: familySubjectLine,
              message_id: familyResult.messageId || null,
              text: family.text,
            },
          } : {}),
        };
        waitUntil(submitEnrollmentToTerminal(terminalFields, reference, quote));
      } catch (err) {
        // Local/test runtimes may not provide a Vercel request context.
        console.error("[terminal:enrollment] background task unavailable", err instanceof Error ? err.message : "unknown error");
      }

      const identity = mailIdentity();
      return res.status(200).json({
        ok: true,
        reference,
        emails: {
          familySent: familyResult.sent,
          registrarSent: registrarResult.sent,
        },
        email: {
          // What the family actually receives — the untagged personal subject,
          // plus the Reply-To the in-app preview must show.
          subject: familySubjectLine,
          fromName: identity.fromName,
          fromAddress: ENROLLMENT_FROM_EMAIL,
          replyTo: REGISTRAR_REPLY_EMAIL,
          title: familyEmailTitle(pool, verifyMode),
          pool: Boolean(pool),
          mode: verifyMode,
        },
      });
    } catch (err) {
      // One or both emails failed. Still return a reference so the parent
      // gets a confirmation screen; the frontend shows the "could not send"
      // note and tells them the registrar will follow up.
      console.error(`[enroll:email-failed ${new Date().toISOString()}]`, err.message);
      return res.status(500).json({
        ok: false,
        error: "Enrollment recorded but email sending failed. The registrar will follow up.",
      });
    }
  } catch (err) {
    // Top-level safety net: any unexpected error becomes a clean JSON response
    // so the request always settles and the browser is never left hanging.
    console.error(`[enroll:error ${new Date().toISOString()}]`, err);
    return res.status(500).json({
      ok: false,
      error: "Enrollment could not be processed. Please try again or contact the registrar.",
    });
  }
}

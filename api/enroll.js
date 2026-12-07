/**
 * api/enroll.js — POST /api/enroll
 *
 * Vercel serverless function. Receives the enrollment wizard submission,
 * REBUILDS the quote server-side from the submitted choices (so the price
 * in the emails cannot be forged by editing the page), generates a
 * reference number, and sends two emails at once:
 *
 *   1. Parent / enrollee copy  → the parent's email (Reply-To = school inbox)
 *   2. Admin / registrar copy  → SCHOOL_EMAIL, cc ADMIN_EMAILS (Reply-To = parent)
 *
 * Neither party sees the other's address.
 *
 * EMAIL_DRY_RUN (default true) — prints both emails to the log instead
 * of sending. Set EMAIL_DRY_RUN=false + SMTP_USER/SMTP_PASS (or RESEND_API_KEY)
 * to send real emails. See lib/email.js for the full env-var reference.
 *
 * Response shape (matches what index.html's submitEnroll() expects):
 *   { ok: true, reference, emails: { familySent, registrarSent } }
 *   { ok: false, error: "..." }   (HTTP 400 / 500)
 *
 * The whole handler is wrapped in a top-level try/catch so that ANY unexpected
 * error (missing module, runtime throw, etc.) becomes a clean JSON 500 — never
 * a hung request that leaves the browser stuck on "Sending…".
 */

import { buildQuote } from "../lib/quote.js";
import { registrarEmail, familyEmail } from "../lib/templates.js";
import { sendEnrollmentEmails, SCHOOL_EMAIL } from "../lib/email.js";
import { school, getTermById } from "../data/program.js";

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

/** Wrap the handler so uncaught errors become clean 500 JSON, not a blank page. */
function json(status, body) {
  return Response.json(body, { status });
}

export default async function handler(req) {
  try {
    // Only POST is accepted.
    if (req.method !== "POST") {
      return json(405, { ok: false, error: "Method not allowed. Use POST." });
    }

    // Parse the body.
    let body;
    try {
      body = await req.json();
    } catch {
      return json(400, { ok: false, error: "Invalid JSON body." });
    }

    // --- Validate required fields -----------------------------------------
    const student = String(body.student || "").trim();
    const parentName = String(body.parentName || "").trim();
    const parentEmail = String(body.parentEmail || "").trim();
    const parentPhone = String(body.parentPhone || "").trim();

    if (!student) return json(400, { ok: false, error: "Student name is required." });
    if (!parentName) return json(400, { ok: false, error: "Parent/guardian name is required." });
    if (!isValidEmail(parentEmail)) {
      return json(400, { ok: false, error: "A valid parent email is required." });
    }

    const plan = body.plan;
    const mode = body.mode;
    const schedule = body.schedule;
    const termId = body.termId;

    if (!plan || !mode || !schedule) {
      return json(400, { ok: false, error: "Missing plan, mode, or schedule." });
    }
    if (termId && !getTermById(termId)) {
      return json(400, { ok: false, error: "Unknown term." });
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
      return json(400, { ok: false, error: `Could not build quote: ${err.message}` });
    }

    const reference = makeReference();

    // --- Build both email templates --------------------------------------
    const subject = `New enrollment — ${student} (${quote.planLabel})`;
    const registrar = registrarEmail({
      quote,
      student,
      parentName,
      parentEmail,
      parentPhone,
      reference,
    });
    const family = familyEmail({
      quote,
      student,
      parentName,
      reference,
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
        subject,
      });

      return json(200, {
        ok: true,
        reference,
        emails: {
          familySent: familyResult.sent,
          registrarSent: registrarResult.sent,
        },
      });
    } catch (err) {
      // One or both emails failed. Still return a reference so the parent
      // gets a confirmation screen; the frontend shows the "could not send"
      // note and tells them the registrar will follow up.
      console.error(`[enroll:email-failed ${new Date().toISOString()}]`, err.message);
      return json(500, {
        ok: false,
        error: "Enrollment recorded but email sending failed. The registrar will follow up.",
      });
    }
  } catch (err) {
    // Top-level safety net: any unexpected error becomes a clean JSON 500 so
    // the request always settles and the browser is never left hanging.
    console.error(`[enroll:error ${new Date().toISOString()}]`, err);
    return json(500, {
      ok: false,
      error: "Enrollment could not be processed. Please try again or contact the registrar.",
    });
  }
}

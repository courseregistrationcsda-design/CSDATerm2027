/**
 * lib/email.js — mail plumbing.
 *
 * Sends the two enrollment emails via Gmail SMTP (nodemailer) or Resend,
 * depending on EMAIL_PROVIDER. With EMAIL_DRY_RUN=true (the default),
 * nothing is sent — both emails are printed to the log instead. That is
 * the safe first run.
 *
 * SMTP_USER / SMTP_PASS  — the Gmail account that SENDS
 * SCHOOL_EMAIL           — where enrollment forms ARRIVE
 * ADMIN_EMAILS           — optional extra watchers (cc, comma-separated)
 *
 * Two different kinds of mail go out from here, and they are deliberately
 * headed differently:
 *
 *   Registrar copy  — internal, to SCHOOL_EMAIL. Keeps the "[CSDA enrollment] "
 *                     subject tag so the registrar's Gmail filters still fire,
 *                     and keeps the List-Unsubscribe headers.
 *
 *   Family copy     — the enrollee's own confirmation. It carries NO subject
 *                     tag, NO List-Unsubscribe / bulk headers and NO
 *                     promotional footer: those are the signals that push a
 *                     transactional receipt into Gmail's Updates or Promotions
 *                     tab. It is sent with a personal, conversational subject
 *                     and a Reply-To of SCHOOL_EMAIL, plus a plain-text part and
 *                     a lightweight single-column HTML part.
 *
 * NOTE: server-only by design. Only import this module from route
 * handlers — never from Client Components (nodemailer must not reach the
 * browser bundle).
 */

export const SCHOOL_EMAIL =
  process.env.SCHOOL_EMAIL || "horizonenrollments.csda@gmail.com";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

export const MAIL_FROM_NAME =
  process.env.MAIL_FROM_NAME || "Cordillera School of Digital Arts";

const EMAIL_PROVIDER = process.env.EMAIL_PROVIDER || "smtp";
const DRY_RUN = process.env.EMAIL_DRY_RUN !== "false";

const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

/**
 * The internal tag the registrar's inbox filters scan for. It belongs on the
 * registrar copy ONLY — a bracketed system prefix on the enrollee's email is
 * one of the signals Gmail uses to file a message under Updates.
 */
export const SUBJECT_PREFIX = "[CSDA enrollment] ";

/**
 * The registrar copy's subject: tagged, so the internal filters still fire.
 *
 * Idempotent on purpose — callers build the tag once (lib/templates.js
 * enrollmentSubject already adds it, because the tag position matters when a
 * [VERIFY ...] marker is also present), and this never doubles it up.
 */
export function enrollmentSubject(subject) {
  const already = String(subject || "").startsWith(SUBJECT_PREFIX);
  return already ? String(subject) : `${SUBJECT_PREFIX}${subject}`;
}

/**
 * The family copy's subject. Personal and conversational, with nothing
 * bracketed and no system tag, so it reads as a real message to a person
 * rather than an automated notification.
 *
 *   Your CSDA Term 2027 Enrollment — {student} (Ref {reference})
 */
export function familySubject({ student, reference }) {
  return `Your CSDA Term 2027 Enrollment — ${String(student ?? "").trim()} (Ref ${String(reference ?? "").trim()})`;
}

/**
 * The identity the recipient actually sees on the email: who it is From, and
 * where a reply goes. The app's in-app preview must render these same values
 * — a preview that shows a different sender than the email is worse than no
 * preview at all.
 */
export function mailIdentity() {
  return {
    fromName: MAIL_FROM_NAME,
    fromAddress: SMTP_USER || SCHOOL_EMAIL,
    replyTo: SCHOOL_EMAIL,
  };
}

export function mailConfig() {
  return { provider: EMAIL_PROVIDER, dryRun: DRY_RUN, hasSmtp: Boolean(SMTP_USER && SMTP_PASS) };
}

/** Format a Date as a readable timestamp for logs. */
function stamp() {
  return new Date().toISOString();
}

/**
 * Send one message. In dry-run mode, print it and return without sending.
 * @param {object} msg
 * @param {string} msg.to
 * @param {string[]} [msg.cc]
 * @param {string} [msg.replyTo]
 * @param {string} msg.subject
 * @param {string} msg.text
 * @param {string} [msg.html]
 * @param {boolean} [msg.bulk]  add the List-Unsubscribe headers (internal mail
 *                              only — the family receipt must not carry them)
 */
export async function sendMail({ to, cc = [], replyTo, fromAddress, subject, text, html, bulk = false }) {
  if (DRY_RUN) {
    console.log(
      `\n[email:dry-run ${stamp()}] to=${to}${cc.length ? ` cc=${cc.join(",")}` : ""}` +
        `${replyTo ? ` replyTo=${replyTo}` : ""}\nsubject: ${subject}\n${text}\n[/email:dry-run]\n`,
    );
    return { dryRun: true, sent: false, to, cc };
  }

  const from = `${MAIL_FROM_NAME} <${fromAddress || SMTP_USER}>`;

  // List-Unsubscribe is a BULK-mail signal. The registrar's internal copy
  // carries it (it is an automated notification to our own inbox); the family
  // confirmation deliberately does not — transactional receipts should not
  // advertise an unsubscribe mechanism, and the header is one of the things
  // that nudges Gmail toward the Updates tab.
  const headers = bulk
    ? {
        "List-Unsubscribe": `<mailto:${SCHOOL_EMAIL}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      }
    : undefined;

  if (EMAIL_PROVIDER === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        cc: cc.length ? cc : undefined,
        reply_to: replyTo,
        subject,
        text,
        html,
        headers,
      }),
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`[email:failed:${stamp()}] resend ${res.status} ${detail}`);
    }
    const result = await res.json().catch(() => ({}));
    return { dryRun: false, sent: true, to, cc, messageId: result.id || result.messageId };
  }

  // SMTP via nodemailer (loaded lazily so the app builds without it).
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.default.createTransport({
    service: "gmail",
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  try {
    const info = await transport.sendMail({ from, to, cc, replyTo, subject, text, html, headers });
    return { dryRun: false, sent: true, to, cc, messageId: info.messageId };
  } catch (err) {
    throw new Error(`[email:failed:${stamp()}] smtp ${err.message}`);
  }
}

/**
 * Send the two enrollment emails at the same time — two separate messages,
 * not one To/Cc, not a BCC. Neither party sees the other's address.
 *
 * - Registrar's copy → SCHOOL_EMAIL, cc ADMIN_EMAILS, Reply-To = parent.
 * - Family's copy   → parent, Reply-To = the registrar inbox.
 *
 * @returns both send results.
 */
export async function sendEnrollmentEmails({
  parentEmail,
  registrarEmail,
  registrarHtml,
  familyHtml,
  registrarText,
  familyText,
  subject,
  familySubject: familySubjectLine,
  familyReplyTo,
  familyFromAddress,
  reference,
  student,
}) {
  // Registrar copy: tagged subject + bulk headers, Reply-To the parent so a
  // registrar reply lands in the family's inbox.
  const registrarCopy = sendMail({
    to: registrarEmail || SCHOOL_EMAIL,
    cc: ADMIN_EMAILS,
    replyTo: parentEmail,
    subject: enrollmentSubject(subject),
    text: registrarText,
    html: registrarHtml,
    bulk: true,
  });
  // Family copy: untagged personal subject, Reply-To the registrar inbox, no
  // bulk headers. `familySubjectLine` lets the caller pass the exact string the
  // in-app preview will echo; the builder is the fallback.
  const familyCopy = sendMail({
    to: parentEmail,
    fromAddress: familyFromAddress,
    replyTo: familyReplyTo || SCHOOL_EMAIL,
    subject: familySubjectLine || familySubject({ student: student || "", reference: reference || "" }),
    text: familyText,
    html: familyHtml,
  });
  return Promise.all([registrarCopy, familyCopy]);
}

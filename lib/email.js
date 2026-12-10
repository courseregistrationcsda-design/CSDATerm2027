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
 * Every message carries the RFC 7962 List-Unsubscribe / List-Unsubscribe-Post
 * headers (pointing at the school inbox) so Gmail does not filter the
 * automated enrollment mail as spam.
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

/** Every enrollment subject carries this prefix — the registrar scans for it. */
export const SUBJECT_PREFIX = "[CSDA enrollment] ";

/** The exact subject line a message goes out with. */
export function enrollmentSubject(subject) {
  return `${SUBJECT_PREFIX}${subject}`;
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
 */
export async function sendMail({ to, cc = [], replyTo, subject, text, html }) {
  if (DRY_RUN) {
    console.log(
      `\n[email:dry-run ${stamp()}] to=${to}${cc.length ? ` cc=${cc.join(",")}` : ""}` +
        `${replyTo ? ` replyTo=${replyTo}` : ""}\nsubject: ${subject}\n${text}\n[/email:dry-run]\n`,
    );
    return { dryRun: true, sent: false, to, cc };
  }

  const from = `${MAIL_FROM_NAME} <${SMTP_USER}>`;

  // RFC 7962 List-Unsubscribe header. Gmail (and most large mailboxes) treat
  // automated/transactional mail without an unsubscribe mechanism more
  // aggressively — this is the #1 header-level fix for mail landing in spam.
  const headers = {
    "List-Unsubscribe": `<mailto:${SCHOOL_EMAIL}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };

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
    return { dryRun: false, sent: true, to, cc };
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
 * - Family's copy   → parent, Reply-To = school inbox.
 *
 * @returns both send results.
 */
export async function sendEnrollmentEmails({ parentEmail, registrarEmail, registrarHtml, familyHtml, registrarText, familyText, subject }) {
  const fullSubject = enrollmentSubject(subject);
  const registrarCopy = sendMail({
    to: registrarEmail || SCHOOL_EMAIL,
    cc: ADMIN_EMAILS,
    replyTo: parentEmail,
    subject: fullSubject,
    text: registrarText,
    html: registrarHtml,
  });
  const familyCopy = sendMail({
    to: parentEmail,
    replyTo: SCHOOL_EMAIL,
    subject: fullSubject,
    text: familyText,
    html: familyHtml,
  });
  return Promise.all([registrarCopy, familyCopy]);
}

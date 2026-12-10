/**
 * lib/templates.js — the two enrollment emails.
 *
 * Registrar copy: to the school inbox (cc admins), Reply-To = the parent.
 * Family copy: to the parent, Reply-To = the school inbox.
 *
 * Both are built from the server-rebuilt quote (lib/quote.js) — the price
 * here cannot be forged by editing the page.
 */

import { php } from "./quote.js";
import { formatDateLong } from "./phase.js";
import { school, payment, discordUrl, policies } from "../data/program.js";

/** Shared header/footer so both emails read as one system. */
function shell(title, bodyHtml) {
  return `<!doctype html>
<html>
<body style="margin:0;background:#f4f1ea;padding:24px;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#1c1917">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden">
    <div style="background:#1c1917;color:#fafaf9;padding:20px 28px">
      <div style="font-weight:700">${school.name}</div>
      <div style="font-size:13px;color:#a8a29e">${school.program} · ${school.edition}</div>
    </div>
    <div style="padding:28px">
      <h1 style="font-size:20px;margin:0 0 16px">${title}</h1>
      ${bodyHtml}
    </div>
    <div style="padding:18px 28px;background:#f7f5f0;font-size:12px;color:#78716c;border-top:1px solid #e7e5e4">
      <div>${school.name}</div>
      <div>${school.address}</div>
      <div>Enrollment inbox: ${school.enrollmentInbox}</div>
    </div>
  </div>
</body>
</html>`;
}

function plain(html) {
  return html
    .replace(/<!doctype html>[\s\S]*?<body[^>]*>/i, "")
    .replace(/<\/body>[\s\S]*$/i, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Registrar's copy — confirms the enrollment details for the registrar.
 * Reply-To is the parent, so a registrar reply reaches the family.
 */
/**
 * A payment due date the way a parent reads it: "February 22, 2027".
 * "at enrollment" is not a date and is passed through as it is.
 */
function formatDueOn(dueOn) {
  if (!dueOn || dueOn === "at enrollment") return dueOn || "on enrollment";
  return formatDateLong(dueOn);
}

/**
 * The pool opening date, the way a parent reads it. `pool` is either false
 * (not a pool request) or an ISO date string.
 */
export function formatPoolDate(pool) {
  if (!pool) return "";
  if (typeof pool === "string" && /^\d{4}-\d{2}-\d{2}$/.test(pool)) return formatDateLong(pool);
  return pool;
}

/**
 * The subject line both copies go out with. One builder for the serverless
 * handler, the Next.js route, and the in-app preview, so all three always
 * agree on what the recipient's mail subject says.
 */
export function enrollmentSubject({ student, planLabel, pool }) {
  return (pool ? "Pool request — " : "New enrollment — ") + student + " (" + planLabel + ")";
}

/** The title the family email carries at the top (its shell heading). */
export function familyEmailTitle(pool) {
  return pool ? "Your CSDA pool request — you're on the list" : "Your CSDA enrollment — next steps";
}

export function registrarEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool }) {
  const paymentRows = quote.payments
    .map(
      (p) =>
        `<tr><td style="padding:6px 12px;border-bottom:1px solid #e7e5e4">${p.label}</td>` +
        `<td style="padding:6px 12px;border-bottom:1px solid #e7e5e4;text-align:right">${php(p.amount)}</td>` +
        `<td style="padding:6px 12px;border-bottom:1px solid #e7e5e4;text-align:right">${p.dueOn ? formatDueOn(p.dueOn) : "on enrollment"}</td></tr>`,
    )
    .join("");

  const poolNote = pool
    ? `<p style="color:#1d4ed8;font-size:13px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px;margin-top:16px"><strong>Pool / waitlist request.</strong> ${quote.termName} is not yet open for enrollment (opens ${formatPoolDate(pool)}). No payment is due yet — the parent has been added to the pool and is on the list for this term. The prospective schedule below is for planning; confirm & collect payment once enrollment opens.</p>`
    : "";

  const body = `
    <p>A new enrollment request has been submitted. Reference: <strong>${reference}</strong></p>
    <table style="width:100%;font-size:14px;border-collapse:collapse">
      <tr><th style="text-align:left;padding:6px 12px">Student</th><td style="padding:6px 12px">${student}</td></tr>
      <tr><th style="text-align:left;padding:6px 12px">Plan</th><td style="padding:6px 12px">${quote.planLabel} (${quote.termName || "term"})</td></tr>
      <tr><th style="text-align:left;padding:6px 12px">Parent</th><td style="padding:6px 12px">${parentName} · ${parentEmail} · ${parentPhone}</td></tr>
    </table>
    ${poolNote}
    <h2 style="font-size:15px;margin:20px 0 8px">${pool ? "Prospective payment schedule" : "Payment schedule"}</h2>
    <table style="width:100%;font-size:14px;border-collapse:collapse">
      <tr><th style="text-align:left;padding:6px 12px;border-bottom:1px solid #e7e5e4">Payment</th>
          <th style="text-align:right;padding:6px 12px;border-bottom:1px solid #e7e5e4">Amount</th>
          <th style="text-align:right;padding:6px 12px;border-bottom:1px solid #e7e5e4">Due</th></tr>
      ${paymentRows}
    </table>
    <p style="margin-top:20px">Total: <strong>${php(quote.total)}</strong>${quote.savings > 0 ? ` (saved ${php(quote.savings)})` : ""}</p>
    <p style="color:#78716c;font-size:13px">Bank: ${payment.bank} · ${payment.accountName} · acct ${payment.accountNumber}. The seat is reserved only after the registrar calls the family to confirm.</p>`;

  const html = shell(pool ? "Enrollment request — pool / waitlist" : "Enrollment request — please confirm by phone", body);
  return {
    html,
    text: plain(html),
  };
}

/**
 * Family's copy — the parent's receipt. Reply-To is the school inbox.
 */
export function familyEmail({ quote, student, parentName, reference, pool, perks }) {
  const paymentRows = quote.payments
    .map(
      (p) =>
        `<tr><td style="padding:6px 12px;border-bottom:1px solid #e7e5e4">${p.label}</td>` +
        `<td style="padding:6px 12px;border-bottom:1px solid #e7e5e4;text-align:right">${php(p.amount)}</td>` +
        `<td style="padding:6px 12px;border-bottom:1px solid #e7e5e4;text-align:right">${p.dueOn ? formatDueOn(p.dueOn) : "on enrollment"}</td></tr>`,
    )
    .join("");

  const perkBlock = perks && perks.length
    ? `<h2 style="font-size:15px;margin:20px 0 8px">Value-added perk</h2>
       <p style="font-size:14px;line-height:1.6;color:#16a34a;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:12px"><strong>✓ Free facility use during off-class hours.</strong> ${perks.join(" ")}</p>`
    : "";

  const poolBlock = pool
    ? `<h2 style="font-size:15px;margin:20px 0 8px">You're on the list — no payment due yet</h2>
       <p style="font-size:14px;line-height:1.6">${quote.termName} isn't open for enrollment yet — it opens on <strong>${formatPoolDate(pool)}</strong>. Your request is in the pool, and <strong>no payment is due at this time</strong>. The schedule below is your prospective plan; we'll contact you to confirm your seat once enrollment opens.</p>
       <p style="font-size:14px;line-height:1.6"><strong>You're automatically subscribed to alerts for future updates and promos</strong> for this term — you'll hear from us as soon as enrollment opens and whenever there's a promo.</p>`
    : `<h2 style="font-size:15px;margin:20px 0 8px">Next steps — please read</h2>
       <ol style="padding-left:20px;font-size:14px;line-height:1.7">
         <li>A registrar will call you to confirm the seat.</li>
         <li>Confirm the amount on the call — then pay.</li>
         <li>Screenshot the deposit slip.</li>
         <li>Reply to this email with the screenshot.</li>
       </ol>
       <p style="color:#b45309;font-size:13px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px">${payment.notice}</p>`;

  const body = `
    <p>Thank you, ${parentName}! Your ${pool ? "pool request" : "enrollment request"} for <strong>${student}</strong> is in.</p>
    <p>Reference number: <strong style="font-size:16px">${reference}</strong> — keep this for any follow-up.</p>
    <h2 style="font-size:15px;margin:20px 0 8px">What you picked</h2>
    <table style="width:100%;font-size:14px;border-collapse:collapse">
      <tr><th style="text-align:left;padding:6px 12px">Plan</th><td style="padding:6px 12px">${quote.planLabel}${quote.termName ? ` · ${quote.termName}` : ""}</td></tr>
      <tr><th style="text-align:left;padding:6px 12px">Sessions</th><td style="padding:6px 12px">${quote.sessions}</td></tr>
    </table>
    ${poolBlock}
    <h2 style="font-size:15px;margin:20px 0 8px">${pool ? "Prospective payment schedule" : "Payment schedule"}</h2>
    <table style="width:100%;font-size:14px;border-collapse:collapse">
      <tr><th style="text-align:left;padding:6px 12px;border-bottom:1px solid #e7e5e4">Payment</th>
          <th style="text-align:right;padding:6px 12px;border-bottom:1px solid #e7e5e4">Amount</th>
          <th style="text-align:right;padding:6px 12px;border-bottom:1px solid #e7e5e4">Due</th></tr>
      ${paymentRows}
    </table>
    <p style="margin-top:20px">Total: <strong>${php(quote.total)}</strong>${quote.savings > 0 ? ` (you saved ${php(quote.savings)})` : ""}</p>
    ${perkBlock}
    <p style="color:#78716c;font-size:13px">Bank: ${payment.bank} · ${payment.accountName} · acct ${payment.accountNumber}</p>
    <p style="color:#78716c;font-size:13px">Questions? Reply to this email or join the class Discord: ${discordUrl}</p>`;

  const html = shell(familyEmailTitle(pool), body);
  return {
    html,
    text: plain(html),
  };
}

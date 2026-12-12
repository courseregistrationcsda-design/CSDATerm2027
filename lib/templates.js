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

/**
 * The enrollee's subject line. Deliberately NOT tagged with the internal
 * "[CSDA enrollment] " prefix: that bracketed system tag is one of the signals
 * Gmail uses to file a message under Updates instead of Primary. It is personal
 * and names the student and the reference, so it reads like a real message.
 *
 *   Your CSDA 2027 seat is reserved — Maya Santos (CSDA-2027-ABC123)
 */
export function familySubject({ student, reference }) {
  return `Your CSDA 2027 seat is reserved — ${student} (${reference})`;
}

/**
 * The "Reply to CSDA" link that lives inside the family email body. It opens
 * the recipient's own mail client, addressed to the school inbox, with the
 * enrollment reference already in the subject — so a reply is never
 * mis-threaded and the registrar can find the record immediately.
 */
export function replyToSchoolHref({ student, reference }) {
  const subject = `Re: CSDA 2027 Enrollment — ${student} (${reference})`;
  return `mailto:${school.enrollmentInbox}?subject=${encodeURIComponent(subject)}`;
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
 * Family's copy — the parent's receipt, and the one message that has to look
 * like a person wrote it.
 *
 * Header strategy (all of it is there so Gmail files this under Primary):
 *   - no "[CSDA enrollment] " tag on the subject (see familySubject)
 *   - no List-Unsubscribe / bulk headers (sendMail only adds them when bulk)
 *   - Reply-To the school inbox, so the native Reply button reaches a human
 *   - a real plain-text part, not an HTML-only blast
 *   - a single-column, conversational body: greeting, what was picked, next
 *     steps, registrar phone numbers, and a plain "Reply to CSDA" link.
 *     No marketing tables, no tracking pixels, no badge graphics.
 */
export function familyEmail({ quote, student, parentName, reference, pool, perks }) {
  const replyHref = replyToSchoolHref({ student, reference });
  const noelle = school.contacts.find((c) => /Noelle/i.test(c.name));
  const jofel = school.contacts.find((c) => /Jofel/i.test(c.name));
  const phones = [noelle, jofel]
    .filter(Boolean)
    .map((c) => `${c.name} — <a href="tel:${c.telHref}" style="color:#E01A59;text-decoration:none">${c.tel}</a>`)
    .join("<br>");

  const scheduleLines = quote.payments
    .map(
      (p) =>
        `<li style="margin:0 0 6px">${p.label} — <strong>${php(p.amount)}</strong>` +
        `${p.dueOn ? ` due ${formatDueOn(p.dueOn)}` : " due on enrollment"}</li>`,
    )
    .join("");

  const perkLine = perks && perks.length
    ? `<p style="margin:0 0 16px">Good to know: as part of this enrollment you also get free facility use during off-class hours. ${perks.join(" ")}</p>`
    : "";

  const poolBlock = pool
    ? `<p style="margin:0 0 16px">${quote.termName} isn't open for enrollment yet — it opens on <strong>${formatPoolDate(pool)}</strong>. You're on the list, and <strong>no payment is due right now</strong>. The schedule below is your prospective plan; we'll get in touch to confirm your seat once enrollment opens.</p>
       <p style="margin:0 0 16px">You'll also hear from us automatically when enrollment opens and whenever there's a promo for this term.</p>`
    : `<p style="margin:0 0 8px"><strong>What happens next</strong></p>
       <ol style="margin:0 0 16px;padding-left:20px">
         ${payment.order.map((step) => `<li style="margin:0 0 6px">${step}</li>`).join("\n         ")}
       </ol>
       <p style="margin:0 0 16px;color:#8a5a00;background:#fffbeb;border-radius:8px;padding:12px">${payment.notice}</p>`;

  const body = `
    <p style="margin:0 0 16px">Hi ${parentName},</p>
    <p style="margin:0 0 16px">Thank you — we've got ${student}'s enrollment request for the CSDA 2027 ${pool ? "term" : "classes"}. Your reference number is <strong>${reference}</strong>; keep it handy for any follow-up.</p>
    <p style="margin:0 0 16px">You picked <strong>${quote.planLabel}</strong>${quote.termName ? ` (${quote.termName})` : ""}, ${quote.sessions} sessions in total.</p>
    ${poolBlock}
    <p style="margin:0 0 8px"><strong>${pool ? "Prospective schedule" : "Payment schedule"}</strong></p>
    <ul style="margin:0 0 16px;padding-left:20px">${scheduleLines}</ul>
    <p style="margin:0 0 16px">Total: <strong>${php(quote.total)}</strong>${quote.savings > 0 ? ` (you saved ${php(quote.savings)})` : ""}</p>
    <p style="margin:0 0 16px">Bank: ${payment.bank} · ${payment.accountName} · acct ${payment.accountNumber}</p>
    ${perkLine}
    <p style="margin:0 0 8px">Any questions, just reply to this email — it comes straight to our registrars. You can also reach them on:</p>
    <p style="margin:0 0 16px">${phones}</p>
    <p style="margin:0 0 16px"><a href="${replyHref}" style="color:#E01A59;font-weight:600;text-decoration:none">Reply to CSDA</a> — opens a message to ${school.enrollmentInbox} with your reference already in the subject.</p>
    <p style="margin:0">Talk soon,<br>${school.name}</p>`;

  const html = conversationalShell(quote.termName ? familyEmailTitle(pool) : familyEmailTitle(pool), body);
  return {
    html,
    text: conversationalText({ parentName, student, reference, quote, pool, noelle, jofel }),
  };
}

/**
 * A deliberately plain, single-column wrapper for the family email: no dark
 * banner block, no promotional chrome, no images. It reads like an email a
 * person typed, which is exactly the shape Gmail keeps in Primary.
 */
function conversationalShell(title, bodyHtml) {
  return `<!doctype html>
<html>
<body style="margin:0;background:#ffffff;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2933;font-size:15px;line-height:1.6">
  <div style="max-width:560px;margin:0 auto">
    <h1 style="font-size:19px;font-weight:600;margin:0 0 18px;color:#0F1C26">${title}</h1>
    ${bodyHtml}
  </div>
</body>
</html>`;
}

/**
 * The plain-text part. Written as prose rather than tag-stripped HTML so the
 * two halves of the message read the same way.
 */
function conversationalText({ parentName, student, reference, quote, pool, noelle, jofel }) {
  const lines = [
    `Hi ${parentName},`,
    "",
    `Thank you — we've got ${student}'s enrollment request for the CSDA 2027 ${pool ? "term" : "classes"}.`,
    `Your reference number is ${reference}; keep it handy for any follow-up.`,
    "",
    `You picked ${quote.planLabel}${quote.termName ? ` (${quote.termName})` : ""}, ${quote.sessions} sessions in total.`,
    "",
  ];
  if (pool) {
    lines.push(
      `${quote.termName} isn't open for enrollment yet — it opens on ${formatPoolDate(pool)}.`,
      "You're on the list, and no payment is due right now. The schedule below is your",
      "prospective plan; we'll get in touch to confirm your seat once enrollment opens.",
      "",
    );
  } else {
    lines.push("What happens next:", ...payment.order.map((step, i) => `  ${i + 1}. ${step}`), "", payment.notice, "");
  }
  lines.push(pool ? "Prospective schedule:" : "Payment schedule:");
  quote.payments.forEach((p) => {
    lines.push(`  - ${p.label} — ${php(p.amount)}${p.dueOn ? ` due ${formatDueOn(p.dueOn)}` : " due on enrollment"}`);
  });
  lines.push(
    "",
    `Total: ${php(quote.total)}${quote.savings > 0 ? ` (you saved ${php(quote.savings)})` : ""}`,
    "",
    `Bank: ${payment.bank} · ${payment.accountName} · acct ${payment.accountNumber}`,
    "",
    "Any questions, just reply to this email — it comes straight to our registrars.",
    "You can also reach them on:",
  );
  if (noelle) lines.push(`  ${noelle.name} — ${noelle.tel}`);
  if (jofel) lines.push(`  ${jofel.name} — ${jofel.tel}`);
  lines.push("", `Reply to CSDA: ${replyToSchoolHref({ student, reference })}`, "", "Talk soon,", school.name);
  return lines.join("\n");
}

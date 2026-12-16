/**
 * lib/templates.js — the enrollment emails.
 *
 * Both emails are built from ONE card renderer (emailCard) so the family copy
 * and the registrar copy are the same document with different content, not two
 * templates that drift apart.
 *
 * Colour is locked to the five 2027 Term Classes Cordillera swatches and
 * nothing else. There is no cream, no olive, no yellow anywhere in here.
 *
 * Both are built from the server-rebuilt quote (lib/quote.js) — the price here
 * cannot be forged by editing the page.
 */

import { php, PAYMENT_SCHEMES } from "./quote.js";
import { formatDateLong } from "./phase.js";
import { school, payment, discordUrl, schedule } from "../data/program.js";

/* ============================================================================
   THE FIVE SWATCHES — the only colours any email may use
   ============================================================================ */
export const PALETTE = {
  midnight: "#0F1C26", // Abyssal Midnight — header fill, ink, reference pill
  slate: "#253D4D", // Stormy Slate — secondary labels, metadata, footer ink
  mist: "#DCE6EC", // Glacial Mist — canvas, card border, table header fill
  magenta: "#E01A59", // Electric Magenta — accent bar, CTA, pending badge
  cyan: "#5CE1E6", // Spirit Cyan — header subtitle text, perk accent rule
};

const REGISTRAR_REPLY_EMAIL = "courseregistration.csda@gmail.com";

/* Tints derived from the five swatches. Nothing outside this set may appear in
   a style attribute; the contrast audit at the bottom of this file enumerates
   every colour the renderer can emit. */
const TINT = {
  nest: "#EDF2F6", // Glacial Mist 45% tint, flattened — table heads, form box
  canvas: "#DCE6EC", // = mist, named for clarity
  card: "#FFFFFF",
  // Callout surfaces. These are the spec-locked values for the two tinted
  // boxes; each carries an ink (#0F1C26 / #E01A59) far above AA.
  pendingBg: "#FFF0F5",
  safetyBg: "#FFF5F8",
  safetyBorder: "#F5C2D3",
  perkBg: "#F4FBFD",
  footerBg: "#F7FAFC",
};

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

/* ---------------------------------------------------------------------------
   Plan → verification mode
   Leads with the plan id because it is what the quote actually carries; the
   label regex is the fallback for callers that only pass a label.
   ------------------------------------------------------------------------- */
export function verificationMode(quote, planLabel) {
  const id = (quote && quote.plan) || "";
  if (id === "legacy") return "legacy";
  if (id === "barkada") return "barkada";
  const label = String(planLabel || (quote && quote.planLabel) || "");
  if (/legacy/i.test(label)) return "legacy";
  if (/barkada|sibling/i.test(label)) return "barkada";
  return null;
}

/** The discount word the form and the badge use: "20% CSDA Legacy" / "10% Barkada & Sibling". */
export function verificationDiscount(mode) {
  return mode === "legacy" ? "20% CSDA Legacy" : "10% Barkada & Sibling";
}

/**
 * The registrar's subject tag for a verification plan. Standard plans get no
 * extra tag.
 *
 *   legacy   → "[VERIFY LEGACY 20%] "
 *   barkada  → "[VERIFY BARKADA 10%] "
 */
export function verificationTag(mode) {
  if (mode === "legacy") return "[VERIFY LEGACY 20%] ";
  if (mode === "barkada") return "[VERIFY BARKADA 10%] ";
  return "";
}

/** The exact prompts the Reply-to-CSDA body is pre-filled with. */
export function verificationPrompts(mode) {
  if (mode === "legacy") {
    return [
      "Alumni Full Name:",
      "Relationship (Self / Sibling / Parent / Child):",
      "Past Workshop or Term & Year Attended:",
      "Attachment: please attach a clear photo of your previously awarded CSDA Certificate or Student ID (if available).",
    ];
  }
  if (mode === "barkada") {
    return [
      "Companion Full Name:",
      "Relationship (Sibling / Barkada):",
      "Companion Mobile Number & Email:",
      "Has your companion submitted their enrollment form? (Yes / Submitting within 48 hrs):",
    ];
  }
  return [];
}

/**
 * The pre-filled body of the "Reply to CSDA" mailto. When a verification plan
 * is active the exact prompts are inserted so the parent only has to type
 * after each colon and attach the photo.
 */
export function replyBody({ student, reference, mode }) {
  const lines = [
    "Hello CSDA Registrar Team,",
    "",
    `Regarding my enrollment (Reference: ${reference}):`,
    `Student: ${student}`,
    "",
  ];
  if (mode) {
    lines.push(
      `--- Quick Verification (${verificationDiscount(mode)}) ---`,
      ...verificationPrompts(mode),
      "",
    );
  }
  lines.push("Thank you!");
  return lines.join("\n");
}

/** mailto: for the Reply to CSDA CTA, carrying the prefilled body. */
export function replyToSchoolHref({ student, reference, mode }) {
  const subject = familySubject({ student, reference });
  const body = replyBody({ student, reference, mode });
  return `mailto:${REGISTRAR_REPLY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/* ---------------------------------------------------------------------------
   Small renderers
   ------------------------------------------------------------------------- */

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

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The schedule/modality line for the summary table. */
function scheduleLine(quote) {
  const days = (schedule && schedule.days ? schedule.days : []).join(" / ");
  const slot = quote && quote.modeLabel ? quote.modeLabel : "";
  return [days, slot].filter(Boolean).join(" · ") || "—";
}

/* ---- The card shell every email shares -------------------------------- */

/**
 * The 600px centred single-column card on a Glacial Mist canvas. Identical
 * structure for both audiences — only the heading and body differ.
 */
function emailCard({ heading, bodyHtml, fluid = false, footerEmail = school.enrollmentInbox }) {
  const cardWidth = fluid ? "100%" : "600";
  const cardStyle = fluid ? "width:100%;max-width:600px;" : "width:600px;max-width:100%;";
  return `<!doctype html>
<html>
<body style="margin:0;padding:24px 12px;background-color:${TINT.canvas};font-family:${FONT};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:${TINT.canvas};">
    <tr><td align="center" style="padding:0;">
      <table role="presentation" width="${cardWidth}" cellpadding="0" cellspacing="0" border="0" style="${cardStyle}border-collapse:separate;background-color:${TINT.card};border:1px solid ${PALETTE.mist};border-radius:16px;overflow:hidden;">
        <tr><td style="background-color:${PALETTE.midnight};border-top:4px solid ${PALETTE.magenta};padding:20px 28px;">
          <div style="color:#FFFFFF;font-size:16px;font-weight:700;line-height:1.35;">${escapeHtml(school.name)}</div>
          <div style="color:${PALETTE.cyan};font-size:12px;font-weight:500;margin-top:3px;line-height:1.4;">CSDA 2027 Term Classes • Annual Term &amp; Campaign Calendar</div>
        </td></tr>
        <tr><td style="padding:28px 28px 16px;">
          <h1 style="margin:0 0 14px;color:${PALETTE.midnight};font-size:22px;font-weight:700;line-height:1.3;">${heading}</h1>
          ${bodyHtml}
        </td></tr>
        <tr><td style="background-color:${TINT.footerBg};border-top:1px solid ${PALETTE.mist};padding:18px 28px;color:${PALETTE.slate};font-size:12px;line-height:1.6;">
          <div style="font-weight:600;">${escapeHtml(school.name)}</div>
          <div>${escapeHtml(school.address)}</div>
          <div>Contact: <a href="mailto:${footerEmail}" style="color:${PALETTE.magenta};font-weight:600;text-decoration:none;">${footerEmail}</a></div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** The reference pill + the conditional PENDING PROMO VERIFICATION badge. */
function referenceBlock(reference, mode) {
  const pending = mode
    ? `<span style="display:inline-block;margin-left:8px;background-color:${TINT.pendingBg};color:${PALETTE.magenta};border:1px solid ${PALETTE.magenta};font-size:11px;font-weight:700;letter-spacing:.04em;padding:3px 10px;border-radius:9999px;vertical-align:middle;">PENDING PROMO VERIFICATION</span>`
    : "";
  return `<p style="margin:0 0 6px;color:${PALETTE.slate};font-size:14px;line-height:1.6;">Reference number:
    <span style="display:inline-block;background-color:${PALETTE.midnight};color:#FFFFFF;font-family:${MONO};font-weight:700;font-size:13px;padding:3px 10px;border-radius:6px;">${escapeHtml(reference)}</span>
    — keep this for any follow-up.</p>
  ${pending ? `<p style="margin:0 0 12px;">${pending}</p>` : ""}`;
}

/** The "What you picked" key-value table. */
function summaryTable({ quote, mode }) {
  const rows = [
    ["Plan", quote.planLabel + (quote.termName ? ` · ${quote.termName}` : "")],
    ["Sessions", String(quote.sessions)],
    ["Schedule / Modality", scheduleLine(quote)],
    ["Payment Plan", PAYMENT_SCHEMES[quote.schedule] || quote.schedule || "—"],
  ];
  if (mode === "legacy") {
    rows.push(["Alumni / Companion Details", "To be verified — reply to this email with your CSDA Certificate or Student ID."]);
  } else if (mode === "barkada") {
    rows.push(["Companion Details", "To be verified — reply to this email with your companion's name and contact."]);
  }
  const body = rows
    .map(
      ([label, value], i) =>
        `<tr>
          <td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;font-weight:600;${i ? `border-top:1px solid ${PALETTE.mist};` : ""}width:42%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;${i ? `border-top:1px solid ${PALETTE.mist};` : ""}vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 8px;">${body}</table>`;
}

/** Student and parent contact details included in the family's receipt. */
function receiptContactTable({ student, parentName, parentEmail, parentPhone }) {
  const rows = [
    ["Student full name", student],
    ["Parent / Guardian", parentName],
    ["Contact email", parentEmail],
    ["Contact phone", parentPhone],
  ];
  const body = rows.map(([label, value], index) => `
    <tr>
      <td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;font-weight:600;${index ? `border-top:1px solid ${PALETTE.mist};` : ""}width:42%;vertical-align:top;">${escapeHtml(label)}</td>
      <td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;${index ? `border-top:1px solid ${PALETTE.mist};` : ""}vertical-align:top;">${escapeHtml(value || "—")}</td>
    </tr>`).join("");
  return `<h2 style="margin:8px 0 4px;color:${PALETTE.midnight};font-size:15px;line-height:1.4;">Enrollment details</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:0 0 12px;">${body}</table>`;
}

/** Gross, promo/discount and payable totals for the client receipt. */
function receiptTotals(quote) {
  const discount = quote.savings > 0
    ? `${quote.discountLabel || "Discount"} — ${php(quote.savings)} saved`
    : "No promo / discount applied";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
    <tr><td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;border:1px solid ${PALETTE.mist};">Gross tuition</td><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;text-align:right;border:1px solid ${PALETTE.mist};">${php(quote.regularTotal)}</td></tr>
    <tr><td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;border:1px solid ${PALETTE.mist};">Promo / discount applied</td><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;text-align:right;border:1px solid ${PALETTE.mist};">${escapeHtml(discount)}</td></tr>
    <tr><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:14px;font-weight:700;border:1px solid ${PALETTE.mist};">Net total payable</td><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:14px;font-weight:700;text-align:right;border:1px solid ${PALETTE.mist};">${php(quote.total)}</td></tr>
  </table>`;
}

/** Next steps + the registrar safety callout. */
function nextSteps(mode) {
  const steps = [
    "A registrar will call you to confirm the seat.",
    "Confirm the amount on the call — then pay.",
    "Screenshot the deposit slip.",
    mode
      ? "Reply to this email with the screenshot — plus your CSDA Certificate/ID photo or companion details."
      : "Reply to this email with the screenshot.",
  ];
  const list = steps
    .map((s) => `<li style="margin:0 0 6px;color:${PALETTE.midnight};font-size:14px;line-height:1.6;">${escapeHtml(s)}</li>`)
    .join("");
  return `<ol style="margin:0 0 14px;padding-left:20px;">${list}</ol>
  <div style="background-color:${TINT.safetyBg};border:1px solid ${TINT.safetyBorder};border-left:4px solid ${PALETTE.magenta};border-radius:8px;padding:12px 16px;color:${PALETTE.midnight};font-size:13px;line-height:1.6;">
    Do not send money before you have spoken to a registrar. A seat is not verified until that call happens, and CSDA will never ask you to deposit to a personal account.
  </div>`;
}

/**
 * The conditional Quick Verification Reply Form. Rendered for CSDA Legacy
 * (20% OFF) and Barkada / Sibling (10% OFF) only — it is the reason the reply
 * body is pre-filled with those exact prompts.
 */
function verificationForm(mode) {
  if (!mode) return "";
  const items = verificationPrompts(mode)
    .map(
      (p) =>
        `<li style="margin:0 0 5px;color:${PALETTE.midnight};font-size:13px;line-height:1.55;">${escapeHtml(p)}</li>`,
    )
    .join("");
  return `<div style="background-color:${TINT.nest};border:1px solid ${PALETTE.mist};border-left:4px solid ${PALETTE.magenta};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
    <div style="color:${PALETTE.midnight};font-size:14px;font-weight:700;margin:0 0 6px;line-height:1.4;">Quick Verification Reply Form — Lock in your ${escapeHtml(verificationDiscount(mode))} rate</div>
    <div style="color:${PALETTE.slate};font-size:13px;margin:0 0 10px;line-height:1.55;">Click &ldquo;Reply to CSDA&rdquo; below (or hit Reply) and fill in these details so our registrar can verify your discount within 24 hours:</div>
    <ul style="margin:0;padding-left:18px;">${items}</ul>
  </div>`;
}

/** The payment schedule table. */
function paymentTable({ quote, pool }) {
  const head = ["Payment", "Amount", "Due"]
    .map(
      (h, i) =>
        `<th style="background-color:${TINT.nest};border:1px solid ${PALETTE.mist};border-bottom:1px solid ${PALETTE.mist};padding:8px 12px;color:${PALETTE.midnight};font-size:12px;font-weight:700;text-align:${i ? "right" : "left"};letter-spacing:.02em;">${h}</th>`,
    )
    .join("");
  const rows = quote.payments
    .map((p) => {
      const cells = [
        p.label,
        php(p.amount),
        p.dueOn ? formatDueOn(p.dueOn) : "on enrollment",
      ]
        .map(
          (v, i) =>
            `<td style="border:1px solid ${PALETTE.mist};padding:8px 12px;color:${PALETTE.midnight};font-size:13px;text-align:${i ? "right" : "left"};">${escapeHtml(v)}</td>`,
        )
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  const saved = quote.savings > 0 ? ` (you saved ${php(quote.savings)})` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 8px;">
    <tr>${head}</tr>
    ${rows}
  </table>
  <p style="margin:0 0 6px;color:${PALETTE.midnight};font-size:14px;font-weight:700;">Total: ${php(quote.total)}${escapeHtml(saved)}</p>
  ${pool ? `<p style="margin:0 0 6px;color:${PALETTE.slate};font-size:13px;line-height:1.6;">Prospective schedule only — ${escapeHtml(quote.termName || "this term")} opens ${escapeHtml(formatPoolDate(pool))}. No payment is due yet.</p>` : ""}`;
}

/** The Spirit Cyan perk box. */
function perkBox(perks) {
  const detail =
    perks && perks.length
      ? perks.join(" ")
      : "Free off-peak studio lab access — workstation and pen display practice hours at the Upper Bonifacio Studio Lab outside class blocks (valued at ₱80/hr).";
  return `<div style="background-color:${TINT.perkBg};border:1px solid ${PALETTE.mist};border-left:4px solid ${PALETTE.cyan};border-radius:8px;padding:12px 16px;color:${PALETTE.midnight};font-size:13px;line-height:1.6;">
    <strong>&#10003; Free facility use during off-class hours.</strong> ${escapeHtml(detail)}
  </div>`;
}

/** Bank line + the Reply to CSDA CTA + the Discord line. */
function replyFooter({ student, reference, mode }) {
  const href = replyToSchoolHref({ student, reference, mode });
  return `<p style="margin:0 0 6px;color:${PALETTE.slate};font-size:12px;line-height:1.6;">Bank: ${escapeHtml(payment.bank)} • ${escapeHtml(payment.accountName)} • acct ${escapeHtml(payment.accountNumber)}</p>
  <div style="margin-top:12px;">
    <a href="${escapeHtml(href)}" style="display:inline-block;box-sizing:border-box;min-height:44px;line-height:24px;background-color:${PALETTE.magenta};color:#FFFFFF;font-weight:700;font-size:14px;text-align:center;text-decoration:none;padding:10px 22px;border-radius:9999px;">Reply to CSDA</a>
  </div>
  <p style="margin-top:10px;color:${PALETTE.slate};font-size:12px;line-height:1.6;">Questions? Click Reply to CSDA above or join the class Discord:
    <a href="${escapeHtml(discordUrl)}" style="color:${PALETTE.magenta};font-weight:600;text-decoration:none;">${escapeHtml(discordUrl)}</a></p>`;
}

/* ---------------------------------------------------------------------------
   Subjects
   ------------------------------------------------------------------------- */

/**
 * The registrar copy's subject. Keeps the bracketed internal tag the filters
 * scan for, and adds the verification tag for Legacy / Barkada.
 */
export function enrollmentSubject({ student, planLabel, pool, mode }) {
  return `[CSDA enrollment] ${verificationTag(mode)}${pool ? "Pool request — " : "New enrollment — "}${student} (${planLabel})`;
}

/**
 * The enrollee's subject. No brackets, no system tag — a bracketed prefix is
 * one of the signals Gmail uses to file a message under Updates.
 */
export function familySubject({ student, reference }) {
  return `Your CSDA Term 2027 Enrollment — ${String(student ?? "").trim()} (Ref ${String(reference ?? "").trim()})`;
}

/** The title the family email carries at the top (its heading). */
export function familyEmailTitle(pool, mode) {
  if (mode) return "Your CSDA enrollment — next steps";
  return pool ? "Your CSDA pool request — you're on the list" : "Your CSDA enrollment — next steps";
}

/* ---------------------------------------------------------------------------
   Plain-text parts — the same sections as the HTML, in prose
   ------------------------------------------------------------------------- */

function textBlock({ heading, lines, contactEmail = school.enrollmentInbox }) {
  return [heading, "=".repeat(Math.min(heading.length, 60)), "", ...lines, "",
    school.name,
    school.address,
    `Contact: ${contactEmail}`,
  ].join("\n");
}

/** The shared text skeleton, used by both audiences. */
function bodyText({ quote, student, contactName, contactEmail, contactPhone, reference, mode, pool, perks }) {
  const lines = [];
  lines.push(`Thank you, ${contactName}! Your enrollment request for ${student} is in.`, "");
  lines.push(`Student full name: ${student}`);
  lines.push(`Parent / Guardian: ${contactName}`);
  lines.push(`Parent email: ${contactEmail || "—"}`);
  lines.push(`Parent phone: ${contactPhone || "—"}`);
  lines.push(`Reference number: ${reference} — keep this for any follow-up.`);
  if (mode) lines.push("Status: PENDING PROMO VERIFICATION");
  lines.push("");
  lines.push("What you picked");
  lines.push(`  Plan: ${quote.planLabel}${quote.termName ? ` · ${quote.termName}` : ""}`);
  lines.push(`  Sessions: ${quote.sessions}`);
  lines.push(`  Schedule / Modality: ${scheduleLine(quote)}`);
  lines.push(`  Payment Plan: ${PAYMENT_SCHEMES[quote.schedule] || quote.schedule || "—"}`);
  lines.push(`Gross tuition: ${php(quote.regularTotal)}`);
  lines.push(`Promo / discount: ${quote.savings > 0 ? `${quote.discountLabel || "Discount"} — ${php(quote.savings)} saved` : "none"}`);
  lines.push(`Net payable: ${php(quote.total)}`);
  if (mode === "legacy") lines.push("  Alumni / Companion Details: to be verified — reply with your CSDA Certificate or Student ID.");
  if (mode === "barkada") lines.push("  Companion Details: to be verified — reply with your companion's name and contact.");
  lines.push("");
  if (pool) {
    lines.push(`You're on the list — no payment due yet. ${quote.termName || "This term"} opens ${formatPoolDate(pool)}.`, "");
  } else {
    lines.push("Next steps — please read");
    lines.push("  1. A registrar will call you to confirm the seat.");
    lines.push("  2. Confirm the amount on the call — then pay.");
    lines.push("  3. Screenshot the deposit slip.");
    lines.push(
      mode
        ? "  4. Reply to this email with the screenshot — plus your CSDA Certificate/ID photo or companion details."
        : "  4. Reply to this email with the screenshot.",
    );
    lines.push("");
    lines.push("Do not send money before you have spoken to a registrar. A seat is not verified until that call happens, and CSDA will never ask you to deposit to a personal account.", "");
  }
  if (mode) {
    lines.push(`Quick Verification Reply Form — Lock in your ${verificationDiscount(mode)} rate`);
    lines.push('Click "Reply to CSDA" below (or hit Reply) and fill in these details so our registrar can verify your discount within 24 hours:');
    verificationPrompts(mode).forEach((p) => lines.push(`  - ${p}`));
    lines.push("");
  }
  lines.push("Payment schedule");
  quote.payments.forEach((p) => {
    lines.push(`  - ${p.label} — ${php(p.amount)}${p.dueOn ? ` due ${formatDueOn(p.dueOn)}` : " due on enrollment"}`);
  });
  lines.push(`Total: ${php(quote.total)}${quote.savings > 0 ? ` (you saved ${php(quote.savings)})` : ""}`, "");
  lines.push("Value-added perk");
  lines.push(
    `  Free facility use during off-class hours. ${
      perks && perks.length ? perks.join(" ") : "Free off-peak studio lab access (valued at ₱80/hr)."
    }`,
    "",
  );
  lines.push(`Bank: ${payment.bank} • ${payment.accountName} • acct ${payment.accountNumber}`, "");
  lines.push(`Reply to CSDA: ${replyToSchoolHref({ student, reference, mode })}`);
  lines.push(`Questions? Click Reply to CSDA above or join the class Discord: ${discordUrl}`);
  return lines;
}

/* ---------------------------------------------------------------------------
   The two emails
   ------------------------------------------------------------------------- */

/** Registrar's copy — the internal notification. */
export function registrarEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks }) {
  const mode = verificationMode(quote, quote.planLabel);
  const heading = `New enrollment — ${escapeHtml(student)}`;
  const body = `
    <p style="margin:0 0 14px;color:${PALETTE.slate};font-size:14px;line-height:1.6;">A new enrollment request has been submitted. Reference: <strong style="color:${PALETTE.midnight};">${escapeHtml(reference)}</strong></p>
    ${mode ? `<p style="margin:0 0 12px;"><span style="display:inline-block;background-color:${TINT.pendingBg};color:${PALETTE.magenta};border:1px solid ${PALETTE.magenta};font-size:11px;font-weight:700;letter-spacing:.04em;padding:3px 10px;border-radius:9999px;">PENDING PROMO VERIFICATION</span></p>` : ""}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 8px;">
      <tr><td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;font-weight:600;width:32%;">Student</td><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;">${escapeHtml(student)}</td></tr>
      <tr><td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;font-weight:600;border-top:1px solid ${PALETTE.mist};width:32%;">Plan</td><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;border-top:1px solid ${PALETTE.mist};">${escapeHtml(quote.planLabel)}${quote.termName ? ` (${escapeHtml(quote.termName)})` : ""}</td></tr>
      <tr><td style="padding:8px 12px;color:${PALETTE.slate};font-size:13px;font-weight:600;border-top:1px solid ${PALETTE.mist};width:32%;">Parent</td><td style="padding:8px 12px;color:${PALETTE.midnight};font-size:13px;border-top:1px solid ${PALETTE.mist};">${escapeHtml(parentName)} · ${escapeHtml(parentEmail)} · ${escapeHtml(parentPhone)}</td></tr>
    </table>
    ${verificationForm(mode)}
    ${paymentTable({ quote, pool })}
    <div style="margin:16px 0 0;">${perkBox(perks)}</div>
    <div style="margin:16px 0 0;">${replyFooter({ student, reference, mode })}</div>`;
  return {
    html: emailCard({ heading, bodyHtml: body }),
    text: textBlock({
      heading: `[CSDA enrollment] New enrollment — ${student}`,
      lines: bodyText({ quote, student, contactName: parentName, contactEmail: parentEmail, contactPhone: parentPhone, reference, mode, pool, perks }),
    }),
  };
}

/** Family's copy — the parent's receipt. */
export function familyEmail({ quote, student, parentName, parentEmail, parentPhone, reference, pool, perks }) {
  const mode = verificationMode(quote, quote.planLabel);
  const heading = escapeHtml(familyEmailTitle(pool, mode));
  const body = `
    <p style="margin:0 0 10px;color:${PALETTE.slate};font-size:14px;line-height:1.6;">Thank you, ${escapeHtml(parentName)}! Your enrollment request for ${escapeHtml(student)} is in.</p>
    ${referenceBlock(reference, mode)}
    ${receiptContactTable({ student, parentName, parentEmail, parentPhone })}
    ${summaryTable({ quote, mode })}
    ${receiptTotals(quote)}
    <div style="margin:8px 0 16px;">${nextSteps(mode)}</div>
    ${verificationForm(mode)}
    <h2 style="margin:12px 0 6px;color:${PALETTE.midnight};font-size:15px;line-height:1.4;">Payment schedule</h2>
    ${paymentTable({ quote, pool })}
    <div style="margin:16px 0;">${perkBox(perks)}</div>
    <div style="margin:8px 0 4px;">${replyFooter({ student, reference, mode })}</div>`;
  return {
    html: emailCard({ heading, bodyHtml: body, fluid: true, footerEmail: REGISTRAR_REPLY_EMAIL }),
    text: textBlock({
      heading: familySubject({ student, reference }),
      lines: bodyText({ quote, student, contactName: parentName, contactEmail: parentEmail, contactPhone: parentPhone, reference, mode, pool, perks }),
      contactEmail: REGISTRAR_REPLY_EMAIL,
    }),
  };
}

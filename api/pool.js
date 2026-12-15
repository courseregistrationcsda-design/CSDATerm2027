// /api/pool — handle "Join the pool" and "Reserve seat" sign-ups, and
// broadcast automatic updates/alerts to every pool participant.
//
// Two actions, both POSTed to /api/pool:
//   1. Reservation (default): { name?, contact?, email, term, reserve }
//        Stores the sign-up in memory and emails the client a confirmation
//        stating they are on the notification list, plus a registrar copy.
//   2. Broadcast: { action:"notify", secret, kind, title, message, term? }
//        Admin/cron-triggered. Emails EVERY stored participant the update.
//        Gate with POOL_NOTIFY_SECRET so it is not publicly callable.
//
// The "automatic" trigger is meant to be driven by a scheduled job (Vercel
// Cron) calling the broadcast action when a term opens, an early-bird
// window goes live, or a promo/update is activated. See docs/APP-AUDIT.md.
//
// Follows the same Vercel serverless shape as api/enroll.js.

import { sendMail, SCHOOL_EMAIL } from "../lib/email.js";
import { school } from "../data/program.js";
import { makeReference } from "../lib/reference.js";

// In-memory store of reservations. Persisted per warm instance; sufficient
// for a pool of email sign-ups on a static deployment. For multi-instance
// production, move this to a database (see docs/APP-AUDIT.md, §Storage).
const POOL = [];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidContact(c) {
  // Accept digits with optional separators; require at least 7 digits.
  return /^[+()\-\s\d]{7,}$/.test(c) && c.replace(/\D/g, "").length >= 7;
}

function buildPoolEmail({ name, contact, email, term, reserve }) {
  const who = name || "there";
  const action = reserve ? "seat reservation" : "waitlist sign-up";
  const subject = reserve
    ? `Seat reserved — ${term} (${school.shortName || "CSDA"})`
    : `You're on the list — ${term} (${school.shortName || "CSDA"})`;
  const text =
    `Hi ${who},\n\n` +
    `Thank you — your ${action} for **${term}** at ${school.name || "CSDA Term 2027"} is confirmed.\n\n` +
    `You are now on our notification list. We will email you automatically:\n` +
    `  • whenever a new update or promo is activated,\n` +
    `  • whenever an Early Bird offer opens,\n` +
    `  • the moment the next term opens for enrollments.\n\n` +
    `If you reserved a seat, we will also confirm your spot as enrollment opens.\n\n` +
    `— ${school.name || "CSDA Term 2027"}\n`;
  const html =
    `<div style="font-family:system-ui,Segoe UI,Roboto,sans-serif;color:#231F20;line-height:1.6">` +
    `<p>Hi ${who},</p>` +
    `<p>Thank you — your <b>${action}</b> for <b>${term}</b> at ${school.name || "CSDA Term 2027"} is confirmed.</p>` +
    `<p>You are now on our notification list. We will email you automatically:</p>` +
    `<ul style="margin:0 0 8px 18px;padding:0">` +
    `<li>whenever a new update or promo is activated,</li>` +
    `<li>whenever an Early Bird offer opens,</li>` +
    `<li>the moment the next term opens for enrollments.</li>` +
    `</ul>` +
    `${reserve ? `<p>If you reserved a seat, we will also confirm your spot as enrollment opens.</p>` : ""}` +
    `<p style="color:#736B62">— ${school.name || "CSDA Term 2027"}</p>` +
    `</div>`;
  return { subject, text, html };
}

function buildRegistrarEmail({ name, contact, email, term, reserve }) {
  const subject = reserve
    ? `New seat reservation — ${term}`
    : `New pool sign-up — ${term}`;
  const text =
    `${reserve ? "Seat reserved" : "Pool sign-up"} for ${term}\n` +
    `Name: ${name}\nContact: ${contact}\nEmail: ${email}\n`;
  return { subject, text, html: `<pre style="font-family:monospace">${text}</pre>` };
}

/**
 * Broadcast email sent to every pool participant for an automatic update.
 * `kind` is one of: promo | earlyBird | termOpen | update
 */
function buildUpdateEmail({ name, kind, title, message, term }) {
  const who = name || "there";
  const tag =
    kind === "promo" ? "Promo"
    : kind === "earlyBird" ? "Early Bird"
    : kind === "termOpen" ? "Enrollment Open"
    : "Update";
  const subject = `[CSDA ${tag}] ${title}`;
  const scope = term ? ` for ${term}` : "";
  const text =
    `Hi ${who},\n\n` +
    `${message}\n\n` +
    `This is an automatic notification to CSDA pool participants${scope}.\n\n` +
    `— ${school.name || "CSDA Term 2027"}\n`;
  const html =
    `<div style="font-family:system-ui,Segoe UI,Roboto,sans-serif;color:#231F20;line-height:1.6">` +
    `<p>Hi ${who},</p>` +
    `<p>${message.replace(/\n/g, "<br>")}</p>` +
    `<p style="color:#736B62">This is an automatic notification to CSDA pool participants${scope}.<br>— ${school.name || "CSDA Term 2027"}</p>` +
    `</div>`;
  return { subject, text, html };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "POST only" });
  }
  try {
    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    body = body || {};

    // ---- Action 2: broadcast an automatic update to all pool participants ----
    if (body.action === "notify") {
      const expectedSecret = process.env.POOL_NOTIFY_SECRET;
      if (expectedSecret && body.secret !== expectedSecret) {
        return res.status(403).json({ ok: false, error: "Unauthorized." });
      }
      const kind = String(body.kind || "update");
      const title = String(body.title || "Program update").trim();
      const message = String(body.message || "").trim();
      const term = String(body.term || "").trim();
      if (!message) {
        return res.status(400).json({ ok: false, error: "A message is required." });
      }
      if (!POOL.length) {
        return res.status(200).json({ ok: true, notified: 0, message: "No pool participants to notify." });
      }
      const results = await Promise.all(
        POOL.map((p) =>
          sendMail({
            to: p.email,
            replyTo: SCHOOL_EMAIL,
            subject: buildUpdateEmail({ name: p.name, kind, title, message, term }).subject,
            text: buildUpdateEmail({ name: p.name, kind, title, message, term }).text,
            html: buildUpdateEmail({ name: p.name, kind, title, message, term }).html,
          })
        )
      );
      return res.status(200).json({
        ok: true,
        kind,
        title,
        notified: results.length,
        results,
      });
    }

    // ---- Action 1 (default): reservation / join-the-pool ----
    const name = String(body.name || "").trim();
    const contact = String(body.contact || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const term = String(body.term || "").trim();
    const reserve = !!body.reserve;

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ ok: false, error: "A valid email is required." });
    }
    if (reserve) {
      if (name.length < 2) {
        return res.status(400).json({ ok: false, error: "A name is required to reserve a seat." });
      }
      if (!isValidContact(contact)) {
        return res.status(400).json({ ok: false, error: "A valid contact number is required to reserve a seat." });
      }
    }

    const reference = makeReference();
    const entry = { name, contact, email, term, reserve, reference, at: new Date().toISOString() };
    POOL.push(entry);

    const poolEmail = buildPoolEmail({ name, contact, email, term, reserve });
    const regEmail = buildRegistrarEmail({ name, contact, email, term, reserve });

    const results = await Promise.all([
      sendMail({
        to: email,
        replyTo: SCHOOL_EMAIL,
        subject: poolEmail.subject,
        text: poolEmail.text,
        html: poolEmail.html,
      }),
      sendMail({
        to: SCHOOL_EMAIL,
        replyTo: email,
        subject: regEmail.subject,
        text: regEmail.text,
        html: regEmail.html,
      }),
    ]);

    return res.status(200).json({
      ok: true,
      reference,
      message: reserve
        ? "Seat reserved — automatic updates are on."
        : "On the list — automatic updates are on.",
      email: results[0],
    });
  } catch (err) {
    console.error("[pool] error", err);
    return res.status(500).json({ ok: false, error: "Could not process request." });
  }
}

/** Exposed for tests: read-only view of the in-memory pool (never sent to clients). */
export function _poolForTest() {
  return POOL.slice();
}

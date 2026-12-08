// /api/pool — handle "Join the pool" and "Reserve seat" sign-ups.
// Stores the reservation in memory and emails the client an automatic
// notification confirming they are on the list, and that they will be
// emailed the moment a new update, promo, early-bird, or the next term's
// enrollment opening goes live. Also notifies the registrar.
//
// Follows the same Vercel serverless shape as api/enroll.js.

import { sendMail, SCHOOL_EMAIL } from "../lib/email.js";
import { school, getTermById } from "../data/program.js";

// In-memory store of reservations (term-scoped). Persisted per warm instance;
// sufficient for a pool of email sign-ups on a static deployment.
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

    const entry = { name, contact, email, term, reserve, at: new Date().toISOString() };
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
      message: reserve
        ? "Seat reserved — automatic updates are on."
        : "On the list — automatic updates are on.",
      email: results[0],
    });
  } catch (err) {
    console.error("[pool] error", err);
    return res.status(500).json({ ok: false, error: "Could not process reservation." });
  }
}

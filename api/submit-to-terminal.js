/**
 * api/submit-to-terminal.js — POST /api/submit-to-terminal
 *
 * Secure server proxy between the public site and "The Terminal" (CSDA's
 * private administrative database). Follows the same Vercel (req, res) shape
 * as api/enroll.js and api/pool.js and is explicitly routed in vercel.json.
 *
 * The browser posts a structured form payload here; this handler:
 *   1. normalises it into the canonical Terminal envelope
 *      (reference_id, app_source, submission_type, client_name, client_email,
 *       client_phone, raw_payload),
 *   2. forwards it server-side with the secret header `x-terminal-key`
 *      (TERMINAL_INGEST_KEY — NEVER exposed to the browser),
 *   3. returns the Terminal's JSON response and HTTP status cleanly.
 *
 * Env:
 *   TERMINAL_CATCH_URL   — Terminal ingest URL
 *   TERMINAL_INGEST_KEY  — secret ingest key (server-only)
 *
 * Missing configuration is reported as HTTP 500 and logged by lib/terminal.js.
 */

import { buildTerminalPayload, forwardToTerminal } from "../lib/terminal.js";

export default async function handler(req, res) {
  console.info("[submit-to-terminal] forwarding to TERMINAL_CATCH_URL");
  try {
    if (req.method !== "POST") {
      return res.status(405).json({ ok: false, error: "Method not allowed. Use POST." });
    }

    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ ok: false, error: "Invalid JSON body." });
      }
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) body = {};

    const payload = buildTerminalPayload(body);
    if (!payload) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid submission_type. Use "enrollment" or "inquiry".',
      });
    }

    const targetUrl = process.env.TERMINAL_CATCH_URL;
    let targetHostname = "(unavailable)";
    try {
      targetHostname = new URL(targetUrl).hostname;
    } catch {
      // Missing or malformed URL is reported by forwardToTerminal.
    }
    console.info("[submit-to-terminal] TERMINAL_CATCH_URL hostname:", targetHostname);

    const { status, body: out } = await forwardToTerminal(payload);
    console.info("[submit-to-terminal] upstream HTTP status:", status);
    return res.status(status).json(out);
  } catch (err) {
    console.error("[submit-to-terminal] error", err);
    return res.status(500).json({ ok: false, error: "Could not process the submission." });
  }
}

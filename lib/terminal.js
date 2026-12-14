/**
 * lib/terminal.js — shared server-side client for "The Terminal" ingest.
 *
 * The Terminal is CSDA's private administrative database. Site forms are
 * structured into one canonical envelope here and forwarded server-side with
 * the secret ingest key. The key NEVER leaves the server:
 *
 *   TERMINAL_CATCH_URL   — absolute URL of the Terminal ingest endpoint
 *   TERMINAL_INGEST_KEY  — sent as the `x-terminal-key` header
 *
 * Canonical envelope (exact schema):
 *   {
 *     reference_id,      // CSDA-XXXXXX-XXX (existing generated reference)
 *     app_source,        // always "csda-term2027"
 *     submission_type,   // "enrollment" | "inquiry"
 *     client_name,
 *     client_email,
 *     client_phone,
 *     raw_payload        // object holding every remaining field
 *   }
 *
 * When TERMINAL_CATCH_URL / TERMINAL_INGEST_KEY are not configured the call
 * is skipped gracefully (200 { ok:true, delivered:false, skipped:true }) so
 * the public site keeps working before the Terminal env vars are set.
 *
 * Server-only by design: import this from API handlers only — never from a
 * Client Component, and never expose the key through a NEXT_PUBLIC_ variable.
 */

import { makeReference } from "./reference.js";

export const TERMINAL_APP_SOURCE = "csda-term2027";
export const TERMINAL_SUBMISSION_TYPES = ["enrollment", "inquiry"];

/** Keys that belong to the envelope itself, not to raw_payload. */
const ENVELOPE_KEYS = new Set([
  "reference_id",
  "reference",
  "referenceId",
  "app_source",
  "submission_type",
  "client_name",
  "client_email",
  "client_phone",
  "raw_payload",
]);

const str = (v) => (v == null ? "" : String(v).trim());
const isPlainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Normalise an incoming form payload into the canonical Terminal envelope.
 * Accepts either explicit envelope fields (reference_id, submission_type,
 * client_*) or a raw form body (student/parentName/parentEmail/parentPhone,
 * name/contact/email, …) and collects everything that is not part of the
 * envelope into `raw_payload`.
 *
 * Returns null when submission_type is present but not one of the two
 * allowed values ("enrollment" | "inquiry").
 */
export function buildTerminalPayload(body) {
  const src = isPlainObject(body) ? body : {};

  const typeRaw =
    src.submission_type != null
      ? str(src.submission_type).toLowerCase()
      : "enrollment";
  if (!TERMINAL_SUBMISSION_TYPES.includes(typeRaw)) return null;

  const reference_id =
    str(src.reference_id || src.reference || src.referenceId) || makeReference();

  const rest = {};
  for (const key of Object.keys(src)) {
    if (ENVELOPE_KEYS.has(key)) continue;
    rest[key] = src[key];
  }

  const nested = isPlainObject(src.raw_payload) ? src.raw_payload : null;
  const raw_payload = nested ? { ...rest, ...nested } : rest;

  return {
    reference_id,
    app_source: TERMINAL_APP_SOURCE,
    submission_type: typeRaw,
    client_name: str(src.client_name ?? src.parentName ?? src.name ?? src.student),
    client_email: str(src.client_email ?? src.parentEmail ?? src.email),
    client_phone: str(src.client_phone ?? src.parentPhone ?? src.contact ?? src.phone),
    raw_payload,
  };
}

/** True when the server has what it needs to call the Terminal. */
export function terminalConfigured() {
  return Boolean(process.env.TERMINAL_CATCH_URL && process.env.TERMINAL_INGEST_KEY);
}

/**
 * Forward one canonical payload to the Terminal.
 *
 * Returns `{ status, body }` — the upstream JSON response and HTTP status,
 * normalised so `body.ok` always reflects success:
 *   - upstream JSON object  -> returned as-is (with ok corrected)
 *   - non-JSON upstream     -> { ok: <2xx>, raw: "<text>" }
 *   - network / timeout     -> { status: 502, body: { ok:false, error } }
 *
 * Never throws.
 */
export async function forwardToTerminal(payload) {
  const url = process.env.TERMINAL_CATCH_URL;
  const key = process.env.TERMINAL_INGEST_KEY;

  if (!url || !key) {
    return {
      status: 200,
      body: {
        ok: true,
        delivered: false,
        skipped: true,
        reference_id: payload ? payload.reference_id : null,
        message: "Terminal ingest is not configured; submission was not forwarded.",
      },
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    try { controller.abort(); } catch { /* ignore */ }
  }, 12000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-terminal-key": key,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let text = "";
    try { text = await res.text(); } catch { text = ""; }
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }

    if (isPlainObject(json)) {
      const out = { ...json, ok: res.ok && json.ok !== false };
      if (!out.ok && !out.error) out.error = "The Terminal rejected this submission.";
      return { status: res.status, body: out };
    }

    const out = { ok: res.ok };
    if (!res.ok) out.error = "The Terminal rejected this submission.";
    if (text) out.raw = text;
    return { status: res.status, body: out };
  } catch (err) {
    return {
      status: 502,
      body: {
        ok: false,
        error: "Could not reach the Terminal right now.",
        detail: err instanceof Error ? err.message : String(err),
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

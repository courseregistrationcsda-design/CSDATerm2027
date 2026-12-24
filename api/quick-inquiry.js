import {
  buildInquiryFormFields,
  TERMINAL_CATCH_DEFAULT_URL,
  validateInquiry,
} from "../lib/quick-inquiry.js";
import { buildTerminalPayload } from "../lib/terminal-submit.js";

const REASON_MAX_LENGTH = 140;

/** Plain-text upstream reason, capped and with the server API key redacted. */
function sanitizeReason(text, secrets) {
  let out = text.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join("[redacted]");
  }
  out = out.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
  return out.slice(0, REASON_MAX_LENGTH);
}

/** Trim quotes and whitespace; only https URLs are used, otherwise the default Terminal endpoint. */
function resolveCatchUrl(raw) {
  const candidate = (raw ?? "").trim().replace(/^["']+|["']+$/g, "").trim();
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === "https:" &&
      parsed.hostname.includes(".") &&
      parsed.hostname !== "https" &&
      parsed.hostname !== "http"
    ) {
      return candidate;
    }
  } catch {
    // Not a parseable URL: use the default below.
  }
  return TERMINAL_CATCH_DEFAULT_URL;
}

/** Sanitized message from a fetch exception, including its cause when present. */
function fetchErrorReason(err, secrets) {
  const parts = [];
  if (err instanceof Error && err.message) parts.push(err.message);
  const cause = err && typeof err === "object" ? err.cause : undefined;
  if (cause && typeof cause === "object" && typeof cause.message === "string") parts.push(cause.message);
  return sanitizeReason(parts.join(" — ") || "unknown error", secrets);
}

async function upstreamReason(response, secrets) {
  let raw = "";
  try {
    raw = (await response.text()).slice(0, 2000);
  } catch {
    return "";
  }
  let candidate = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (typeof parsed.error === "string") candidate = parsed.error;
      else if (typeof parsed.message === "string") candidate = parsed.message;
    }
  } catch {
    // Not JSON: use the plain text body.
  }
  return sanitizeReason(candidate, secrets);
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const FORWARD_TIMEOUT_MS = 8000;

const hitsByIp = new Map();
const completedReferences = new Map();
const inFlightReferences = new Set();

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const first = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";
  return first || req.headers["x-real-ip"] || "unknown";
}

function overRateLimit(ip, now) {
  const recent = (hitsByIp.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hitsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  hitsByIp.set(ip, recent);
  if (hitsByIp.size > 5000) {
    for (const [key, times] of hitsByIp) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) hitsByIp.delete(key);
    }
  }
  return false;
}

function pruneCompleted(now) {
  for (const [reference, expiresAt] of completedReferences) {
    if (expiresAt <= now) completedReferences.delete(reference);
  }
}

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      return res.status(405).json({ ok: false, error: "Method not allowed. Use POST." });
    }

    let body = req.body;
    if (body && typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ ok: false, error: "Invalid JSON body." });
      }
    }
    if (!body || typeof body !== "object") body = {};

    if (typeof body.website_url === "string" && body.website_url.trim() !== "") {
      return res.status(200).json({ ok: true, reference: null });
    }

    const now = Date.now();
    if (overRateLimit(clientIp(req), now)) {
      return res.status(429).json({
        ok: false,
        error: "Too many inquiries from this device. Please try again in a few minutes.",
      });
    }

    const checked = validateInquiry(body);
    if (!checked.ok || !checked.value) {
      return res.status(400).json({ ok: false, error: checked.error });
    }
    const inquiry = checked.value;

    pruneCompleted(now);
    if (completedReferences.has(inquiry.reference)) {
      return res.status(200).json({ ok: true, reference: inquiry.reference, duplicate: true });
    }
    if (inFlightReferences.has(inquiry.reference)) {
      return res.status(202).json({ ok: true, reference: inquiry.reference, pending: true });
    }

    const apiKey = process.env.TERMINAL_API_KEY;
    const headers = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const url = resolveCatchUrl(process.env.TERMINAL_CATCH_URL);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FORWARD_TIMEOUT_MS);
    inFlightReferences.add(inquiry.reference);
    const payload = {
      ...buildTerminalPayload(
        buildInquiryFormFields(inquiry, body.channel_details),
        inquiry.reference,
        undefined,
      ),
      submission_type: "Inquiry",
      program: "Quick Inquiry",
      plan: "",
      promo: "",
    };
    let upstreamStatus = null;
    let upstreamText = "";

    try {
      const upstream = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      upstreamStatus = upstream.status;
      if (!upstream.ok) {
        upstreamText = await upstreamReason(upstream, apiKey ? [apiKey] : []);
        throw new Error(`The Terminal returned HTTP ${upstream.status}`);
      }
    } catch (err) {
      console.error("[quick-inquiry] forward failed", err instanceof Error ? err.message : "unknown error");
      const detail =
        upstreamStatus === null
          ? ` (Fetch error: ${fetchErrorReason(err, [apiKey ?? "", url])})`
          : ` (HTTP ${upstreamStatus}${upstreamText ? `: ${upstreamText}` : ""})`;
      return res.status(502).json({
        ok: false,
        error: `We couldn't send your inquiry just now. Please try again.${detail}`,
      });
    } finally {
      clearTimeout(timeout);
      inFlightReferences.delete(inquiry.reference);
    }

    completedReferences.set(inquiry.reference, Date.now() + RATE_WINDOW_MS);
    return res.status(200).json({ ok: true, reference: inquiry.reference });
  } catch (err) {
    console.error("[quick-inquiry] unexpected error", err instanceof Error ? err.message : "unknown error");
    return res.status(500).json({ ok: false, error: "Something went wrong. Please try again." });
  }
}

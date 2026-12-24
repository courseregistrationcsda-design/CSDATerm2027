import {
  buildInquiryFormFields,
  TERMINAL_CATCH_DEFAULT_URL,
  validateInquiry,
} from "../lib/quick-inquiry.js";
import { buildTerminalPayload } from "../lib/terminal-submit.js";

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

    const url = process.env.TERMINAL_CATCH_URL || TERMINAL_CATCH_DEFAULT_URL;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FORWARD_TIMEOUT_MS);
    inFlightReferences.add(inquiry.reference);
    const payload = buildTerminalPayload(
      buildInquiryFormFields(inquiry, body.channel_details),
      inquiry.reference,
      undefined,
    );
    let upstreamStatus = null;

    try {
      const upstream = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      upstreamStatus = upstream.status;
      if (!upstream.ok) {
        throw new Error(`The Terminal returned HTTP ${upstream.status}`);
      }
    } catch (err) {
      console.error("[quick-inquiry] forward failed", err instanceof Error ? err.message : "unknown error");
      const detail = upstreamStatus === null ? "" : ` (HTTP ${upstreamStatus})`;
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

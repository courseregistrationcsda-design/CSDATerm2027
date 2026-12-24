/**
 * POST /api/quick-inquiry
 *
 * Server-side proxy for the Quick Inquiry modal. Validates the submission,
 * applies a honeypot and per-IP rate limit, then forwards it to The
 * Terminal's catch endpoint under the csda-term2027 app. The Terminal API key stays on the server.
 */

import { buildInquiryFormFields, TERMINAL_CATCH_DEFAULT_URL, validateInquiry } from "@/lib/quick-inquiry";
import { buildTerminalPayload } from "@/lib/terminal-submit";

const REASON_MAX_LENGTH = 140;

/** Plain-text upstream reason, capped and with the server API key redacted. */
function sanitizeReason(text: string, secrets: string[]) {
  let out = text.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join("[redacted]");
  }
  out = out.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
  return out.slice(0, REASON_MAX_LENGTH);
}

/** Trim quotes and whitespace; only https URLs are used, otherwise the default Terminal endpoint. */
function resolveCatchUrl(raw: string | undefined) {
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
function fetchErrorReason(err: unknown, secrets: string[]) {
  const parts: string[] = [];
  if (err instanceof Error && err.message) parts.push(err.message);
  const cause = (err as { cause?: unknown } | null)?.cause;
  if (cause && typeof cause === "object" && typeof (cause as { message?: unknown }).message === "string") {
    parts.push((cause as { message: string }).message);
  }
  return sanitizeReason(parts.join(" — ") || "unknown error", secrets);
}

async function upstreamReason(response: Response, secrets: string[]) {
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

const hitsByIp = new Map<string, number[]>();
const completedReferences = new Map<string, number>();
const inFlightReferences = new Set<string>();

function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function overRateLimit(ip: string, now: number) {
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

function pruneCompleted(now: number) {
  for (const [reference, expiresAt] of completedReferences) {
    if (expiresAt <= now) completedReferences.delete(reference);
  }
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    body = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill this field. Pretend success.
  if (typeof body.website_url === "string" && body.website_url.trim() !== "") {
    return Response.json({ ok: true, reference: null });
  }

  const now = Date.now();
  if (overRateLimit(clientIp(request), now)) {
    return Response.json(
      { ok: false, error: "Too many inquiries from this device. Please try again in a few minutes." },
      { status: 429 },
    );
  }

  const checked = validateInquiry(body);
  if (!checked.ok || !checked.value) {
    return Response.json({ ok: false, error: checked.error }, { status: 400 });
  }
  const inquiry = checked.value;

  // Idempotency: a retry of a delivered or in-flight attempt never forwards twice.
  pruneCompleted(now);
  if (completedReferences.has(inquiry.reference)) {
    return Response.json({ ok: true, reference: inquiry.reference, duplicate: true });
  }
  if (inFlightReferences.has(inquiry.reference)) {
    return Response.json({ ok: true, reference: inquiry.reference, pending: true }, { status: 202 });
  }

  const apiKey = process.env.TERMINAL_API_KEY;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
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
  let upstreamStatus: number | null = null;
  let upstreamText = "";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    upstreamStatus = response.status;
    if (!response.ok) {
      upstreamText = await upstreamReason(response, apiKey ? [apiKey] : []);
      throw new Error(`The Terminal returned HTTP ${response.status}`);
    }
  } catch (err) {
    console.error(
      "[quick-inquiry] forward failed",
      err instanceof Error ? err.message : "unknown error",
    );
    const detail =
      upstreamStatus === null
        ? ` (Fetch error: ${fetchErrorReason(err, [apiKey ?? "", url])})`
        : ` (HTTP ${upstreamStatus}${upstreamText ? `: ${upstreamText}` : ""})`;
    return Response.json(
      { ok: false, error: `We couldn't send your inquiry just now. Please try again.${detail}` },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
    inFlightReferences.delete(inquiry.reference);
  }

  completedReferences.set(inquiry.reference, Date.now() + RATE_WINDOW_MS);
  return Response.json({ ok: true, reference: inquiry.reference });
}

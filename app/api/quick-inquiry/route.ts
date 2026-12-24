/**
 * POST /api/quick-inquiry
 *
 * Server-side proxy for the Quick Inquiry modal. Validates the submission,
 * applies a honeypot and per-IP rate limit, then forwards it to The
 * Terminal's Social Inquiries lane. The Terminal API key stays on the server.
 */

import {
  buildTerminalInquiry,
  TERMINAL_CATCH_DEFAULT_URL,
  validateInquiry,
} from "@/lib/quick-inquiry";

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
  if (!apiKey) {
    console.error("[quick-inquiry] TERMINAL_API_KEY is not set");
    return Response.json(
      {
        ok: false,
        error: "Quick inquiries are not connected yet. Please message the school on Facebook or call the registrar.",
      },
      { status: 503 },
    );
  }

  const url = process.env.TERMINAL_CATCH_URL || TERMINAL_CATCH_DEFAULT_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FORWARD_TIMEOUT_MS);
  inFlightReferences.add(inquiry.reference);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(buildTerminalInquiry(inquiry)),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`The Terminal returned HTTP ${response.status}`);
    }
  } catch (err) {
    console.error(
      "[quick-inquiry] forward failed",
      err instanceof Error ? err.message : "unknown error",
    );
    return Response.json(
      { ok: false, error: "We couldn't send your inquiry just now. Please try again." },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
    inFlightReferences.delete(inquiry.reference);
  }

  completedReferences.set(inquiry.reference, Date.now() + RATE_WINDOW_MS);
  return Response.json({ ok: true, reference: inquiry.reference });
}

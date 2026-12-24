/**
 * POST /api/quick-inquiry
 *
 * Server-side proxy for the Quick Inquiry modal. Validates the submission,
 * applies a honeypot and per-IP rate limit, then forwards it to The
 * Terminal's catch endpoint under the csda-term2027 app. The Terminal API key stays on the server.
 */

import {
  buildTerminalInquiry,
  cleanText,
  TERMINAL_CATCH_DEFAULT_URL,
  validateInquiry,
} from "@/lib/quick-inquiry";
import { school } from "@/data/program";

const TERMINAL_APP_ID = "csda-term2027";
const TERMINAL_SOURCE_EMAIL = "horizonenrollments.csda@gmail.com";

const BEST_TIMES = ["Morning 9–12", "Afternoon 1–5", "Evening 6–8"];
const WHATSAPP_TOPICS = ["2027 Schedule & Fees", "Beginner Requirements", "Installment Options"];
const INFO_PACKS = ["Include 2027 Syllabus", "Include Tuition & Payment Plan"];

type ChannelDetails = {
  best_time: string | null;
  topics: string[];
  info_packs: string[];
  messenger_handle: string;
};

function sanitizeDetails(raw: unknown): ChannelDetails {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const oneOf = (value: unknown, allowed: string[]) =>
    typeof value === "string" && allowed.includes(value) ? value : null;
  const manyOf = (value: unknown, allowed: string[]) =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string" && allowed.includes(item))
      : [];
  return {
    best_time: oneOf(source.best_time, BEST_TIMES),
    topics: manyOf(source.topics, WHATSAPP_TOPICS),
    info_packs: manyOf(source.info_packs, INFO_PACKS),
    messenger_handle: cleanText(source.messenger_handle, 80),
  };
}

function buildPayload(inquiry: NonNullable<ReturnType<typeof validateInquiry>["value"]>, rawDetails: unknown) {
  const base = buildTerminalInquiry(inquiry);
  const details = sanitizeDetails(rawDetails);
  const extras = [
    details.best_time ? `Best time: ${details.best_time}` : "",
    details.topics.length ? `Topics: ${details.topics.join(", ")}` : "",
    details.info_packs.length ? `Info packs: ${details.info_packs.join(", ")}` : "",
    details.messenger_handle ? `Messenger: ${details.messenger_handle}` : "",
  ].filter(Boolean);
  const channel = inquiry.sourceChannel === "App Visitor" ? "Direct App" : inquiry.sourceChannel;
  const head = `${inquiry.programName} • ${channel} • Preferred Reply: ${inquiry.preferredChannel}`;
  const headWithExtras = extras.length ? `${head} • ${extras.join(" • ")}` : head;
  return {
    ...base,
    app_id: TERMINAL_APP_ID,
    best_time: details.best_time,
    topics: details.topics,
    info_packs: details.info_packs,
    messenger_handle: details.messenger_handle,
    notes: `${headWithExtras} — Question: ${inquiry.question}`,
    source_email: TERMINAL_SOURCE_EMAIL,
    app_source: school.program,
  };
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

  const url = process.env.TERMINAL_CATCH_URL || TERMINAL_CATCH_DEFAULT_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FORWARD_TIMEOUT_MS);
  inFlightReferences.add(inquiry.reference);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(buildPayload(inquiry, body.channel_details)),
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

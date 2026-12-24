import { school } from "../data/program.js";

export const INQUIRY_APP_ID = "csda-term2027";
export const INQUIRY_SOURCE_EMAIL = "horizonenrollments.csda@gmail.com";
export const INQUIRY_SOURCE_APP = "CSDA Term 2027";
export const BEST_TIMES = ["Morning 9–12", "Afternoon 1–5", "Evening 6–8"];
export const WHATSAPP_TOPICS = ["2027 Schedule & Fees", "Beginner Requirements", "Installment Options"];
export const INFO_PACKS = ["Include 2027 Syllabus", "Include Tuition & Payment Plan"];
export const INQUIRY_CHANNELS = ["Facebook", "Instagram", "TikTok", "Messenger", "App Visitor"];
export const PREFERRED_REPLY_CHANNELS = ["Call / SMS", "Messenger", "WhatsApp / Viber", "Email"];
export const INQUIRY_REFERENCE_PATTERN = /^CSDA-2027-[A-Z0-9]{8}$/;
export const TERMINAL_CATCH_DEFAULT_URL = "https://theterminal-lake.vercel.app/api/catch";
export const MAX_QUESTION_LENGTH = 500;

const PH_MOBILE = /^(09\d{9}|\+639\d{9})$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Strip control characters and markup, collapse spaces, and cap the length. */
export function cleanText(value, max, { multiline = false } = {}) {
  if (typeof value !== "string") return "";
  const pattern = multiline
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g
    : /[\u0000-\u001F\u007F<>]/g;
  return value
    .replace(pattern, " ")
    .replace(multiline ? /[ \t]+/g : /\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Accepts 09XXXXXXXXX or +639XXXXXXXXX (spaces, dashes and brackets are ignored). */
export function normalizePhone(value) {
  const compact = String(value ?? "").replace(/[\s\-().]/g, "");
  return PH_MOBILE.test(compact) ? compact : null;
}

export function isValidEmail(value) {
  return value.length <= 254 && EMAIL.test(value);
}

/**
 * Validate and sanitize a quick inquiry. Returns { ok: true, value } with
 * cleaned fields, or { ok: false, error } with the first problem found.
 */
export function validateInquiry(input) {
  const source = input && typeof input === "object" ? input : {};

  const name = cleanText(source.name, 100);
  if (!name) return { ok: false, error: "Please enter the parent or student name." };

  const rawContact = cleanText(source.contact, 120);
  let email = "";
  let phone = "";
  if (rawContact.includes("@")) {
    if (!isValidEmail(rawContact)) return { ok: false, error: "Please enter a valid email address." };
    email = rawContact;
  } else {
    phone = normalizePhone(rawContact) ?? "";
    if (!phone) {
      return {
        ok: false,
        error: "Enter a PH mobile number (09XXXXXXXXX or +639XXXXXXXXX) or an email address.",
      };
    }
  }

  const preferredChannel = PREFERRED_REPLY_CHANNELS.includes(source.preferred_channel)
    ? source.preferred_channel
    : null;
  if (!preferredChannel) return { ok: false, error: "Choose how we should reply." };

  const question = cleanText(source.question, MAX_QUESTION_LENGTH, { multiline: true });
  if (!question) return { ok: false, error: "Please type your question." };

  const reference = typeof source.reference === "string" ? source.reference.trim() : "";
  if (!INQUIRY_REFERENCE_PATTERN.test(reference)) {
    return { ok: false, error: "This inquiry could not be identified. Please try again." };
  }

  const sourceChannel = INQUIRY_CHANNELS.includes(source.source_channel)
    ? source.source_channel
    : "App Visitor";

  const programName = cleanText(source.program_name, 80) || school.program;

  return {
    ok: true,
    value: {
      name,
      email,
      phone,
      preferredChannel,
      question,
      reference,
      sourceChannel,
      programName,
    },
  };
}

/** Build the payload forwarded to The Terminal's Social Inquiries lane. */
/** Keep only allow-listed channel options; drop anything else. */
export function sanitizeChannelDetails(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const oneOf = (value, allowed) => (typeof value === "string" && allowed.includes(value) ? value : null);
  const manyOf = (value, allowed) =>
    Array.isArray(value) ? value.filter((item) => typeof item === "string" && allowed.includes(item)) : [];
  return {
    best_time: oneOf(source.best_time, BEST_TIMES),
    topics: manyOf(source.topics, WHATSAPP_TOPICS),
    info_packs: manyOf(source.info_packs, INFO_PACKS),
    messenger_handle: cleanText(source.messenger_handle, 80),
  };
}

/**
 * Payload for The Terminal. Field names and app_id/source_email/app_source
 * match lib/terminal-submit.js; submission_type is "inquiry" so inquiries are
 * not filed as enrollments.
 */
export function buildTerminalInquiry(value, rawDetails) {
  const details = sanitizeChannelDetails(rawDetails);
  const channel = value.sourceChannel === "App Visitor" ? "Direct App" : value.sourceChannel;
  const contact = value.email || value.phone;
  const extras = [
    details.best_time ? `Best time: ${details.best_time}` : "",
    details.topics.length ? `Topics: ${details.topics.join(", ")}` : "",
    details.info_packs.length ? `Info packs: ${details.info_packs.join(", ")}` : "",
    details.messenger_handle ? `Messenger: ${details.messenger_handle}` : "",
  ].filter(Boolean);
  const head = `${value.programName} • ${channel} • Preferred Reply: ${value.preferredChannel}`;
  const headline = extras.length ? `${head} • ${extras.join(" • ")}` : head;
  return {
    app_id: INQUIRY_APP_ID,
    source_email: INQUIRY_SOURCE_EMAIL,
    app_source: school.program,
    submission_type: "inquiry",
    reference_id: value.reference,
    reference: value.reference,
    client_name: value.name,
    client_email: value.email,
    client_phone: value.phone,
    student: "",
    parent: value.name,
    email: value.email,
    phone: value.phone,
    full_name: value.name,
    contact,
    program: value.programName,
    plan: "Quick Inquiry",
    channel,
    source_app: INQUIRY_SOURCE_APP,
    preferred_channel: value.preferredChannel,
    question: value.question,
    best_time: details.best_time,
    topics: details.topics,
    info_packs: details.info_packs,
    messenger_handle: details.messenger_handle,
    notes: `${headline} — Question: ${value.question}`,
  };
}

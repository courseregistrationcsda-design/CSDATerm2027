import { school } from "../data/program.js";

export const INQUIRY_APP_ID = "social-inquiries";
export const INQUIRY_SOURCE_APP = "CSDA Term 2027";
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
export function buildTerminalInquiry(value) {
  const channel = value.sourceChannel === "App Visitor" ? "Direct App" : value.sourceChannel;
  const contact = value.email || value.phone;
  return {
    app_id: INQUIRY_APP_ID,
    submission_type: "inquiry",
    source_app: INQUIRY_SOURCE_APP,
    channel,
    reference: value.reference,
    full_name: value.name,
    email: value.email,
    phone: value.phone,
    contact,
    preferred_channel: value.preferredChannel,
    program_name: value.programName,
    question: value.question,
    notes: `${value.programName} • ${channel} • Preferred Reply: ${value.preferredChannel} — Question: ${value.question}`,
  };
}

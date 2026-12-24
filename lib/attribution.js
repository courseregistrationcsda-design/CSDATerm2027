import { INQUIRY_CHANNELS } from "./quick-inquiry.js";

export const ATTRIBUTION_KEY = "csda_inquiry_channel";

const PARAM_RULES = [
  ["Messenger", ["messenger"]],
  ["Facebook", ["facebook", "fb"]],
  ["Instagram", ["instagram", "ig"]],
  ["TikTok", ["tiktok"]],
];

const HOST_RULES = [
  ["Messenger", /(^|\.)messenger\.com$/],
  ["Facebook", /(^|\.)facebook\.com$/],
  ["Instagram", /(^|\.)instagram\.com$/],
  ["TikTok", /(^|\.)tiktok\.com$/],
];

export function channelFromParams(search) {
  const params = new URLSearchParams(search);
  const tokens = ["channel", "channels", "utm_source"]
    .map((key) => params.get(key))
    .filter(Boolean)
    .join(",")
    .toLowerCase()
    .split(/[\s,|;]+/);
  for (const [label, names] of PARAM_RULES) {
    if (tokens.some((token) => names.includes(token))) return label;
  }
  return null;
}

export function channelFromReferrer(referrer) {
  if (!referrer) return null;
  let host;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const [label, pattern] of HOST_RULES) {
    if (pattern.test(host)) return label;
  }
  return null;
}

/**
 * Record the visitor's social channel for this browser session. A channel
 * detected on this page load wins; otherwise the earlier value is kept so
 * attribution survives navigation between sections.
 */
export function captureSocialAttribution(storage, { search = "", referrer = "" } = {}) {
  const detected = channelFromParams(search) ?? channelFromReferrer(referrer);
  if (detected) {
    storage.setItem(ATTRIBUTION_KEY, detected);
    return detected;
  }
  const stored = storage.getItem(ATTRIBUTION_KEY);
  if (INQUIRY_CHANNELS.includes(stored)) return stored;
  storage.setItem(ATTRIBUTION_KEY, "App Visitor");
  return "App Visitor";
}

export function readSocialAttribution(storage) {
  const stored = storage?.getItem(ATTRIBUTION_KEY);
  return INQUIRY_CHANNELS.includes(stored) ? stored : "App Visitor";
}

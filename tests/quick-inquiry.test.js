import test from "node:test";
import assert from "node:assert/strict";
import { validateInquiry, buildInquiryFormFields, normalizePhone, messengerChatUrl } from "../lib/quick-inquiry.js";
import { buildTerminalPayload } from "../lib/terminal-submit.js";
import {
  captureSocialAttribution,
  channelFromParams,
  channelFromReferrer,
  ATTRIBUTION_KEY,
} from "../lib/attribution.js";

const base = {
  name: "Agapito Cruz",
  contact: "09171234567",
  preferred_channel: "Messenger",
  question: "Is the 3D track open for Term 2?",
  source_channel: "Instagram",
  reference: "CSDA-2027-ABCD2345",
};

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test("accepts PH mobile numbers in both formats", () => {
  assert.equal(normalizePhone("0917 123 4567"), "09171234567");
  assert.equal(normalizePhone("+63 917-123-4567"), "+639171234567");
  assert.equal(normalizePhone("0817123456"), null);
});

test("accepts a valid email as the contact", () => {
  const result = validateInquiry({ ...base, contact: "parent@example.com" });
  assert.equal(result.ok, true);
  assert.equal(result.value.email, "parent@example.com");
  assert.equal(result.value.phone, "");
});

test("rejects missing name, bad contact, and over-long questions are capped", () => {
  assert.equal(validateInquiry({ ...base, name: "   " }).ok, false);
  assert.equal(validateInquiry({ ...base, contact: "12345" }).ok, false);
  const long = validateInquiry({ ...base, question: "q".repeat(900) });
  assert.equal(long.ok, true);
  assert.equal(long.value.question.length, 500);
});

test("strips markup and control characters", () => {
  const result = validateInquiry({ ...base, name: "<b>Ana</b>\u0007" });
  assert.equal(result.value.name, "b Ana /b");
});

test("rejects malformed reference codes", () => {
  assert.equal(validateInquiry({ ...base, reference: "CSDA-2026-ABCD2345" }).ok, false);
});

test("inquiry payload goes through the enrollment builder with the Terminal field set", () => {
  const checked = validateInquiry({ ...base, source_channel: "App Visitor" });
  const payload = buildTerminalPayload(
    buildInquiryFormFields(checked.value, {
      best_time: "Evening 6–8",
      topics: ["Not a real topic"],
      messenger_handle: "ana<b>",
    }),
    checked.value.reference,
    undefined,
  );
  assert.equal(payload.app_id, "csda-term2027");
  assert.equal(payload.source_email, "horizonenrollments.csda@gmail.com");
  assert.equal(payload.term, "Quick Inquiry (Website)");
  assert.equal(payload.reference_id, "CSDA-2027-ABCD2345");
  assert.equal(payload.client_name, "Agapito Cruz");
  assert.equal(payload.client_email, "");
  assert.equal(payload.client_phone, "09171234567");
  assert.equal(payload.plan, "Quick Inquiry");
  assert.match(payload.notes, /^\[QUICK INQUIRY • Direct App\] • Preferred Reply: Messenger • Best time: Evening 6–8 • Messenger: ana b — Question: Is the 3D track open for Term 2\?$/);
});

test("inquiry payload has the same keys as an enrollment payload", () => {
  const checked = validateInquiry({ ...base, source_channel: "Instagram" });
  const inquiry = buildTerminalPayload(buildInquiryFormFields(checked.value), checked.value.reference, undefined);
  const enrollment = buildTerminalPayload(
    { parentName: "A", student: "B", parentEmail: "a@b.co", parentPhone: "09171234567", plan: "P", term: "T", notes: "" },
    "CSDA-2027-ABCD2345",
    undefined,
  );
  assert.deepEqual(Object.keys(inquiry).sort(), Object.keys(enrollment).sort());
});

test("detects channel from query parameters and referrer", () => {
  assert.equal(channelFromParams("?utm_source=tiktok"), "TikTok");
  assert.equal(channelFromParams("?channels=facebook,ads"), "Facebook");
  assert.equal(channelFromParams("?utm_source=newsletter"), null);
  assert.equal(channelFromReferrer("https://m.facebook.com/"), "Facebook");
  assert.equal(channelFromReferrer("https://www.messenger.com/t/1"), "Messenger");
  assert.equal(channelFromReferrer("not a url"), null);
});

test("attribution persists across navigation and defaults to App Visitor", () => {
  const storage = memoryStorage();
  assert.equal(captureSocialAttribution(storage, { referrer: "https://www.instagram.com/" }), "Instagram");
  assert.equal(captureSocialAttribution(storage, { search: "", referrer: "https://csda.example/" }), "Instagram");
  assert.equal(storage.getItem(ATTRIBUTION_KEY), "Instagram");

  const fresh = memoryStorage();
  assert.equal(captureSocialAttribution(fresh, {}), "App Visitor");
});

test("quick inquiry handler forwards an Inquiry payload under csda-term2027", async () => {
  const { default: handler } = await import("../api/quick-inquiry.js");
  const realFetch = globalThis.fetch;
  const previousUrl = process.env.TERMINAL_CATCH_URL;
  let sent = null;
  process.env.TERMINAL_CATCH_URL = "https://theterminal-lake.vercel.app/api/catch";
  globalThis.fetch = async (_url, opts) => {
    sent = JSON.parse(opts.body);
    return new Response("{}", { status: 201 });
  };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
  try {
    await handler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.42.0.1" },
        body: {
          name: "Ana Cruz",
          contact: "09171234567",
          preferred_channel: "Call / SMS",
          question: "When does Term 2 start?",
          source_channel: "Instagram",
          reference: "CSDA-2027-ABCD2345",
          program_name: "CSDA 2027 Term Classes",
          channel_details: { best_time: "Evening 6–8" },
        },
      },
      res,
    );
  } finally {
    globalThis.fetch = realFetch;
    if (previousUrl === undefined) delete process.env.TERMINAL_CATCH_URL;
    else process.env.TERMINAL_CATCH_URL = previousUrl;
  }
  assert.equal(res.statusCode, 200);
  assert.equal(sent.submission_type, "Inquiry");
  assert.equal(sent.app_id, "csda-term2027");
  assert.equal(sent.source_email, "horizonenrollments.csda@gmail.com");
  assert.equal(sent.client_email, "");
  assert.equal(sent.email, "");
  assert.equal(sent.program, "Quick Inquiry");
  assert.equal(sent.plan, "");
  assert.equal(sent.promo, "");
  assert.equal(sent.term, "Quick Inquiry (Website)");
  assert.match(sent.notes, /^\[QUICK INQUIRY • Instagram\] • Preferred Reply: Call \/ SMS • Best time: Evening 6–8 — Question: When does Term 2 start\?$/);
});

test("messengerChatUrl builds the documented m.me link with encoded ref and text", () => {
  const url = new URL(messengerChatUrl("CSDA-2027-ABCD2345"));
  assert.equal(url.origin, "https://m.me");
  assert.equal(url.pathname, "/CordilleraSchoolofDigitalArts");
  assert.equal(url.searchParams.get("ref"), "CSDA-2027-ABCD2345");
  assert.match(url.searchParams.get("text"), /Ref: CSDA-2027-ABCD2345$/);
});

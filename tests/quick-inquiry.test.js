import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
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

// --- PR #38 review regressions ---------------------------------------------

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexHtml = readFileSync(join(repoRoot, "index.html"), "utf8");
const inquiryTsx = readFileSync(join(repoRoot, "components", "quick-inquiry.tsx"), "utf8");

test("static modal mints one fresh reference per open, shared by the chat link and the submission", () => {
  const openQI = indexHtml.slice(indexHtml.indexOf("function openQI("), indexHtml.indexOf("function qiMountGlobal("));
  // A fresh reference every time the modal opens — never carried across close/reopen.
  assert.match(openQI, /qiAttempt=qiRef\(\);/);
  assert.equal(
    (indexHtml.match(/qiAttempt=null/g) || []).length,
    1,
    "only the initial declaration ever nulls the reference",
  );
  // The page-lifetime qiChat cache is gone.
  assert.ok(!/\bqiChat\b/.test(indexHtml), "no cached qiChat reference remains");
  // The Messenger tab link and the /api/quick-inquiry payload read the same value.
  assert.match(indexHtml, /qiMessengerUrl\(qiAttempt\|\|\(qiAttempt=qiRef\(\)\)\)/);
  assert.match(indexHtml, /const reference=qiAttempt\|\|\(qiAttempt=qiRef\(\)\);/);
});

test("static modal ignores a quick-inquiry response that resolves after the dialog changed", () => {
  const qiSubmit = indexHtml.slice(indexHtml.indexOf("async function qiSubmit("), indexHtml.indexOf("function openQI("));
  const capture = qiSubmit.indexOf("const activeOv=qiOv;");
  assert.ok(capture >= 0, "captures the active modal instance");
  assert.ok(capture < qiSubmit.indexOf('fetch("/api/quick-inquiry"'), "captures it before the fetch");
  assert.match(qiSubmit, /if\(qiOv!==activeOv\) return;/, "stale success callbacks are dropped");
  assert.match(qiSubmit, /if\(qiOv===activeOv\) qiFail\(/, "stale network errors never touch a replacement dialog");
  assert.ok(!/if\(!qiOv\) return;/.test(qiSubmit), "the old non-null-only guard is gone");
  assert.ok(!/if\(qiOv\) qiFail\(/.test(qiSubmit), "the old catch-all guard is gone");
  const guardAt = qiSubmit.indexOf("if(qiOv!==activeOv) return;");
  const mutationAt = qiSubmit.indexOf("f.hidden=true");
  const confirmAt = qiSubmit.indexOf(".qi-done");
  assert.ok(guardAt >= 0 && mutationAt >= 0 && confirmAt >= 0, "the guard and the success-path mutations are present");
  assert.ok(guardAt < mutationAt, "the guard runs before the first success-path DOM update");
  assert.ok(guardAt < confirmAt, "the guard runs before the confirmation is read");
});

test("static modal shows the Messenger chat card on every confirmation screen", () => {
  const doneBlock = indexHtml.slice(indexHtml.indexOf('class="qi-done"'), indexHtml.indexOf("function qiApply("));
  const card = doneBlock.match(/<a class="qi-fb qi-msg"[^>]*>/);
  assert.ok(card, "the confirmation keeps its chat card");
  assert.ok(!card[0].includes("data-show"), "the card is not gated behind the Messenger tab");
  assert.ok(!card[0].includes("hidden"), "the card is visible whenever the confirmation is");
  assert.match(
    indexHtml,
    /done\.querySelector\("\.qi-msg"\)\.href=qiMessengerUrl\(/,
    "the card is wired to the submitted reference",
  );
});

test("react modal shares one reference between the Messenger link and the submission", () => {
  assert.ok(!/attemptRef/.test(inquiryTsx), "the separate submission reference is gone");
  assert.ok(!/chatReference/.test(inquiryTsx), "the separate chat reference is gone");
  assert.match(inquiryTsx, /const \[sessionReference, setSessionReference\] = useState\(newReference\);/, "one fresh reference per modal open");
  assert.match(inquiryTsx, /const reference = sessionReference;/, "the submission uses that reference");
  assert.match(
    inquiryTsx,
    /<MessengerChatCard reference=\{sessionReference\} \/>/,
    "the Messenger tab link uses that reference",
  );
});

test("react confirmation renders the Messenger chat card for every reply channel", () => {
  const start = inquiryTsx.indexOf('status === "Confirmed" && sentReference ? (');
  assert.ok(start >= 0, "the confirmation branch exists");
  const confirmed = inquiryTsx.slice(start, inquiryTsx.indexOf("<form onSubmit={submit}", start));
  const cards = confirmed.match(/<MessengerChatCard reference=\{sentReference\} \/>/g) || [];
  assert.equal(cards.length, 1, "exactly one shared confirmation card");
  // The card sits after the closing of both ternary branches, so every channel gets it.
  assert.match(confirmed, /<\/>\s*\)}\s*<MessengerChatCard reference=\{sentReference\} \/>/);
  const messengerBranch = confirmed.slice(confirmed.indexOf("isMessenger ? ("), confirmed.indexOf(") : ("));
  assert.ok(!messengerBranch.includes("<MessengerChatCard"), "no longer nested in the Messenger-only branch");
  const cardAt = confirmed.indexOf("<MessengerChatCard reference={sentReference} />");
  assert.ok(cardAt < confirmed.indexOf("onClick={onClose}"), "renders above the Done button");
});

test("edits after a failed submit mint a fresh reference shared by the retry and the chat link", () => {
  const editedFn = inquiryTsx.slice(inquiryTsx.indexOf("function edited() {"), inquiryTsx.indexOf("function chooseChannel"));
  assert.match(editedFn, /if \(status === "Error"\)/, "rotation is gated on the failed state");
  assert.match(editedFn, /setSessionReference\(newReference\(\)\);/, "the React dialog rotates on the first edit after a failure");
  assert.equal(
    (inquiryTsx.match(/setSessionReference\(newReference\(\)\)/g) || []).length,
    1,
    "rotation happens in exactly one place",
  );
  const qiFailBody = indexHtml.slice(indexHtml.indexOf("function qiFail("), indexHtml.indexOf("function qiEdited("));
  assert.match(qiFailBody, /qiFailed=true;/, "the static modal records every failed attempt");
  const qiEditedBody = indexHtml.slice(indexHtml.indexOf("function qiEdited("), indexHtml.indexOf("function qiDetails("));
  assert.match(qiEditedBody, /qiAttempt=qiRef\(\);/, "editing after a failure mints a fresh reference");
  assert.match(qiEditedBody, /qi-chat-body \.qi-fb/, "the in-form chat link href is rewritten");
  assert.match(qiEditedBody, /\.qi-done \.qi-msg/, "the confirmation chat href is rewritten");
  const openQI = indexHtml.slice(indexHtml.indexOf("function openQI("), indexHtml.indexOf("function qiMountGlobal("));
  assert.match(openQI, /qiFailed=false;/, "each modal open starts with a clean failure flag");
  assert.equal((openQI.match(/qiEdited\(\);/g) || []).length, 5, "every edit path checks for rotation");
});

test("inline qiMessengerUrl builds the m.me chat link from its reference argument", () => {
  const start = indexHtml.indexOf("function qiMessengerUrl(ref){");
  const end = indexHtml.indexOf("function qiFormatPhone(v){", start);
  assert.ok(start >= 0 && end > start, "the inline builder is present and extractable");
  const buildUrl = new Function(`${indexHtml.slice(start, end)}\nreturn qiMessengerUrl;`)();
  const reference = "CSDA-2027-ABCD2345";
  const url = new URL(buildUrl(reference));
  assert.equal(url.origin, "https://m.me");
  assert.equal(url.pathname, "/CordilleraSchoolofDigitalArts");
  assert.equal(url.searchParams.get("ref"), reference);
  assert.equal(
    url.searchParams.get("text"),
    "Hi CSDA, I have a question about the 2027 terms. Ref: " + reference,
  );
});

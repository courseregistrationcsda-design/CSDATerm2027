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
  assert.match(
    qiSubmit,
    /if\(qiOv===activeOv\)\{ if\(qiContent\(f\)!==snapshot\) qiRotate\(\); qiFail\(/,
    "stale network errors never touch a replacement dialog",
  );
  assert.ok(!/if\(!qiOv\) return;/.test(qiSubmit), "the old non-null-only guard is gone");
  assert.ok(!/if\(qiOv\) qiFail\(/.test(qiSubmit), "the old catch-all guard is gone");
  const fetchAt = qiSubmit.indexOf('fetch("/api/quick-inquiry"');
  const responseAt = qiSubmit.indexOf("const d=await r.json()");
  const guardAt = qiSubmit.indexOf("if(qiOv!==activeOv) return;");
  const failureAt = qiSubmit.indexOf("if(!r.ok||!d?.ok)");
  const mutationAt = qiSubmit.indexOf("f.hidden=true");
  const confirmAt = qiSubmit.indexOf(".qi-done");
  assert.ok(
    fetchAt >= 0 && responseAt >= 0 && guardAt >= 0 && failureAt >= 0 && mutationAt >= 0 && confirmAt >= 0,
    "the request, response, guard, failure branch and success-path mutations are all present",
  );
  assert.ok(fetchAt < responseAt, "the request is issued before the response is read");
  assert.ok(responseAt < guardAt, "the guard runs after the awaited response, not before the fetch");
  assert.ok(guardAt < failureAt, "the guard runs on the shared path before the failure branch, so stale successes are dropped too");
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
  assert.match(
    editedFn,
    /Reference updated — reopen the Messenger link/,
    "the React dialog tells the user the reference changed",
  );
  const qiFailBody = indexHtml.slice(indexHtml.indexOf("function qiFail("), indexHtml.indexOf("function qiEdited("));
  assert.match(qiFailBody, /qiFailed=true;/, "the static modal records every failed attempt");
  const qiEditedBody = indexHtml.slice(indexHtml.indexOf("function qiEdited("), indexHtml.indexOf("function qiDetails("));
  assert.match(qiEditedBody, /qiAttempt=qiRef\(\);/, "editing after a failure mints a fresh reference");
  assert.match(qiEditedBody, /const url=qiMessengerUrl\(qiAttempt\);/, "the fresh reference is built into a chat URL");
  assert.match(qiEditedBody, /if\(chatLink\) chatLink\.href=url;/, "the in-form chat link href receives the fresh URL");
  assert.match(qiEditedBody, /if\(doneLink\) doneLink\.href=url;/, "the confirmation chat href receives the fresh URL");
  assert.match(qiEditedBody, /err\.hidden=true/, "a handled edit clears the stale error message");
  assert.match(
    qiEditedBody,
    /Reference updated — reopen the Messenger link/,
    "the static dialog tells the user the reference changed",
  );
  const openQI = indexHtml.slice(indexHtml.indexOf("function openQI("), indexHtml.indexOf("function qiMountGlobal("));
  assert.match(openQI, /qiFailed=false;/, "each modal open starts with a clean failure flag");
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

test("every edit handler invokes the rotation helper and no-op interactions skip it", () => {
  const chooseChannel = inquiryTsx.slice(inquiryTsx.indexOf("function chooseChannel"), inquiryTsx.indexOf("function onChannelKey"));
  assert.match(chooseChannel, /if \(next === channel\) return;/, "a same-channel pick is a no-op");
  assert.match(chooseChannel, /edited\(\);/, "a real channel change invokes edited()");
  const appendPrompt = inquiryTsx.slice(inquiryTsx.indexOf("function appendPrompt"), inquiryTsx.indexOf("function channelDetails"));
  assert.match(appendPrompt, /edited\(\);/, "the prompt button invokes edited()");
  assert.match(appendPrompt, /\.slice\(0, MAX_QUESTION_LENGTH\)/, "the appended prompt is capped to the API-effective length");
  assert.match(appendPrompt, /next === question\) return;/, "a prompt that changes nothing skips the rotation");
  for (const setter of ["setName", "setHandle", "setEmail", "setPhone", "setQuestion", "setBestTime", "setTopics", "setPacks"]) {
    let at = inquiryTsx.indexOf(setter);
    assert.ok(at >= 0, `${setter} exists`);
    let handlers = 0;
    while (at !== -1) {
      const after = inquiryTsx.slice(at + setter.length, at + setter.length + 40);
      if (/^\]\s*=\s*useState/.test(after)) {
        at = inquiryTsx.indexOf(setter, at + 1);
        continue;
      }
      const before = inquiryTsx.slice(Math.max(0, at - 300), at);
      assert.match(before, /edited\(\);/, `${setter} handler invokes edited()`);
      handlers++;
      at = inquiryTsx.indexOf(setter, at + 1);
    }
    assert.ok(handlers >= 1, `${setter} has at least one edit handler`);
  }
  const openQI = indexHtml.slice(indexHtml.indexOf("function openQI("), indexHtml.indexOf("function qiMountGlobal("));
  const listeners = [
    [openQI.indexOf('pills.addEventListener("click"'), openQI.indexOf('pills.addEventListener("keydown"')],
    [openQI.indexOf('pills.addEventListener("keydown"'), openQI.indexOf('qiOv.querySelector(".qi-chat-body")')],
    [openQI.indexOf('qiOv.querySelector(".qi-chat-body").addEventListener("click"'), openQI.indexOf('qiOv.querySelector(".qi-form").addEventListener("click"')],
    [openQI.indexOf('qiOv.querySelector(".qi-form").addEventListener("click"'), openQI.indexOf('qiOv.querySelector(".qi-form").addEventListener("input"')],
    [openQI.indexOf('qiOv.querySelector(".qi-form").addEventListener("input"'), openQI.indexOf('qiOv.querySelector(".qi-form").addEventListener("submit"')],
  ];
  for (const [start, end] of listeners) {
    assert.ok(start >= 0 && end > start, "listener present");
    assert.match(openQI.slice(start, end), /qiEdited\(\)/, "listener invokes qiEdited()");
  }
  assert.match(
    openQI.slice(listeners[0][0], listeners[0][1]),
    /if\(changed\) qiEdited\(\);/,
    "re-picking the current channel does not rotate",
  );
  assert.match(
    openQI.slice(listeners[2][0], listeners[2][1]),
    /if\(ta\.value!==before\) qiEdited\(\);/,
    "a prompt click that changes nothing does not rotate",
  );
});

test("pending edits are detected by content comparison and never fall through to confirmation", () => {
  const submitBody = inquiryTsx.slice(inquiryTsx.indexOf("async function submit("), inquiryTsx.indexOf("const isMessenger"));
  assert.ok(!/pendingEditRef/.test(inquiryTsx), "the change flag was replaced by payload content comparison");
  const snapshotAt = submitBody.indexOf("const contentSnapshot = contentLatestRef.current;");
  assert.ok(snapshotAt >= 0, "the payload content is captured");
  assert.ok(snapshotAt < submitBody.indexOf("fetch("), "the capture happens before the request is issued");
  assert.equal(
    (submitBody.match(/contentLatestRef\.current !== contentSnapshot/g) || []).length,
    3,
    "both failure paths and the success path compare against the payload",
  );
  const failureAt = submitBody.indexOf("if (!response.ok || !data?.ok)");
  const pendingAt = submitBody.indexOf("data?.pending");
  const confirmAt = submitBody.indexOf("setSentReference");
  assert.ok(failureAt >= 0 && pendingAt > failureAt && confirmAt > pendingAt, "failure, pending and success checks are in order");
  assert.match(
    submitBody.slice(failureAt, pendingAt),
    /contentLatestRef\.current !== contentSnapshot/,
    "a failure with changed content rotates the reference",
  );
  assert.match(submitBody.slice(pendingAt, pendingAt + 240), /return;/, "the pending branch returns before the content check");
  const successCheck = submitBody.lastIndexOf("contentLatestRef.current !== contentSnapshot", confirmAt);
  assert.ok(successCheck > pendingAt, "the success comparison runs after the pending branch");
  assert.match(submitBody.slice(successCheck, confirmAt), /return;/, "the pending-edit branch returns before the confirmation");
  const catchAt = submitBody.indexOf("} catch (err)");
  assert.match(
    submitBody.slice(catchAt),
    /contentLatestRef\.current !== contentSnapshot/,
    "a network failure with changed content rotates the reference",
  );
  assert.ok(!/qiSeq|qiSubmitSeq/.test(indexHtml), "the edit counter was replaced by payload content comparison");
  const qiSubmitBody = indexHtml.slice(indexHtml.indexOf("async function qiSubmit("), indexHtml.indexOf("function openQI("));
  const snapshotStaticAt = qiSubmitBody.indexOf("const snapshot=qiContent(f);");
  assert.ok(snapshotStaticAt >= 0, "the static payload content is captured");
  assert.ok(snapshotStaticAt < qiSubmitBody.indexOf('fetch("/api/quick-inquiry"'), "the static capture happens before the request");
  assert.equal((qiSubmitBody.match(/qiContent\(f\)/g) || []).length, 4, "capture plus three comparisons");
  const staticFailureAt = qiSubmitBody.indexOf("if(!r.ok||!d?.ok)");
  const staticPendingAt = qiSubmitBody.indexOf("d&&d.pending");
  const staticConfirmAt = qiSubmitBody.indexOf("f.hidden=true");
  const staticSuccessCheck = qiSubmitBody.indexOf("qiContent(f)!==snapshot", staticPendingAt);
  assert.ok(
    staticFailureAt >= 0 && staticPendingAt > staticFailureAt && staticSuccessCheck > staticPendingAt && staticConfirmAt > staticSuccessCheck,
    "the static failure, pending and success checks are in order",
  );
  assert.match(
    qiSubmitBody.slice(staticFailureAt, staticPendingAt),
    /qiContent\(f\)!==snapshot/,
    "a static failure with changed content rotates the reference",
  );
  assert.match(qiSubmitBody.slice(staticPendingAt, staticSuccessCheck), /return;/, "the static pending branch returns before the content check");
  assert.match(qiSubmitBody.slice(staticSuccessCheck, staticConfirmAt), /return;/, "the static pending-edit branch returns before the confirmation");
});

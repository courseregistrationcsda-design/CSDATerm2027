import test from "node:test";
import assert from "node:assert/strict";
import { buildQuote } from "../lib/quote.js";
import { buildTerminalPayload, submitEnrollmentToTerminal } from "../lib/terminal-submit.js";

const quote = buildQuote({
  plan: "earlyBird",
  termId: "term-1",
  schedule: "installments",
  mode: "f2f",
  moduleIds: [],
  legacyScope: "term",
});
const referenceId = "CSDA-2027-Q6OIBAKN7";

const submitted = {
  student: "WEDNESDAY CRUZ",
  parentName: "AGAPITO CRUZ",
  parentEmail: "parent@example.com",
  parentPhone: "+639171234567",
  termId: "term-1",
  plan: "earlyBird",
  mode: "f2f",
  schedule: "installments",
  moduleIds: [],
  legacyScope: "term",
  custom_answer: "Preserve this",
};

test("Terminal payload matches Enrollment Report schema and preserves custom fields", () => {
  const payload = buildTerminalPayload(submitted, referenceId, quote);

  assert.deepEqual(payload, {
    ...submitted,
    app_id: "csda-term2027",
    source_email: "horizonenrollments.csda@gmail.com",
    app_source: "CSDA 2027 Term Classes",
    submission_type: "Enrollment",
    reference_id: referenceId,
    client_name: "AGAPITO CRUZ",
    client_email: "parent@example.com",
    client_phone: "+639171234567",
    student: "WEDNESDAY CRUZ",
    parent: "AGAPITO CRUZ",
    email: "parent@example.com",
    phone: "+639171234567",
    program: "Early Bird Term 1 (Character Concept Design to 3D)",
    plan: "Early Bird Term 1 (Character Concept Design to 3D)",
    mode: "Face to Face",
    paymentPlan: "Pay in 3 — 50% down, 30% mid-term, 20% at the end",
    grossSubtotal: 25270,
    discountAmount: 3790,
    discountLabel: "Early Bird Discount (15%)",
    total: 21480,
    courses: [
      {
        course: "Early Bird Term 1 (Character Concept Design to 3D)",
        rate: 25270,
      },
    ],
    paymentSchedule: [
      { stageNumber: 1, stage: "50% down", dueDate: "at enrollment", share: "50%", amountDue: 10740 },
      { stageNumber: 2, stage: "30% mid-term", dueDate: "February 22, 2027", share: "30%", amountDue: 6440 },
      { stageNumber: 3, stage: "20% final", dueDate: "March 29, 2027", share: "20%", amountDue: 4300 },
    ],
    notes: "",
    promo: "earlyBird",
  });
});

test("test mode never makes a live Terminal request", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const originalFetch = globalThis.fetch;
  let calls = 0;
  process.env.NODE_ENV = "test";
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("Live network request attempted in test");
  };

  try {
    await submitEnrollmentToTerminal(submitted, referenceId, quote);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test("request is a JSON POST with a five-second abort timer and no key header", async () => {
  const envKeys = ["NODE_ENV", "NODE_TEST_CONTEXT", "VITEST", "JEST_WORKER_ID", "CSDA_DISABLE_TERMINAL"];
  const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let request;
  let timeoutMs;

  process.env.NODE_ENV = "development";
  for (const key of envKeys.slice(1)) delete process.env[key];
  globalThis.setTimeout = (_callback, ms) => {
    timeoutMs = ms;
    return { mockedTimer: true };
  };
  globalThis.clearTimeout = () => {};
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200 };
  };

  try {
    await submitEnrollmentToTerminal(submitted, referenceId, quote);

    assert.equal(request.url, "https://theterminal-lake.vercel.app/api/catch");
    assert.equal(request.options.method, "POST");
    assert.deepEqual(request.options.headers, { "Content-Type": "application/json" });
    assert.equal(timeoutMs, 5000);
    const body = JSON.parse(request.options.body);
    assert.equal(body.app_id, "csda-term2027");
    assert.equal(body.source_email, "horizonenrollments.csda@gmail.com");
    assert.equal(body.app_source, "CSDA 2027 Term Classes");
    assert.equal(body.submission_type, "Enrollment");
    assert.equal(body.reference_id, referenceId);
    assert.equal(body.student, submitted.student);
    assert.equal(body.parent, submitted.parentName);
    assert.equal(body.email, submitted.parentEmail);
    assert.equal(body.phone, submitted.parentPhone);
    assert.equal(body.program, "Early Bird Term 1 (Character Concept Design to 3D)");
    assert.equal(body.grossSubtotal, 25270);
    assert.equal(body.discountAmount, 3790);
    assert.equal(body.total, 21480);
    assert.equal(body.courses[0].rate, 25270);
    assert.equal(body.paymentSchedule.length, 3);
    assert.equal(body.paymentSchedule[0].amountDue, 10740);
    assert.equal(body.custom_answer, "Preserve this");
    assert.equal("x-terminal-key" in request.options.headers, false);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
    for (const key of envKeys) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { buildTerminalPayload, submitEnrollmentToTerminal } from "../lib/terminal-submit.js";

test("Terminal envelope includes required identity and every submitted field", () => {
  const submitted = {
    student: "Student Name",
    parentName: "Parent Name",
    parentEmail: "parent@example.com",
    parentPhone: "+639171234567",
    termId: "term-1",
    schedule: "full",
    plan: "earlyBird",
    custom_answer: "Preserve this",
  };

  assert.deepEqual(buildTerminalPayload(submitted), {
    ...submitted,
    full_name: "Student Name",
    email: "parent@example.com",
    phone: "+639171234567",
    program: "CSDA 2027 Term Classes",
    promo: "earlyBird",
    app_id: "csda-term2027",
    source_email: "horizonenrollments.csda@gmail.com",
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
    await submitEnrollmentToTerminal({ student: "Synthetic Test Student" });
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test("the request is a JSON POST with a five-second abort timer and no key header", async () => {
  const envKeys = ["NODE_ENV", "NODE_TEST_CONTEXT", "VITEST", "JEST_WORKER_ID", "CSDA_DISABLE_TERMINAL"];
  const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let request;
  let timeoutMs;

  process.env.NODE_ENV = "development";
  for (const key of envKeys.slice(1)) delete process.env[key];
  globalThis.setTimeout = (callback, ms) => {
    timeoutMs = ms;
    return { callback };
  };
  globalThis.clearTimeout = () => {};
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200 };
  };

  try {
    await submitEnrollmentToTerminal({
      student: "Synthetic Test Student",
      parentName: "Synthetic Test Parent",
      parentEmail: "parent@example.com",
      parentPhone: "09170000000",
      plan: "earlyBird",
      custom_field: "retained",
    });

    assert.equal(request.url, "https://theterminal-lake.vercel.app/api/catch");
    assert.equal(request.options.method, "POST");
    assert.deepEqual(request.options.headers, { "Content-Type": "application/json" });
    assert.equal(timeoutMs, 5000);
    const body = JSON.parse(request.options.body);
    assert.equal(body.app_id, "csda-term2027");
    assert.equal(body.source_email, "horizonenrollments.csda@gmail.com");
    assert.equal(body.full_name, "Synthetic Test Student");
    assert.equal(body.email, "parent@example.com");
    assert.equal(body.phone, "09170000000");
    assert.equal(body.program, "CSDA 2027 Term Classes");
    assert.equal(body.promo, "earlyBird");
    assert.equal(body.student, "Synthetic Test Student");
    assert.equal(body.custom_field, "retained");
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

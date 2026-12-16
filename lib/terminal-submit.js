import { school } from "../data/program.js";

const TERMINAL_URL = "https://theterminal-lake.vercel.app/api/catch";
const TERMINAL_APP_ID = "csda-term2027";
const SOURCE_EMAIL = "horizonenrollments.csda@gmail.com";

/**
 * Forward enrollment data to The Terminal without making enrollment success
 * depend on the receiver. Automated tests can set NODE_ENV=test or
 * CSDA_DISABLE_TERMINAL=true to guarantee no production network calls occur.
 */
export function buildTerminalPayload(formFields) {
  const input = formFields && typeof formFields === "object" ? formFields : {};
  return {
    ...input,
    full_name: input.student ?? input.full_name ?? input.parentName ?? "",
    email: input.parentEmail ?? input.email ?? "",
    phone: input.parentPhone ?? input.phone ?? "",
    program: input.program ?? school.program,
    promo: input.promo ?? input.plan ?? "",
    app_id: TERMINAL_APP_ID,
    source_email: SOURCE_EMAIL,
  };
}

export async function submitEnrollmentToTerminal(formFields) {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.NODE_TEST_CONTEXT ||
    process.env.VITEST ||
    process.env.JEST_WORKER_ID ||
    process.env.CSDA_DISABLE_TERMINAL === "true"
  ) {
    return;
  }

  const payload = buildTerminalPayload(formFields);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(TERMINAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error(`[terminal:enrollment] receiver returned HTTP ${response.status}`);
    }
  } catch (error) {
    // Enrollment confirmation and email delivery must not depend on Terminal.
    console.error("[terminal:enrollment] delivery failed", error instanceof Error ? error.message : "unknown error");
  } finally {
    clearTimeout(timeout);
  }
}

import { school } from "../data/program.js";
import { PAYMENT_SCHEMES } from "./quote.js";

const TERMINAL_URL = "https://theterminal-lake.vercel.app/api/catch";
const TERMINAL_APP_ID = "csda-term2027";
const SOURCE_EMAIL = "horizonenrollments.csda@gmail.com";

function displayDueDate(value) {
  if (!value) return "";
  if (value === "at enrollment") return value;

  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function describeDiscount(quote) {
  if (!quote?.discountAmount || !quote.regularTotal) return "";
  const percentage = ((quote.discountAmount / quote.regularTotal) * 100)
    .toFixed(1)
    .replace(/\.0$/, "");
  const label = quote.plan === "earlyBird"
    ? "Early Bird Discount"
    : quote.plan === "modules"
      ? "Module Discount"
      : `${quote.planLabel} Discount`;
  return `${label} (${percentage}%)`;
}

/** Build The Terminal's structured Enrollment Report record. */
export function buildTerminalPayload(formFields, referenceId, quote) {
  const input = formFields && typeof formFields === "object" ? formFields : {};
  const termTitle = quote?.termName ? ` (${quote.termName})` : "";
  const selectedProgramTitle = `${quote?.planLabel || input.plan || "Enrollment"}${termTitle}`;
  const grossSubtotal = Number(quote?.regularTotal ?? 0);
  const discountAmount = Number(quote?.discountAmount ?? 0);
  const total = Number(quote?.total ?? 0);
  const payments = Array.isArray(quote?.payments) ? quote.payments : [];

  return {
    ...input,
    app_id: TERMINAL_APP_ID,
    source_email: SOURCE_EMAIL,
    app_source: school.program,
    submission_type: "Enrollment",
    reference_id: referenceId || input.reference_id || input.reference || "",
    client_name: input.parentName || input.student || "",
    client_email: input.parentEmail || input.email || "",
    client_phone: input.parentPhone || input.phone || "",

    student: input.student || "",
    parent: input.parentName || "",
    email: input.parentEmail || input.email || "",
    phone: input.parentPhone || input.phone || "",
    program: selectedProgramTitle,
    plan: selectedProgramTitle,
    mode: quote?.mode === "online" ? "Online" : "Face to Face",
    paymentPlan: PAYMENT_SCHEMES[quote?.schedule] || input.paymentPlan || input.schedule || "",
    grossSubtotal,
    discountAmount,
    discountLabel: describeDiscount(quote),
    total,
    courses: [
      {
        course: selectedProgramTitle,
        rate: grossSubtotal,
      },
    ],
    paymentSchedule: payments.map((stage, index) => ({
      stageNumber: index + 1,
      stage: stage.label,
      dueDate: displayDueDate(stage.dueOn),
      share: `${total ? Math.round((stage.amount / total) * 100) : 0}%`,
      amountDue: Number(stage.amount),
    })),
    notes: input.applicantNotes ?? input.notes ?? "",
    // Keep the selected promo/plan ID alongside the human-readable plan field.
    promo: input.promo ?? input.plan ?? "",
  };
}

/**
 * Forward enrollment data without making confirmation or email delivery
 * depend on The Terminal. Tests can set NODE_ENV=test or
 * CSDA_DISABLE_TERMINAL=true to block all live network calls.
 */
export async function submitEnrollmentToTerminal(formFields, referenceId, quote) {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.NODE_TEST_CONTEXT ||
    process.env.VITEST ||
    process.env.JEST_WORKER_ID ||
    process.env.CSDA_DISABLE_TERMINAL === "true"
  ) {
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const payload = buildTerminalPayload(formFields, referenceId, quote);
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

"use client";

import { useMemo, useState } from "react";
import type { Screen } from "@/components/app-shell";
import { useNow } from "@/components/use-now";
import { buildQuote, PLANS, MODES, SCHEDULES, php } from "@/lib/quote";
import { phaseForTerm, formatDateLong } from "@/lib/phase";
import { terms, school, fees } from "@/data/program";
import { TERMINAL_APP_SOURCE, submitToTerminal } from "@/lib/terminal-client";

const STEPS = ["Student", "Plan", "Payment", "Parent & review"] as const;

interface FormState {
  termId: string;
  plan: string;
  mode: string;
  schedule: string;
  moduleIds: number[];
  legacyScope: string;
  student: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
}

const initialState: FormState = {
  termId: terms[0].id,
  plan: "earlyBird",
  mode: "f2f",
  schedule: "full",
  moduleIds: [],
  legacyScope: "term",
  student: "",
  parentName: "",
  parentEmail: "",
  parentPhone: "",
};

/**
 * Enroll — a four-step wizard (student → plan → payment → parent &
 * review) with a live total pinned to the foot.
 *
 * No card details are ever collected. Nothing is charged.
 */
export function EnrollScreen({
  onEnrolled,
  onNavigate,
}: {
  onEnrolled: (result: { reference: string; mailSent: boolean; student: string }) => void;
  onNavigate: (screen: Screen) => void;
}) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(initialState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live quote from the current choices — displayed on every step.
  const quote = useMemo(
    () =>
      buildQuote({
        plan: form.plan,
        termId: form.termId,
        schedule: form.schedule,
        mode: form.mode,
        moduleIds: form.moduleIds,
        legacyScope: form.legacyScope,
      }),
    [form],
  );

  const term = terms.find((t) => t.id === form.termId) ?? terms[0];
  const now = useNow(60_000);
  const phase = useMemo(
    () => phaseForTerm(term, now ?? new Date(0)),
    [term, now],
  );

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleModule(idx: number) {
    setForm((prev) => {
      const has = prev.moduleIds.includes(idx);
      return {
        ...prev,
        moduleIds: has
          ? prev.moduleIds.filter((i) => i !== idx)
          : [...prev.moduleIds, idx].sort((a, b) => a - b),
      };
    });
  }

  const stepValid = [
    step === 0 ? form.student.trim().length > 1 : true,
    true,
    true,
    step === 3
      ? form.parentName.trim().length > 1 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.parentEmail)
      : true,
  ][step];

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          student: form.student.trim(),
          parentName: form.parentName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Something went wrong");
        setSubmitting(false);
        return;
      }
      // Forward to The Terminal BEFORE the confirmation screen shows.
      const term = terms.find((t) => t.id === form.termId) ?? terms[0];
      const modeRaw = form.mode === "online" ? "online" : "f2f";
      let poolRequest = false;
      try {
        poolRequest = Boolean(phaseForTerm(term, new Date()).poolOpen);
      } catch {
        poolRequest = false;
      }
      const terminal = await submitToTerminal({
        reference_id: data.reference,
        app_source: TERMINAL_APP_SOURCE,
        submission_type: "enrollment",
        client_name: form.parentName.trim(),
        client_email: form.parentEmail.trim(),
        client_phone: form.parentPhone.trim(),
        raw_payload: {
          kind: poolRequest ? "pool_signup" : "enrollment",
          student: form.student.trim(),
          parent_name: form.parentName.trim(),
          parent_email: form.parentEmail.trim(),
          parent_phone: form.parentPhone.trim(),
          plan: form.plan,
          learning_mode: modeRaw === "online" ? "Online" : "Baguio Onsite",
          mode: modeRaw,
          schedule: form.schedule,
          term: term ? term.name : form.termId,
          term_id: form.termId,
          modules: form.moduleIds,
          legacy_scope: form.legacyScope,
          pool_request: poolRequest,
        },
      });
      if (!terminal.ok) {
        setSubmitting(false);
        setError(
          "We couldn't save your enrollment to the registrar's system just now. Your details are still on this screen — tap Submit again to retry.",
        );
        return;
      }
      onEnrolled({
        reference: data.reference,
        mailSent: data.emails.familySent && data.emails.registrarSent,
        student: form.student.trim(),
      });
    } catch {
      setError("Network error — please try again");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-40 pt-6 lg:max-w-4xl lg:px-8 lg:pt-10">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900 md:text-2xl">
        Enroll
      </h1>

      {/* Step indicator */}
      <ol className="mt-4 flex items-center gap-1 text-xs">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-1">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                i <= step ? "bg-zinc-900 text-white" : "bg-zinc-200 text-zinc-600"
              }`}
            >
              {i < step ? "✓" : i + 1}
            </span>
            <span
              className={`hidden sm:inline ${i === step ? "font-semibold text-zinc-900" : "text-zinc-500"}`}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && <span className="text-zinc-300">·</span>}
          </li>
        ))}
      </ol>

      {/* Term not enrollable right now */}
      {!phase.enrollable && (
        <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
          Enrollment is not open for {term.name} yet. It opens on{" "}
          {phase.publishedOn}. You can still join the pool below.
        </div>
      )}

      <div className="mt-6">
        {step === 0 && <StepStudent form={form} update={update} />}
        {step === 1 && (
          <StepPlan
            form={form}
            update={update}
            toggleModule={toggleModule}
            phase={phase}
            onNavigate={onNavigate}
          />
        )}
        {step === 2 && <StepPayment form={form} update={update} quote={quote} />}
        {step === 3 && <StepReview form={form} quote={quote} term={term} />}
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Footer controls */}
      <div className="mt-8 flex items-center gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
          >
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            disabled={!stepValid}
            className="ml-auto rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={submitting || !stepValid}
            className="ml-auto rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {submitting ? "Sending…" : "Submit enrollment"}
          </button>
        )}
      </div>

      {/* Live total pinned to the foot */}
      <div
        className="fixed inset-x-0 bottom-14 z-20 border-t border-zinc-200 bg-white/95 backdrop-blur md:bottom-0 md:border-b md:border-t-0"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <p className="text-xs text-zinc-500">
              {quote.planLabel} · {quote.modeLabel} · {quote.sessions} sessions
            </p>
            <p className="text-lg font-bold text-zinc-900">{php(quote.total)}</p>
          </div>
          {quote.savings > 0 && (
            <p className="text-sm font-medium text-emerald-700">
              Save {php(quote.savings)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function StepStudent({
  form,
  update,
}: {
  form: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}) {
  return (
    <div className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5">
      <Field label="Student name">
        <input
          type="text"
          value={form.student}
          onChange={(e) => update("student", e.target.value)}
          placeholder="e. Mia dela Cruz"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Parent / guardian name">
          <input
            type="text"
            value={form.parentName}
            onChange={(e) => update("parentName", e.target.value)}
            placeholder="e. Ana dela Cruz"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
          />
        </Field>
        <Field label="Contact number">
          <input
            type="tel"
            value={form.parentPhone}
            onChange={(e) => update("parentPhone", e.target.value)}
            placeholder="e. 09xx xxx xxx"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
          />
        </Field>
      </div>
      <Field label="Parent email (where the confirmation goes)">
        <input
          type="email"
          value={form.parentEmail}
          onChange={(e) => update("parentEmail", e.target.value)}
          placeholder="e. ana@example.com"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
        />
      </Field>
    </div>
  );
}

function StepPlan({
  form,
  update,
  toggleModule,
  phase,
  onNavigate,
}: {
  form: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  toggleModule: (idx: number) => void;
  phase: ReturnType<typeof phaseForTerm>;
  onNavigate: (screen: Screen) => void;
}) {
  return (
    <div className="space-y-5">
      <Field label="Term">
        <div className="flex flex-wrap gap-2">
          {terms.map((term) => (
            <button
              key={term.id}
              type="button"
              onClick={() => update("termId", term.id)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                form.termId === term.id
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              Term {term.index} · {term.name}
            </button>
          ))}
        </div>
      </Field>

      {/* Delivery mode */}
      <Field label="Delivery mode">
        <div className="flex flex-wrap gap-2">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => update("mode", mode.id)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                form.mode === mode.id
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          Online / after-office carries a +10% markup over the Face-to-Face base rate.
        </p>
      </Field>

      {/* Plan */}
      <div>
        <p className="mb-2 text-sm font-semibold text-zinc-900">Plan</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PLANS.map((plan) => {
            const disabled =
              plan.id === "earlyBird" &&
              !phase.earlyBird &&
              form.termId === terms[0].id;
            return (
              <button
                key={plan.id}
                type="button"
                disabled={disabled}
                onClick={() => update("plan", plan.id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  form.plan === plan.id
                    ? "border-zinc-900 bg-zinc-50"
                    : "border-zinc-200 bg-white hover:border-zinc-400"
                } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
              >
                <p className="text-sm font-semibold text-zinc-900">{plan.label}</p>
                <p className="text-xs text-zinc-500">{plan.subtitle}</p>
              </button>
            );
          })}
        </div>
        {phase.earlyBird && form.plan !== "earlyBird" && (
          <button
            type="button"
            onClick={() => onNavigate("fees")}
            className="mt-2 text-xs font-medium text-emerald-700 hover:underline"
          >
            Early bird is live — see the Fees screen for details
          </button>
        )}
      </div>

      {/* Module picker (when modules plan) */}
      {form.plan === "modules" && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <p className="mb-2 text-sm font-semibold text-zinc-900">Select modules</p>
          <p className="mb-3 text-xs text-zinc-500">
            Pick 2 or more to trigger the 10% module promo.
          </p>
          <div className="space-y-2">
            {fees.modules.map((m) => {
              const selected = form.moduleIds.includes(m.index);
              return (
                <button
                  key={m.index}
                  type="button"
                  onClick={() => toggleModule(m.index)}
                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm transition-colors ${
                    selected
                      ? "border-zinc-900 bg-zinc-50"
                      : "border-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  <span className="font-medium text-zinc-900">{m.label}</span>
                  <span className="text-xs text-zinc-500">
                    {m.sessions} sessions · {php(form.mode === "online" ? m.online : m.f2f)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Legacy scope (when legacy plan) */}
      {form.plan === "legacy" && (
        <Field label="Legacy scope">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => update("legacyScope", "term")}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                form.legacyScope === "term"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              1 Term ({php(fees.bundles.legacyTerm.f2f)})
            </button>
            <button
              type="button"
              onClick={() => update("legacyScope", "fullYear")}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                form.legacyScope === "fullYear"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              Full Year ({php(fees.bundles.legacyFullYear.f2f)})
            </button>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            For past CSDA workshoppers, alumni, or immediate family.
          </p>
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Payment schedule">
          <select
            value={form.schedule}
            onChange={(e) => update("schedule", e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
          >
            {SCHEDULES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <p className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
        Discounts are non-stackable — only one promotional tier applies per enrollee.
      </p>
    </div>
  );
}

function StepPayment({
  form,
  update,
  quote,
}: {
  form: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  quote: ReturnType<typeof buildQuote>;
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h3 className="font-semibold text-zinc-900">Payment schedule</h3>
        <div className="mt-3 space-y-2">
          {quote.payments.map((p, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 text-sm"
            >
              <span className="text-zinc-700">
                {p.label}
                {p.dueOn && (
                  <span className="text-zinc-400">
                    · due {p.dueOn === "at enrollment" ? p.dueOn : formatDateLong(p.dueOn)}
                  </span>
                )}
              </span>
              <span className="font-semibold text-zinc-900">{php(p.amount)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <p className="font-semibold text-amber-900">No payments online</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-amber-900">
          {["Call the registrar first", "Confirm the amount", "Only then pay", "Screenshot the slip", "Reply with the screenshot"].map(
            (step) => (
              <li key={step}>{step}</li>
            ),
          )}
        </ol>
        <p className="mt-3 text-xs text-amber-800">
          Bank: Security Bank Corporation · Cordillera School of Digital Arts,
          Inc. · acct 0000007820893. CSDA will never ask you to deposit to a
          personal account.
        </p>
        <p className="mt-3 text-xs text-amber-800">
          Change the schedule above if you&apos;d rather pay in full, split
          it in half, or pay in three parts.
        </p>
      </div>

      <Field label="Payment schedule">
        <select
          value={form.schedule}
          onChange={(e) => update("schedule", e.target.value)}
          className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
        >
          {SCHEDULES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}

function StepReview({
  form,
  quote,
  term,
}: {
  form: FormState;
  quote: ReturnType<typeof buildQuote>;
  term: { name: string };
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h3 className="font-semibold text-zinc-900">Review your enrollment</h3>
        <dl className="mt-3 space-y-2 text-sm">
          <Row label="Student" value={form.student} />
          <Row label="Term" value={`Term — ${term.name}`} />
          <Row label="Plan" value={quote.planLabel} />
          <Row label="Delivery" value={quote.modeLabel} />
          <Row label="Sessions" value={String(quote.sessions)} />
          <Row label="Parent" value={form.parentName} />
          <Row label="Email" value={form.parentEmail} />
          {form.parentPhone && <Row label="Phone" value={form.parentPhone} />}
          {quote.discountLabel && <Row label="Discount" value={quote.discountLabel} />}
        </dl>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h3 className="font-semibold text-zinc-900">Amount</h3>
        <dl className="mt-3 space-y-2 text-sm">
          {quote.lines.map((line, i) => (
            <Row
              key={i}
              label={line.label}
              value={line.amount < 0 ? `– ${php(-line.amount)}` : php(line.amount)}
            />
          ))}
          <div className="mt-2 flex items-center justify-between border-t border-zinc-100 pt-2">
            <dt className="font-bold text-zinc-900">Total</dt>
            <dd className="text-lg font-bold text-zinc-900">{php(quote.total)}</dd>
          </div>
        </dl>
      </div>

      <p className="text-xs text-zinc-500">
        By submitting, you agree to the enrollment terms. A registrar will call
        you to confirm the seat before any payment. Your confirmation email
        goes to {school.enrollmentInbox}.
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-zinc-900">
        {label}
      </span>
      {children}
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right font-medium text-zinc-900">{value}</dd>
    </div>
  );
}

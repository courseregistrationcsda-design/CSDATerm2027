"use client";

import { useMemo, useState } from "react";
import { fees, terms } from "@/data/program";
import {
  buildQuote,
  php,
  PLANS,
  MODES,
  SCHEDULES,
  getPlan,
} from "@/lib/quote";
import { useNow } from "@/components/use-now";
import {
  earlyBirdUntilOf,
  isEarlyBirdActive,
  formatDateLong,
} from "@/lib/phase";

/**
 * Real-time course-flow calculator for the Fees tab. Anyone — enrollees
 * or casual visitors — can build their own combination (plan, mode,
 * term, schedule, modules, legacy scope) and see the exact price, line
 * items, savings, and payment split live. Every number comes from the
 * same `buildQuote` engine used by POST /api/enroll, so the figure can
 * never drift from what the registrar will actually charge.
 */
export function CourseFlowCalculator({
  onNavigate,
}: {
  onNavigate?: (screen: "enroll") => void;
}) {
  const now = useNow(1000);

  const [plan, setPlan] = useState<string>("single");
  const [mode, setMode] = useState<"f2f" | "online">("f2f");
  const [termId, setTermId] = useState<string>(terms[0].id);
  // Schedule ids come from SCHEDULES (lib/quote.js): full, half and
  // installments. The union used to say "full" | "perTerm", which no
  // longer existed — the buttons cast the id into it, so the type no
  // longer described what the component actually held.
  const [schedule, setSchedule] = useState<string>("full");
  const [moduleIds, setModuleIds] = useState<number[]>([1]);
  const [legacyScope, setLegacyScope] = useState<"term" | "fullYear">("term");

  // The early-bird plan is only valid for the term whose window is live
  // (or, if none is live yet, the earliest upcoming one). We surface the
  // active/upcoming term as the default and warn when the window is closed.
  const earlyBirdState = useMemo(() => {
    if (now == null) return { term: null, active: false, next: null };
    const active = terms.find((t) => isEarlyBirdActive(t, now)) ?? null;
    if (active) return { term: active, active: true, next: null };
    const upcoming = terms
      .map((t) => ({ t, end: earlyBirdUntilOf(t) }))
      .filter((x) => x.end && x.end > isoToday(now))
      .sort((a, b) => a.end!.localeCompare(b.end!))[0];
    return {
      term: upcoming ? upcoming.t : null,
      active: false,
      next: upcoming ? upcoming.end ?? null : null,
    };
  }, [now]);

  const effectivePlan =
    plan === "earlyBird" && earlyBirdState.term ? earlyBirdState.term.id : plan;

  // Keep the term in sync with the early-bird window.
  const effectiveTermId =
    plan === "earlyBird" && earlyBirdState.term ? earlyBirdState.term.id : termId;

  let quote;
  let quoteError: string | null = null;
  try {
    quote = buildQuote({
      plan,
      mode,
      termId: effectiveTermId,
      schedule,
      moduleIds,
      legacyScope,
    });
  } catch (err) {
    quoteError = err instanceof Error ? err.message : "Invalid selection.";
    quote = null;
  }

  const planDef = getPlan(plan);
  const multiTerm =
    plan === "combo" || plan === "fullYear" || (plan === "legacy" && legacyScope === "fullYear");

  return (
    <div className="rounded-3xl border border-ink-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink-900">
            Build your own course flow
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Pick your plan, delivery mode, and schedule — your exact price
            updates in real time. For every visitor, free to use.
          </p>
        </div>
      </div>

      {/* Plan picker */}
      <fieldset className="mt-5">
        <legend className="text-xs font-bold uppercase tracking-wide text-ink-500">
          Plan
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {PLANS.map((p) => {
            const disabled =
              p.id === "earlyBird" && !earlyBirdState.term;
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => setPlan(p.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  plan === p.id
                    ? "border-brand-900 bg-brand-900 text-white"
                    : "border-ink-300 bg-white text-ink-700 hover:border-ink-500"
                } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Early-bird notice */}
      {plan === "earlyBird" && earlyBirdState.term && (
        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
          {earlyBirdState.active
            ? `Early Bird is live for ${earlyBirdState.term.name} — ends ${earlyBirdUntilOf(earlyBirdState.term)} (15% off).`
            : `Next Early Bird window for ${earlyBirdState.term.name} — ends ${earlyBirdUntilOf(earlyBirdState.term)} (15% off, 15 days before start).`}
        </div>
      )}

      {/* Delivery mode */}
      <fieldset className="mt-5">
        <legend className="text-xs font-bold uppercase tracking-wide text-ink-500">
          Delivery mode
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id as "f2f" | "online")}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === m.id
                  ? "border-brand-900 bg-brand-900 text-white"
                  : "border-ink-300 bg-white text-ink-700 hover:border-ink-500"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Term picker (for plans that reference a term) */}
      {plan !== "modules" && plan !== "testDrive" && (
        <fieldset className="mt-5">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-500">
            {multiTerm ? "Starting term" : "Term"}
          </legend>
          <select
            value={effectiveTermId}
            onChange={(e) => setTermId(e.target.value)}
            className="mt-2 w-full rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-brand-700 focus:outline-none"
          >
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {formatDateLong(t.startDate)} – {formatDateLong(t.endDate)}
              </option>
            ))}
          </select>
        </fieldset>
      )}

      {/* Legacy scope */}
      {plan === "legacy" && (
        <fieldset className="mt-5">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-500">
            Legacy scope
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              { id: "term", label: "1 Term" },
              { id: "fullYear", label: "Full Year (3 terms)" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setLegacyScope(s.id as "term" | "fullYear")}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  legacyScope === s.id
                    ? "border-brand-900 bg-brand-900 text-white"
                    : "border-ink-300 bg-white text-ink-700 hover:border-ink-500"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {/* Module picker */}
      {plan === "modules" && (
        <fieldset className="mt-5">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-500">
            Modules (pick 1+)
          </legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {fees.modules.map((m) => {
              const checked = moduleIds.includes(m.index);
              return (
                <button
                  key={m.index}
                  type="button"
                  onClick={() =>
                    setModuleIds((prev) =>
                      checked
                        ? prev.filter((x) => x !== m.index)
                        : [...prev, m.index].sort((a, b) => a - b),
                    )
                  }
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                    checked
                      ? "border-brand-700 bg-brand-50"
                      : "border-ink-300 bg-white hover:border-ink-500"
                  }`}
                >
                  <span className="font-medium text-ink-900">{m.label}</span>
                  <span className="text-ink-500">
                    {m.sessions} sessions ·{" "}
                    {php(mode === "online" ? m.online : m.f2f)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-ink-500">
            {moduleIds.length >= 2
              ? "2+ modules — 10% promo applied automatically."
              : "Add 2+ modules to unlock the 10% promo."}
          </p>
        </fieldset>
      )}

      {/* Payment schedule */}
      {quote && quote.payments.length > 1 && (
        <fieldset className="mt-5">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-500">
            Payment schedule
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SCHEDULES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSchedule(s.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  schedule === s.id
                    ? "border-brand-900 bg-brand-900 text-white"
                    : "border-ink-300 bg-white text-ink-700 hover:border-ink-500"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {/* Live quote */}
      <div className="mt-5 rounded-2xl bg-ink-50 p-4">
        {quoteError ? (
          <p className="text-sm text-rose-700">{quoteError}</p>
        ) : quote ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-500">
                {quote.planLabel}
              </span>
              <span className="text-xs text-ink-500">{quote.modeLabel}</span>
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink-900">
              {php(quote.total)}
            </p>

            <div className="mt-3 space-y-1.5 text-sm">
              {quote.lines.map((line) => (
                <div
                  key={line.label}
                  className="flex items-center justify-between"
                >
                  <span className="text-ink-600">{line.label}</span>
                  <span
                    className={`tabular-nums ${
                      line.amount < 0
                        ? "font-semibold text-emerald-700"
                        : "text-ink-900"
                    }`}
                  >
                    {line.amount < 0 ? "−" : ""}
                    {php(Math.abs(line.amount))}
                  </span>
                </div>
              ))}
              {quote.savings > 0 && (
                <div className="flex items-center justify-between border-t border-ink-200 pt-1.5">
                  <span className="text-xs text-emerald-700">You save</span>
                  <span className="text-xs font-semibold text-emerald-700">
                    {php(quote.savings)}
                  </span>
                </div>
              )}
            </div>

            {quote.payments.length > 1 && (
              <div className="mt-3 rounded-xl bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-500">
                  Payment split
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-ink-700">
                  {quote.payments.map((p) => (
                    <li key={p.label} className="flex items-center justify-between">
                      <span>
                        {p.label}
                        {p.dueOn ? (
                          <span className="text-ink-400">
                            · due {p.dueOn === "at enrollment" ? p.dueOn : formatDateLong(p.dueOn)}
                          </span>
                        ) : null}
                      </span>
                      <span className="tabular-nums text-ink-900">
                        {php(p.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-3 text-[0.7rem] text-ink-400">
              Live estimate from the same engine the registrar uses. No
              payment here — confirm your seat on the Enroll screen.
            </p>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("enroll")}
                className="mt-3 w-full rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-700"
              >
                Enroll with this plan
              </button>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

function isoToday(now: Date) {
  return now.toISOString().slice(0, 10);
}

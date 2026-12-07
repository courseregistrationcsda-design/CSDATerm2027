"use client";

import { useMemo } from "react";
import type { Screen } from "@/components/app-shell";
import { useNow } from "@/components/use-now";
import { school, terms, keyFacts, schedule, phases, campaignAnchors } from "@/data/program";
import { countdownParts, phaseSummary } from "@/lib/phase";

/**
 * Home — banner, program title, tagline, live countdown to Term 1,
 * key facts, the annual term & campaign calendar, and one button.
 */
export function HomeScreen({
  onNavigate,
}: {
  onNavigate: (screen: Screen) => void;
}) {
  const now = useNow(1000);
  const countdown = useMemo(
    () => (now ? countdownParts(terms[0].startDate, now) : null),
    [now],
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 lg:max-w-5xl lg:px-8 lg:pt-10">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-700 p-8 text-white shadow-lg md:p-12">
        <PaperCutArt />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-300">
            {school.program}
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight md:text-4xl">
            {school.edition}
          </h1>
          <p className="mt-3 max-w-md text-sm text-zinc-300 md:text-base">
            Three 14-week terms of creative digital arts — {schedule.days.join(", ")},{" "}
            {schedule.format.toLowerCase()}, in Baguio. One seat at a time.
          </p>

          {countdown && countdown.future && (
            <div className="mt-6 inline-flex items-center gap-3 rounded-full bg-white/10 px-4 py-2 text-sm">
              <span className="text-zinc-300">Term 1 starts in</span>
              <strong className="tabular-nums">
                {countdown.days}d {countdown.hours}h {countdown.minutes}m {countdown.seconds}s
              </strong>
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate("enroll")}
            className="mt-6 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-zinc-900 shadow transition-transform hover:scale-[1.02] active:scale-95"
          >
            Enroll now
          </button>
        </div>
      </div>

      {/* Weekly schedule */}
      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
          Weekly class schedule
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {schedule.days.map((day) => (
            <span
              key={day}
              className="rounded-full bg-zinc-900 px-3 py-1 font-semibold text-white"
            >
              {day}
            </span>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-sm text-zinc-700">
          {schedule.timeSlots.map((slot) => (
            <span
              key={slot.label}
              className={`rounded-full border px-3 py-1 ${
                slot.mode === "Online"
                  ? "border-sky-300 bg-sky-50 text-sky-800"
                  : "border-zinc-300"
              }`}
            >
              {slot.label}{" "}
              <span className="text-xs text-zinc-500">{slot.mode}</span>
            </span>
          ))}
        </div>
      </section>

      {/* Four key facts */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {keyFacts.map((fact) => (
          <div
            key={fact}
            className="rounded-2xl border border-zinc-200 bg-white p-4 text-center"
          >
            <p className="text-sm font-semibold text-zinc-900">{fact}</p>
          </div>
        ))}
      </div>

      {/* Annual term & campaign calendar */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">Annual term calendar</h2>
          <button
            type="button"
            onClick={() => onNavigate("terms")}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            See terms →
          </button>
        </div>
        <ol className="mt-3 space-y-2">
          {phases.map((phase, i) => (
            <li
              key={phase.name}
              className="flex items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-600">
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900">
                  {phase.name}{" "}
                  <span className="font-normal text-zinc-500">· {phase.period}</span>
                </p>
                <p className="text-xs text-zinc-600">{phase.activity}</p>
                <p className="mt-0.5 text-xs text-zinc-500">{phase.milestone}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Campaign anchors */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-zinc-900">Campaign anchors</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {campaignAnchors.map((anchor) => (
            <div
              key={anchor.id}
              className="rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <p className="text-sm font-semibold text-zinc-900">{anchor.label}</p>
              <p className="mt-1 text-xs text-zinc-600">{anchor.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Layered SVG shapes evoking a paper-cut banner (placeholder artwork). */
function PaperCutArt() {
  return (
    <svg
      className="absolute -right-6 -top-6 h-40 w-40 opacity-25 md:-right-10 md:h-56 md:w-56"
      viewBox="0 0 200 200"
      aria-hidden
    >
      <circle cx="100" cy="100" r="90" fill="#c2410c" />
      <circle cx="100" cy="100" r="66" fill="none" stroke="#0e7490" strokeWidth="14" />
      <path d="M100 30 L150 100 L100 170 L50 100 Z" fill="none" stroke="#fde68a" strokeWidth="10" />
      <circle cx="100" cy="100" r="22" fill="#7c3aed" />
    </svg>
  );
}

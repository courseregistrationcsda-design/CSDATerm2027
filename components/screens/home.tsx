"use client";

import { useMemo } from "react";
import type { Screen } from "@/components/app-shell";
import { useNow } from "@/components/use-now";
import { school, terms, keyFacts } from "@/data/program";
import { countdownParts } from "@/lib/phase";

/**
 * Home — paper-cut banner, program title, tagline, live countdown to
 * Term 1, four key facts, one button.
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
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 md:pt-10">
      {/* Paper-cut style banner (CSS art — placeholder for the real artwork) */}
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
            A Saturday homeschool program for young makers in Baguio —
            four terms of creative digital arts, one seat at a time.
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

      {/* Term quick list */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">Four terms, 2027</h2>
          <button
            type="button"
            onClick={() => onNavigate("terms")}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            See all →
          </button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {terms.map((term) => (
            <button
              key={term.id}
              type="button"
              onClick={() => onNavigate("terms")}
              className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 text-left transition-shadow hover:shadow-md"
            >
              <span
                className="h-10 w-10 shrink-0 rounded-xl"
                style={{ backgroundColor: term.color }}
                aria-hidden
              />
              <span>
                <span className="block font-semibold text-zinc-900">Term {term.index} · {term.name}</span>
                <span className="block text-xs text-zinc-500">{term.startDate} – {term.endDate}</span>
              </span>
            </button>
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

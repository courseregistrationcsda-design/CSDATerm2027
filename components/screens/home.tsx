"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import type { Screen } from "@/components/app-shell";
import { useNow } from "@/components/use-now";
import Countdown from "@/components/countdown";
import {
  terms,
  keyFacts,
  schedule,
  phases,
  fees,
} from "@/data/program";
import {
  activeEarlyBirdTerm,
  addDays,
  countdownParts,
  earlyBirdUntilOf,
  formatDateLong,
  nextEarlyBirdWindow,
  nextTermStart,
} from "@/lib/phase";

/**
 * Home — banner with a live countdown to the next term, the Early Bird
 * 15% CTA (active through each term's configured deadline), weekly
 * schedule, key facts, and the annual term calendar as a compressed
 * table.
 */
export function HomeScreen({
  onNavigate,
}: {
  onNavigate: (screen: Screen) => void;
}) {
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const now = useNow(1000);

  const nextStart = useMemo(
    () => (now ? nextTermStart(now) : null),
    [now],
  );

  const earlyBird = useMemo(
    () => (now ? activeEarlyBirdTerm(now) : null),
    [now],
  );

  const nextWindow = useMemo(
    () => (now ? nextEarlyBirdWindow(now) : null),
    [now],
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 lg:max-w-5xl lg:px-8 lg:pt-10">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-700 p-8 text-white shadow-lg md:p-12">
        <PaperCutArt />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/28 via-black/22 to-black/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(20,18,16,0.30)_0%,rgba(20,18,16,0.12)_65%,transparent_100%)]"
        />
        <div className="relative z-10">
          {logoLoadFailed ? (
            <div
              role="img"
              aria-label="CSDA 2027 Term Classes"
              className="mx-auto mb-3 flex aspect-[1471/459] w-full max-w-[340px] items-center justify-center px-1 text-center text-[clamp(1.35rem,5vw,2rem)] font-black uppercase leading-tight tracking-wide text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)] sm:max-w-[420px]"
            >
              CSDA 2027 TERM CLASSES
            </div>
          ) : (
            <Image
              src="/art/term%20logo%202027.png"
              alt="Cordillera School of Digital Arts 2027 Term Classes"
              width={1471}
              height={459}
              decoding="async"
              fetchPriority="high"
              loading="eager"
              unoptimized
              onError={() => setLogoLoadFailed(true)}
              className="mx-auto block bg-transparent mb-3 w-full max-w-[340px] h-auto drop-shadow-[0_0_1px_rgba(250,247,242,0.55)] drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)] sm:max-w-[420px]"
            />
          )}
          <h1 className="text-center text-2xl font-bold text-white md:text-3xl">
            CSDA 2027 Term Class
          </h1>
          <p className="mt-3 max-w-md text-sm text-zinc-300 md:text-base">
            Three 14-week terms of creative digital arts — {schedule.days.join(", ")},{" "}
            {schedule.format.toLowerCase()}, in Baguio. One seat at a time.
          </p>

          {nextStart ? (
            <div className="mt-6 inline-flex flex-col gap-2 rounded-full bg-white/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-4">
              <span className="text-zinc-300">
                {nextStart.name} starts in
              </span>
              <Countdown targetIso={nextStart.startDate} compact label="" />
            </div>
          ) : (
            <div className="mt-6 inline-flex items-center rounded-full bg-white/10 px-4 py-2 text-sm text-zinc-300">
              All three terms are now underway — see the Terms tab.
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

      {/* Early Bird CTA */}
      <EarlyBirdCta
        activeTerm={earlyBird}
        nextWindow={nextWindow}
        now={now}
        onNavigate={onNavigate}
      />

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

      {/* Gallery — all uploaded artworks in random order with subtle drift */}

      {/* Annual term calendar — compressed table */}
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
        <div className="mt-3 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="hidden grid-cols-12 gap-2 bg-zinc-50 px-4 py-2.5 text-[0.7rem] font-bold uppercase tracking-wide text-zinc-500 sm:grid">
            <span className="col-span-3">Phase</span>
            <span className="col-span-3">Dates</span>
            <span className="col-span-4">Focus</span>
            <span className="col-span-2 text-right">Detail</span>
          </div>
          <ol>
            {phases.map((phase, i) => (
              <li
                key={phase.name}
                className={`grid grid-cols-12 gap-2 border-t border-zinc-100 px-4 py-3 text-sm last:border-b ${
                  i % 2 === 0 ? "bg-white" : "bg-zinc-50/60"
                }`}
              >
                <span className="col-span-12 font-semibold text-zinc-900 sm:col-span-3">
                  <span className="text-xs font-bold text-brand-700">
                    {String(i + 1).padStart(2, "0")}
                  </span>{" "}
                  {phase.name}
                </span>
                <span className="col-span-12 text-zinc-700 sm:col-span-3">
                  {phase.period}
                </span>
                <span className="col-span-12 text-zinc-600 sm:col-span-4">
                  {phase.activity}
                </span>
                <span className="col-span-12 text-right text-xs text-zinc-500 sm:col-span-2">
                  {phase.milestone}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

/**
 * Early Bird 15% CTA. Shown live while a term's early-bird window is
 * open (through its configured deadline). Outside an active
 * window, it counts down to the next early-bird deadline so visitors
 * always have a reason to come back.
 */
function EarlyBirdCta({
  activeTerm,
  nextWindow,
  now,
  onNavigate,
}: {
  activeTerm: typeof terms[number] | null;
  nextWindow: { term: typeof terms[number]; opensOn: string; closesOn: string | null } | null;
  now: Date | null;
  onNavigate: (screen: Screen) => void;
}) {
  // Case 1: a term's early-bird window is live right now.
  if (activeTerm && earlyBirdUntilOf(activeTerm) && now) {
    const earlyBirdEnd = earlyBirdUntilOf(activeTerm);
    const days = countdownParts(addDays(earlyBirdEnd, 1), now);
    const f2fPrice = fees.bundles.earlyBird.f2f;
    return (
      <section className="mt-6 overflow-hidden rounded-3xl border border-emerald-200 bg-emerald-50 p-6 shadow-sm md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center rounded-full bg-emerald-600 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-white">
              Early Bird · 15% OFF · Live now
            </p>
            <h2 className="mt-2 text-lg font-bold text-emerald-900">
              Lock in {activeTerm.name} before it&apos;s gone
            </h2>
            <p className="mt-1 text-sm text-emerald-800">
              Early Bird ends in{" "}
              <strong className="tabular-nums">
                {days.days}d {days.hours}h {days.minutes}m {days.seconds}s
              </strong>{" "}
              — deadline {formatDateLong(earlyBirdEnd)}; term starts{" "}
              {formatDateLong(activeTerm.startDate)}.
            </p>
          </div>
          {f2fPrice != null ? (
            <div className="rounded-2xl bg-white px-4 py-3 text-right shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                From
              </p>
              <p className="text-2xl font-bold tabular-nums text-emerald-900">
                ₱{f2fPrice.toLocaleString("en-PH")}
              </p>
              <p className="text-[0.65rem] text-emerald-600">
                was ₱{fees.termF2F.toLocaleString("en-PH")} F2F
              </p>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onNavigate("enroll")}
          className="mt-4 w-full rounded-full bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-emerald-800"
        >
          Claim Early Bird 15%
        </button>
      </section>
    );
  }

  // Case 2: no live window — point to the next upcoming early-bird.
  if (nextWindow && now) {
    const opens = countdownParts(nextWindow.opensOn, now);
    if (opens.future) {
      return (
        <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
            Next Early Bird window
          </p>
          <p className="mt-1 text-sm text-zinc-700">
            Early Bird 15% OFF for {nextWindow.term.name} opens in{" "}
            <strong className="tabular-nums">
              {opens.days}d {opens.hours}h {opens.minutes}m {opens.seconds}s
            </strong>
            , and ends {formatDateLong(nextWindow.closesOn)}.
          </p>
        </section>
      );
    }
  }

  return null;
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

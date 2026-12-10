"use client";

import { useEffect, useMemo, useState } from "react";
import type { Screen } from "@/components/app-shell";
import { useNow } from "@/components/use-now";
import Countdown from "@/components/countdown";
import {
  school,
  terms,
  keyFacts,
  schedule,
  phases,
  fees,
} from "@/data/program";
import {
  activeEarlyBirdTerm,
  countdownParts,
  earlyBirdUntilOf,
  formatDateLong,
  nextEarlyBirdWindow,
  nextTermStart,
} from "@/lib/phase";

/**
 * Home — banner with a live countdown to the next term, the Early Bird
 * 15% CTA (active up to 15 days before each term's start), weekly
 * schedule, key facts, and the annual term calendar as a compressed
 * table.
 */
export function HomeScreen({
  onNavigate,
}: {
  onNavigate: (screen: Screen) => void;
}) {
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
      <HomeGallery />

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
 * open (up to 15 days before that term starts). Outside an active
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
    const days = countdownParts(earlyBirdEnd, now);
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
              — {formatDateLong(activeTerm.startDate)} start.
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
            .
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

/** Landing page gallery — all uploaded artworks in random order with subtle drift. */
function HomeGallery() {
  const [activeFilter, setActiveFilter] = useState<"All" | "Concept Art" | "2D Animation" | "3D Builds">(
    "All",
  );
  const [selectedArtwork, setSelectedArtwork] = useState<{
    id: number;
    src: string;
    cap: string;
    stage: string;
    badge: string;
    module: string;
  } | null>(null);
  type GalleryItem = (typeof GALLERY_ITEMS)[number];
  const [shuffled, setShuffled] = useState<GalleryItem[]>([]);

  const GALLERY_ITEMS = [
    { id: 1, src: "/art/art-cover.jpg", cap: "Studio showcase cover", stage: "Concept Art", badge: "Concept Art", module: "Module 1: Character Design Fundamentals" },
    { id: 2, src: "/art/art-splash.jpg", cap: "Splash study — colour & form", stage: "Concept Art", badge: "Concept Art", module: "Module 2: Concept Art for Character Design" },
    { id: 3, src: "/art/art-23.jpg", cap: "Composition No. 23", stage: "Concept Art", badge: "Concept Art", module: "Module 2: Concept Art for Character Design" },
    { id: 4, src: "/art/art-25.jpg", cap: "Composition No. 25", stage: "2D Animation", badge: "2D Animation", module: "Module 3: 2D Character Animation" },
    { id: 5, src: "/art/art-pg01.jpg", cap: "Process page — sketch → finish", stage: "Concept Art", badge: "Concept Art", module: "Module 1: Character Design Fundamentals" },
    { id: 6, src: "/art/3d-showcase-csda-jpg.webp", cap: "3D Showcase — rigged character turntable", stage: "3D Builds", badge: "3D Build", module: "Module 4: 3D Character Build & Rig" },
    { id: 7, src: "/art/axetransparent-3d-asset-csda-png.webp", cap: "Axe — 3D asset study", stage: "3D Builds", badge: "3D Build", module: "Module 4: 3D Character Build & Rig" },
    { id: 8, src: "/art/ibaga-character-sheet-2-csda-png.webp", cap: "Ibaga — character sheet 2", stage: "Concept Art", badge: "Concept Art", module: "Module 2: Concept Art for Character Design" },
    { id: 9, src: "/art/ibaga-character-sheet-csda-png.webp", cap: "Ibaga — character sheet", stage: "Concept Art", badge: "Concept Art", module: "Module 2: Concept Art for Character Design" },
    { id: 10, src: "/art/pinnading-character-process-csda-png.webp", cap: "Pinading — character process", stage: "Concept Art", badge: "Concept Art", module: "Module 1: Character Design Fundamentals" },
    { id: 11, src: "/art/sea-slugs-character-sheet-csda-png.webp", cap: "Sea Slugs — character sheet", stage: "2D Animation", badge: "2D Animation", module: "Module 3: 2D Character Animation" },
  ] as const;

  const FILTERS = ["All", "Concept Art", "2D Animation", "3D Builds"] as const;

  // Shuffle for random order — every artwork gets presented.
  // Done in useEffect so Math.random() is not evaluated during prerender.
  useEffect(() => {
    const result = [...GALLERY_ITEMS];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    setShuffled(result);
  }, []);

  const displayedItems =
    activeFilter === "All"
      ? shuffled.slice(0, 9)
      : shuffled.filter((item) => item.stage === activeFilter);

  return (
    <section className="mt-10">
      <div className="mb-6">
        <p className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#7A7267]">
          Gallery
        </p>
        <h3 className="text-sm font-semibold tracking-wide uppercase text-[#2C2824] mt-0.5 mb-4">
          Student Works &amp; Term Progression
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((filter) => {
            const isActive = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "bg-[#2C2824] text-[#FAF7F2] shadow-xs"
                    : "bg-[#EFECE6] text-[#5C554C] hover:bg-[#E4DFD5] border border-[#E2DDD3]"
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column Uncropped Masonry Grid */}
      <div className="columns-1 sm:columns-2 md:columns-3 gap-4 space-y-4">
        {displayedItems.map((item) => (
          <div
            key={item.src}
            onClick={() => setSelectedArtwork(item)}
            className="break-inside-avoid group relative overflow-hidden rounded-2xl bg-[#EFECE6] border border-[#E2DDD3] cursor-pointer shadow-xs hover:shadow-md transition-all duration-300"
          >
            <img
              src={item.src}
              alt={item.cap}
              loading="lazy"
              className="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.03] animate-drift"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-md text-[10px] font-semibold tracking-wider uppercase bg-[#1E1C1A]/90 text-[#FAF7F2] backdrop-blur-xs border border-white/10">
                {item.badge}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox Modal for Full-Resolution Inspection */}
      {selectedArtwork && (
        <div
          onClick={() => setSelectedArtwork(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full overflow-hidden rounded-2xl bg-[#FAF7F2] border border-[#E2DDD3] shadow-2xl"
          >
            <div className="bg-[#181614] flex items-center justify-center">
              <img
                src={selectedArtwork.src}
                alt={selectedArtwork.cap}
                className="w-full max-h-[75vh] object-contain"
              />
            </div>

            <div className="flex items-center justify-between gap-4 px-5 py-4 bg-[#FAF7F2]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D97706]">
                  {selectedArtwork.module}
                </span>
                <h4 className="text-sm font-semibold text-[#2C2824] mt-0.5">
                  {selectedArtwork.cap}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArtwork(null)}
                className="px-4 py-1.5 rounded-full text-xs font-medium bg-[#EFECE6] text-[#2C2824] hover:bg-[#E2DDD3] transition-colors cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

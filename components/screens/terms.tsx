"use client";

import { useEffect, useMemo, useState } from "react";
import { terms, schedule, campaignAnchors } from "@/data/program";
import { useNow } from "@/components/use-now";
import { phaseForTerm, phaseSummary, countdownParts, weekStartDate, formatDateLong } from "@/lib/phase";

/**
 * Terms — the three terms in poster order, each its own colour. Tapping a
 * poster pushes a term screen with the topic breakdown and campaign anchors.
 */
export function TermsScreen() {
  const [openTermId, setOpenTermId] = useState<string | null>(null);
  const openTerm = terms.find((t) => t.id === openTermId) ?? null;

  if (openTerm) {
    return <TermDetail term={openTerm} onBack={() => setOpenTermId(null)} />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 lg:max-w-5xl lg:px-8 lg:pt-10">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900 md:text-2xl">
        The 2027 terms
      </h1>
      <p className="mt-1 text-sm text-zinc-600">
        Three 14-week terms · 42 sessions each ·{" "}
        {schedule.days.join(", ")} · {schedule.format.toLowerCase()}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {terms.map((term) => (
          <TermPoster
            key={term.id}
            term={term}
            onOpen={() => setOpenTermId(term.id)}
          />
        ))}
      </div>

      {/* Something to look forward to */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-zinc-900">Something to look forward to</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Each term builds toward these repeating milestones.
        </p>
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

function TermPoster({
  term,
  onOpen,
}: {
  term: (typeof terms)[number];
  onOpen: () => void;
}) {
  const now = useNow(60_000);
  const { label } = useMemo(
    () => phaseSummary(term, now ?? new Date(0)),
    [term, now],
  );

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md active:scale-[0.99]"
    >
      <span
        className="absolute inset-x-0 top-0 h-1.5"
        style={{ backgroundColor: term.color }}
        aria-hidden
      />
      <div className="mt-2 flex items-start justify-between gap-2">
        <span className="font-mono text-xs text-zinc-400">TERM {term.index}</span>
        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
          {label}
        </span>
      </div>
      <h2 className="mt-2 text-lg font-bold text-zinc-900">{term.name}</h2>
      <p className="mt-1 text-sm text-zinc-500">
        {formatDateLong(term.startDate)} – {formatDateLong(term.endDate)}
      </p>
      <p className="mt-3 text-xs text-zinc-500">
        {term.weeks} weeks · {term.sessions} sessions
      </p>
    </button>
  );
}

function TermDetail({
  term,
  onBack,
}: {
  term: (typeof terms)[number];
  onBack: () => void;
}) {
  const now = useNow(60_000);
  const { phase, poolOpen } = useMemo(
    () => phaseForTerm(term, now ?? new Date(0)),
    [term, now],
  );
  const summary = useMemo(
    () => phaseSummary(term, now ?? new Date(0)),
    [term, now],
  );
  const countdown = useMemo(
    () => countdownParts(term.startDate, now ?? new Date(0)),
    [term, now],
  );
  const week7 = weekStartDate(term, 7);
  const week12 = weekStartDate(term, 12);

  // Match the gallery column's height to the content column so its bottom edge
  // lines up with the CTA button (the last element of the content column).
  useEffect(() => {
    const sync = () => {
      const main = document.querySelector(
        ".term-grid .term-main",
      ) as HTMLElement | null;
      const gallery = document.querySelector(
        ".term-gallery",
      ) as HTMLElement | null;
      if (main && gallery && main.offsetHeight > 0) {
        gallery.style.height = `${main.offsetHeight}px`;
      }
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 lg:max-w-5xl lg:px-8 lg:pt-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 text-sm font-medium text-zinc-600 hover:text-zinc-900"
      >
        ← All terms
      </button>

      <div
        className="rounded-3xl p-6 text-white shadow-lg md:p-8"
        style={{ backgroundColor: term.color }}
      >
        <p className="font-mono text-xs uppercase tracking-widest text-white/70">
          Term {term.index}
        </p>
        <h1 className="mt-1 text-2xl font-bold md:text-3xl">{term.name}</h1>
        <p className="mt-2 text-sm text-white/80">
          {formatDateLong(term.startDate)} – {formatDateLong(term.endDate)} · {term.weeks} weeks · {term.sessions} sessions
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white/20 px-3 py-1 font-medium">
            {summary.label}
          </span>
          {countdown.future && (
            <span className="rounded-full bg-white/20 px-3 py-1 font-medium tabular-nums">
              Starts in {countdown.days}d {countdown.hours}h
            </span>
          )}
        </div>
      </div>

      {/* Syllabus window: 2/3 curriculum + timeline content, 1/3 a
          clickable/draggable gallery of artworks and student works. */}
      <div className="term-grid mt-6">
        <div className="term-main">
      {/* Schedule */}
      <section className="mt-6">
        <h2 className="text-lg font-bold text-zinc-900">Class schedule</h2>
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

      {/* Culminating output (Term 3) */}
      {term.culminatingOutput && (
        <section className="mt-6">
          <h2 className="text-lg font-bold text-zinc-900">Culminating output</h2>
          <div className="mt-3 rounded-xl border border-purple-200 bg-purple-50 p-4">
            <p className="text-sm font-semibold text-purple-900">
              {term.culminatingOutput}
            </p>
            <p className="mt-1 text-xs text-purple-700">
              Term 3 students finish with a finished original animated short.
            </p>
          </div>
        </section>
      )}

      {/* Module breakdown */}
      <section className="mt-6">
        <h2 className="text-lg font-bold text-zinc-900">Modules</h2>
        <ul className="mt-3 space-y-2">
          {term.modules.map((module) => (
            <li
              key={module.name}
              className="rounded-xl border border-zinc-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-zinc-900">
                  {module.name}
                </span>
                <span className="shrink-0 text-xs font-semibold text-zinc-500">
                  {module.sessions} sessions
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    module.mode === "Online"
                      ? "bg-sky-100 text-sky-800"
                      : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  {module.mode === "Online" ? "Online" : "Face-to-Face"}
                </span>
                <span className="text-zinc-500">MWF {module.slot}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Milestones to look forward to */}
      <section className="mt-6">
        <h2 className="text-lg font-bold text-zinc-900">Term milestones</h2>
        <div className="mt-3 space-y-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-sm font-semibold text-zinc-900">Week 7 — Midterms</p>
            <p className="mt-1 text-xs text-zinc-600">
              Around {formatDateLong(week7)}. A checkpoint where students
              show their progress mid-term.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-sm font-semibold text-zinc-900">Week 12 — Final Projects</p>
            <p className="mt-1 text-xs text-zinc-600">
              Around {formatDateLong(week12)}. The culmination of the term — final
              projects and portfolio pieces are due.
            </p>
          </div>
        </div>
      </section>

      {poolOpen && (
        <p className="mt-6 text-sm text-zinc-600">
          Enrollment hasn&apos;t opened yet for this term — join the pool on the
          Enroll screen to be notified.
        </p>
      )}
        </div>
        <TermGallery termId={term.id} />
      </div>
    </div>
  );
}

// Existing artworks appear in every term's syllabus window. Uploaded
// artworks (the 6 WebP pieces added for this campaign) only appear in
// Term 1's syllabus window.
const TERM_GALLERY = [
  { src: "/art/art-cover.jpg", cap: "Studio showcase cover", kind: "Artwork", term: "all" },
  { src: "/art/art-splash.jpg", cap: "Splash study — colour & form", kind: "Student work", term: "all" },
  { src: "/art/art-23.jpg", cap: "Composition No. 23", kind: "Artwork", term: "all" },
  { src: "/art/art-25.jpg", cap: "Composition No. 25", kind: "Student work", term: "all" },
  { src: "/art/art-pg01.jpg", cap: "Process page — sketch → finish", kind: "Student work", term: "all" },
  { src: "/art/3d-showcase-csda-jpg.webp", cap: "3D Showcase — rigged character turntable", kind: "Artwork", term: "term-1" },
  { src: "/art/axetransparent-3d-asset-csda-png.webp", cap: "Axe — 3D asset study", kind: "Artwork", term: "term-1" },
  { src: "/art/ibaga-character-sheet-2-csda-png.webp", cap: "Ibaga — character sheet 2", kind: "Artwork", term: "term-1" },
  { src: "/art/ibaga-character-sheet-csda-png.webp", cap: "Ibaga — character sheet", kind: "Artwork", term: "term-1" },
  { src: "/art/pinnading-character-process-csda-png.webp", cap: "Pinading — character process", kind: "Artwork", term: "term-1" },
  { src: "/art/sea-slugs-character-sheet-csda-png.webp", cap: "Sea Slugs — character sheet", kind: "Artwork", term: "term-1" },
] as const;

/**
 * TermGallery — the right 1/3 column of the syllabus window. A
 * clickable + draggable gallery of artworks and student works: click a piece
 * to open it full-size in a lightbox, drag a piece onto another to reorder
 * the wall.
 */
function TermGallery({ termId }: { termId: string }) {
  const [order, setOrder] = useState<number[]>([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);

  // Uploaded artworks (term: "term-1") only appear in Term 1's syllabus window.
  const visibleOrder = order.filter((idx) => {
    const item = TERM_GALLERY[idx];
    return item.term === "all" || item.term === termId;
  });

  function reorder(toIdx: number) {
    if (dragFrom === null || dragFrom === toIdx) return;
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(next.indexOf(dragFrom), 1);
      next.splice(next.indexOf(toIdx), 0, moved);
      return next;
    });
    setDragFrom(null);
    setOver(null);
  }

  return (
    <aside className="term-gallery">
      <div className="tg-head">
        <h2 className="tld-h2">Gallery</h2>
        <p className="xtiny muted" style={{ margin: "4px 0 0" }}>
          Artworks & student works — click to view, drag to reorder.
        </p>
      </div>
      <div className="tg-list">
        {visibleOrder.map((idx) => {
          const item = TERM_GALLERY[idx];
          return (
            <div
              key={idx}
              className={`tg-item${dragFrom === idx ? " dragging" : ""}${
                over === idx ? " drag-over" : ""
              }`}
              draggable
              onDragStart={() => setDragFrom(idx)}
              onDragEnd={() => {
                setDragFrom(null);
                setOver(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(idx);
              }}
              onDrop={(e) => {
                e.preventDefault();
                reorder(idx);
              }}
              onClick={() => setActive(idx)}
            >
              <div className="tg-thumb">
                <img src={item.src} alt={item.cap} loading="lazy" />
              </div>
              <span className="tg-grip" aria-hidden>
                ⠿
              </span>
            </div>
          );
        })}
      </div>
      <p className="tg-note">
        Drag any piece to reorder the wall. Tap a piece to open it full-size.
      </p>
      {active !== null && (
        <div className="gallery-lb" onClick={() => setActive(null)}>
          <div className="gallery-lb-card" onClick={(e) => e.stopPropagation()}>
            <img src={TERM_GALLERY[active].src} alt={TERM_GALLERY[active].cap} />
            <div className="gallery-lb-cap">
              <span className="tg-kind">{TERM_GALLERY[active].kind}</span>
            </div>
            <button
              type="button"
              className="pop-x"
              aria-label="Close"
              onClick={() => setActive(null)}
            >
              ×
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

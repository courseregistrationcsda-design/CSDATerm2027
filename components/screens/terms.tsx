"use client";

import { useMemo, useState } from "react";
import { terms, sessionTime } from "@/data/program";
import { useNow } from "@/components/use-now";
import { phaseForTerm, phaseSummary, countdownParts } from "@/lib/phase";

/**
 * Terms — the four terms in poster order, each its own colour. Tapping a
 * poster pushes a term screen with all eight sessions.
 */
export function TermsScreen() {
  const [openTermId, setOpenTermId] = useState<string | null>(null);
  const openTerm = terms.find((t) => t.id === openTermId) ?? null;

  if (openTerm) {
    return <TermDetail term={openTerm} onBack={() => setOpenTermId(null)} />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 md:pt-10">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900 md:text-2xl">
        The 2027 terms
      </h1>
      <p className="mt-1 text-sm text-zinc-600">
        Four terms · eight Saturdays each · {sessionTime}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {terms.map((term) => (
          <TermPoster
            key={term.id}
            term={term}
            onOpen={() => setOpenTermId(term.id)}
          />
        ))}
      </div>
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
        {term.startDate} – {term.endDate}
      </p>
      <p className="mt-3 text-xs text-zinc-500">
        {term.sessions.length > 0
          ? `${term.sessions.length} Saturdays · ${sessionTime}`
          : "8 Saturdays · session dates TBC"}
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
  const hasSessions = term.sessions.length > 0;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 md:pt-10">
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
          {term.startDate} – {term.endDate} · {sessionTime}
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

      {term.note && (
        <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          {term.note}
        </p>
      )}

      <h2 className="mt-6 text-lg font-bold text-zinc-900">Sessions</h2>
      <div className="mt-3 space-y-2">
        {hasSessions ? (
          term.sessions.map((session, i) => (
            <div
              key={session.date}
              className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">{session.date}</p>
                  <p className="text-xs text-zinc-500">
                    {session.topic === "TBC" ? "Topic to be confirmed" : session.topic}
                  </p>
                </div>
              </div>
              <span className="text-xs text-zinc-500">{sessionTime.split(" – ")[0]}</span>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4 text-sm text-zinc-500">
            Eight Saturdays · {sessionTime}. Individual session dates are to be
            confirmed and will appear here once supplied.
          </div>
        )}
      </div>

      {poolOpen && (
        <p className="mt-6 text-sm text-zinc-600">
          Enrollment hasn&apos;t opened yet for this term — join the pool on the
          Enroll screen to be notified.
        </p>
      )}
    </div>
  );
}

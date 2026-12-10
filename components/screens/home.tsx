"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { schedule } from "@/data/program";
import { landingArtworkSlides } from "@/data/artwork";
import {
  activeEarlyBirdTerm,
  countdownParts,
  earlyBirdUntilOf,
  formatDateLong,
  nextEarlyBirdWindow,
  nextTermStart,
} from "@/lib/phase";
import type { Screen } from "@/components/app-shell";
import { useNow } from "@/components/use-now";

export function HomeScreen({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [heroSlide, setHeroSlide] = useState(landingArtworkSlides[0]);
  const now = useNow(1000);
  useEffect(() => {
    const slides = [...landingArtworkSlides];
    for (let i = slides.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slides[i], slides[j]] = [slides[j], slides[i]];
    }

    let index = 0;
    setHeroSlide(slides[index]);
    const intervalId = window.setInterval(() => {
      index = (index + 1) % slides.length;
      setHeroSlide(slides[index]);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, []);

  const nextStart = useMemo(() => (now ? nextTermStart(now) : null), [now]);
  const earlyBird = useMemo(() => (now ? activeEarlyBirdTerm(now) : null), [now]);
  const nextWindow = useMemo(() => (now ? nextEarlyBirdWindow(now) : null), [now]);
  const countdown =
    now && nextStart ? countdownParts(nextStart.startDate, now) : null;
  const promoMessage = earlyBird
    ? `Early Bird 15% OFF · Ends ${formatDateLong(earlyBirdUntilOf(earlyBird))}`
    : nextWindow
      ? `Next Early Bird 15% OFF · Opens ${formatDateLong(nextWindow.opensOn)} · Ends ${formatDateLong(nextWindow.closesOn)}`
      : null;
  const countdownUnits = countdown
    ? [
        { label: "Days", value: countdown.days },
        { label: "Hours", value: countdown.hours },
        { label: "Minutes", value: countdown.minutes },
        { label: "Seconds", value: countdown.seconds },
      ]
    : [
        { label: "Days", value: "--" },
        { label: "Hours", value: "--" },
        { label: "Minutes", value: "--" },
        { label: "Seconds", value: "--" },
      ];

  return (
    <section className="relative flex h-[100dvh] w-full overflow-hidden bg-[#12100E] text-white">
      <Image
        key={heroSlide.src.src}
        src={heroSlide.src}
        alt={heroSlide.alt}
        aria-hidden="true"
        fill
        preload
        sizes="100vw"
        className="animate-hero-fade object-cover object-[72%_center] md:object-[78%_center] lg:object-[72%_center]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/95 via-[#12100E]/65 to-[#12100E]/25 md:bg-gradient-to-r md:from-[#12100E]/92 md:via-[#12100E]/68 md:to-transparent"
      />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-[1440px] items-end justify-center px-5 pb-14 md:items-center md:justify-start md:px-8 md:pb-0 lg:px-14">
        <div className="flex w-full max-w-[520px] flex-col items-center gap-y-2.5 text-center md:max-w-[480px] md:items-start md:px-8 md:text-left lg:max-w-[520px] lg:px-0">
          {logoLoadFailed ? (
            <div
              role="img"
              aria-label="CSDA 2027 Term Classes"
              className="flex aspect-[1471/459] w-full items-center justify-center bg-transparent text-center text-3xl font-black leading-tight tracking-wide text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)] sm:text-4xl"
            >
              CSDA 2027 TERM CLASSES
            </div>
          ) : (
            <Image
              src="/art/termlogo2027.png"
              alt="Cordillera School of Digital Arts 2027 Term Classes"
              width={1471}
              height={459}
              decoding="async"
              fetchPriority="high"
              loading="eager"
              unoptimized
              onError={() => setLogoLoadFailed(true)}
              className="block h-auto w-full bg-transparent drop-shadow-[0_1px_10px_rgba(255,255,255,0.28)] drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)]"
            />
          )}

          <p className="w-full text-sm leading-relaxed text-white/90">
            Three 14-week terms of creative digital arts. Classes run{" "}
            {schedule.days.join(", ")} at{" "}
            {schedule.timeSlots.map((slot) => slot.label).join(" / ")},{" "}
            {schedule.format.toLowerCase()} in Baguio.
          </p>

          {promoMessage ? (
            <p className="w-full text-xs font-bold uppercase tracking-wide text-amber-100">
              {promoMessage}
            </p>
          ) : null}

          <div className="grid w-full grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate("enroll")}
              className="rounded-full bg-white px-4 py-3 text-sm font-bold text-[#211A15] shadow-lg transition hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Enroll now
            </button>
            <button
              type="button"
              onClick={() => onNavigate("terms")}
              className="rounded-full border border-white/60 bg-white/10 px-4 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Explore terms
            </button>
          </div>

          <div className="w-full">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-white/85">
              {nextStart ? `Term ${nextStart.index} starts in` : "Next term starts in"}
            </p>
            {now && (!nextStart || !countdown?.future) ? (
              <p className="rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-sm text-white/90">
                No upcoming term dates. Explore the term schedule for details.
              </p>
            ) : (
              <div
                role="timer"
                aria-label={`Countdown to ${nextStart?.startDate ?? "the next term"}`}
                className="grid w-full grid-cols-4 gap-2"
              >
                {countdownUnits.map(({ label, value }) => (
                  <div
                    key={label}
                    className="min-w-0 rounded-xl border border-white/20 bg-white/10 px-1.5 py-2 text-center backdrop-blur-sm"
                  >
                    <span className="block text-lg font-bold tabular-nums text-white sm:text-xl">
                      {String(value).padStart(2, "0")}
                    </span>
                    <span className="block truncate text-[0.55rem] font-semibold uppercase tracking-wide text-white/75 sm:text-[0.6rem]">
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

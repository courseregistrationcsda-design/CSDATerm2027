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
    <section className="relative flex h-[100dvh] w-full overflow-hidden bg-white text-[#1E1C1A]">
      <Image
        key={heroSlide.src.src}
        src={heroSlide.src}
        alt={heroSlide.alt}
        aria-hidden="true"
        fill
        preload
        sizes="100vw"
        className="z-0 animate-hero-fade object-cover object-[72%_center] md:object-[78%_center] lg:object-[72%_center]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.25) 18%, rgba(255,255,255,0.92) 35%, #FFFFFF 45%, #FFFFFF 100%)",
        }}
      />

      <div className="relative z-10 flex h-[100dvh] w-full flex-col items-center justify-end overflow-hidden px-5 pb-4 sm:pb-6">
        <div className="mx-auto flex w-full max-w-[460px] flex-col items-center text-center">
          {logoLoadFailed ? (
            <div
              role="img"
              aria-label="CSDA 2027 Term Classes"
              className="mb-3 flex aspect-[1471/459] w-full items-center justify-center bg-transparent text-center text-3xl font-black leading-tight tracking-wide text-[#1E1C1A] sm:text-4xl"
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
              className="mb-3 block h-auto w-full bg-transparent"
            />
          )}

          <p className="mb-4 w-full text-center text-xs font-medium text-[#2C2824] sm:text-sm">
            Three 14-week terms of creative digital arts. Classes run{" "}
            {schedule.days.join(", ")} at{" "}
            {schedule.timeSlots.map((slot) => slot.label).join(" / ")},{" "}
            {schedule.format.toLowerCase()} in Baguio.
          </p>

          <div className="mb-4 grid w-full grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate("enroll")}
              className="rounded-xl bg-[#DE7318] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#C9630E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9630E] sm:text-sm"
            >
              Enroll now
            </button>
            <button
              type="button"
              onClick={() => onNavigate("terms")}
              className="rounded-xl bg-[#DE7318] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#C9630E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9630E] sm:text-sm"
            >
              Explore terms
            </button>
          </div>

          <p className="mb-1.5 w-full text-xs font-bold text-[#2C2824] sm:text-sm">
            {nextStart ? `Term ${nextStart.index} starts in` : "Next term starts in"}
          </p>
          {now && (!nextStart || !countdown?.future) ? (
            <p className="mb-3 w-full rounded-xl border border-[#E2DDD3] bg-white px-3 py-3 text-sm text-[#2C2824] shadow-xs">
              No upcoming term dates. Explore the term schedule for details.
            </p>
          ) : (
            <div
              role="timer"
              aria-label={`Countdown to ${nextStart?.startDate ?? "the next term"}`}
              className="mb-3 grid w-full grid-cols-4 gap-3"
            >
              {countdownUnits.map(({ label, value }) => (
                <div
                  key={label}
                  className="min-w-0 rounded-xl border border-[#E2DDD3] bg-white px-1.5 py-2.5 text-center text-[#1E1C1A] shadow-xs"
                >
                  <span className="block text-lg font-bold tabular-nums sm:text-xl">
                    {String(value).padStart(2, "0")}
                  </span>
                  <span className="block truncate text-[0.55rem] font-semibold uppercase tracking-wide sm:text-[0.6rem]">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {promoMessage ? (
            <p className="mb-3 w-full text-xs font-extrabold uppercase tracking-wide text-[#1E1C1A] sm:text-sm">
              {promoMessage}
            </p>
          ) : null}

          <footer className="w-full text-[0.65rem] font-medium text-[#6E665C]">
            Cordillera School of Digital Arts, Inc. 2027 All Rights Reserved
          </footer>
        </div>
      </div>
    </section>
  );
}

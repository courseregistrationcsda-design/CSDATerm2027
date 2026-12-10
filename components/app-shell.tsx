"use client";

import { useState } from "react";
import { TabBar } from "@/components/tab-bar";
import { HomeScreen } from "@/components/screens/home";
import { TermsScreen } from "@/components/screens/terms";
import { FeesScreen } from "@/components/screens/fees";
import { EnrollScreen } from "@/components/screens/enroll";
import { QuestionsScreen } from "@/components/screens/questions";
import { SeatReservedScreen } from "@/components/screens/seat-reserved";
import PwaInstall from "@/components/pwa-install";
import { setEnrolled } from "@/lib/enrolled";

export type Screen = "home" | "terms" | "fees" | "enroll" | "questions";

export default function AppShell() {
  const [screen, setScreen] = useState<Screen>("home");
  // Seat-reserved confirmation replaces the whole screen (not a tab).
  const [reservation, setReservation] = useState<{
    reference: string;
    mailSent: boolean;
    student: string;
  } | null>(null);

  function navigate(next: Screen) {
    setReservation(null);
    setScreen(next);
    // Move focus to the top of the page for screen readers and scroll position.
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleEnrolled({
    reference,
    mailSent,
    student,
  }: {
    reference: string;
    mailSent: boolean;
    student: string;
  }) {
    // Persist an enrolled-students marker so the absence slip (an
    // enrolled-only feature) can be gated without a backend.
    setEnrolled({
      student,
      reference,
      enrolledAt: new Date().toISOString(),
    });
    setReservation({ reference, mailSent, student });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (reservation) {
    return (
      <>
        <SeatReservedScreen reservation={reservation} onDone={() => navigate("home")} />
        <PwaInstall />
      </>
    );
  }

  const isHome = screen === "home";

  return (
    <div
      className={
        isHome
          ? "relative h-dvh overflow-hidden bg-[#12100E]"
          : "flex min-h-svh flex-col bg-[#f7f5f0]"
      }
    >
      <TabBar active={screen} onNavigate={navigate} overlay={isHome} />
      <main className={isHome ? "absolute inset-0" : "flex-1"}>
        {screen === "home" && <HomeScreen onNavigate={navigate} />}
        {screen === "terms" && <TermsScreen />}
        {screen === "fees" && <FeesScreen onNavigate={navigate} />}
        {screen === "enroll" && (
          <EnrollScreen onEnrolled={handleEnrolled} onNavigate={navigate} />
        )}
        {screen === "questions" && <QuestionsScreen onNavigate={navigate} />}
      </main>
      <AppFooter overlay={isHome} />
      <PwaInstall />
    </div>
  );
}

function AppFooter({ overlay = false }: { overlay?: boolean }) {
  if (overlay) {
    return (
      <footer className="pointer-events-none absolute inset-x-0 bottom-3 z-20 w-full px-5 text-center md:bottom-4 md:left-8 md:right-auto md:w-auto md:px-0 md:text-left lg:left-14">
        <p className="text-[0.65rem] font-medium text-white/75">
          Cordillera School of Digital Arts, Inc. 2027 All rights reserved.
        </p>
      </footer>
    );
  }

  return (
    <footer className="border-t border-zinc-200 bg-white/60">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 py-6 text-center text-xs text-zinc-500 lg:max-w-5xl lg:px-8">
        <p>
          Cordillera School of Digital Arts · CSDA 2027 Term Classes
        </p>
        <p className="flex items-center gap-3">
          <span>Baguio 2600</span>
          <span className="text-zinc-300">·</span>
          <span>Partners: DTI, SSF</span>
        </p>
      </div>
    </footer>
  );
}

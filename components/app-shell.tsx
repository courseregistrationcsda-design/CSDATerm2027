"use client";

import { useState } from "react";
import { TabBar } from "@/components/tab-bar";
import { HomeScreen } from "@/components/screens/home";
import { TermsScreen } from "@/components/screens/terms";
import { FeesScreen } from "@/components/screens/fees";
import { EnrollScreen } from "@/components/screens/enroll";
import { QuestionsScreen } from "@/components/screens/questions";
import { SeatReservedScreen } from "@/components/screens/seat-reserved";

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
    setReservation({ reference, mailSent, student });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (reservation) {
    return (
      <SeatReservedScreen reservation={reservation} onDone={() => navigate("home")} />
    );
  }

  return (
    <div className="flex min-h-svh flex-col bg-[#f7f5f0]">
      <TabBar active={screen} onNavigate={navigate} />
      <main className="flex-1">
        {screen === "home" && <HomeScreen onNavigate={navigate} />}
        {screen === "terms" && <TermsScreen />}
        {screen === "fees" && <FeesScreen />}
        {screen === "enroll" && (
          <EnrollScreen onEnrolled={handleEnrolled} onNavigate={navigate} />
        )}
        {screen === "questions" && <QuestionsScreen />}
      </main>
      <AppFooter />
    </div>
  );
}

function AppFooter() {
  return (
    <footer className="border-t border-zinc-200 bg-white/60">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 py-6 text-center text-xs text-zinc-500">
        <p>
          Cordillera School of Digital Arts · Creative Digital Arts Program ·
          Bookreative Edition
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

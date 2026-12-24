"use client";

import { useCallback, useEffect, useState } from "react";
import { TabBar } from "@/components/tab-bar";
import { HomeScreen } from "@/components/screens/home";
import { TermsScreen } from "@/components/screens/terms";
import { FeesScreen } from "@/components/screens/fees";
import { EnrollScreen } from "@/components/screens/enroll";
import { QuestionsScreen } from "@/components/screens/questions";
import { SeatReservedScreen } from "@/components/screens/seat-reserved";
import PwaInstall from "@/components/pwa-install";
import { setEnrolled } from "@/lib/enrolled";
import { captureSocialAttribution } from "@/lib/attribution";
import { QuickInquiryButton, QuickInquiryModal } from "@/components/quick-inquiry";

export type Screen = "home" | "terms" | "fees" | "enroll" | "questions";

export default function AppShell() {
  const [screen, setScreen] = useState<Screen>("home");
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const openInquiry = useCallback(() => setInquiryOpen(true), []);
  const closeInquiry = useCallback(() => setInquiryOpen(false), []);
  // Seat-reserved confirmation replaces the whole screen (not a tab).
  const [reservation, setReservation] = useState<{
    reference: string;
    mailSent: boolean;
    student: string;
  } | null>(null);

  useEffect(() => {
    try {
      captureSocialAttribution(window.sessionStorage, {
        search: window.location.search,
        referrer: document.referrer,
      });
    } catch {
      // Storage can be unavailable; attribution then defaults to App Visitor.
    }
  }, []);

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
      <TabBar
        active={screen}
        onNavigate={navigate}
        onQuickInquiry={openInquiry}
        overlay={isHome}
      />
      <main className={isHome ? "absolute inset-0" : "flex-1"}>
        {screen === "home" && <HomeScreen onNavigate={navigate} />}
        {screen === "terms" && <TermsScreen />}
        {screen === "fees" && <FeesScreen onNavigate={navigate} />}
        {screen === "enroll" && (
          <EnrollScreen onEnrolled={handleEnrolled} onNavigate={navigate} />
        )}
        {screen === "questions" && (
          <QuestionsScreen onNavigate={navigate} onQuickInquiry={openInquiry} />
        )}
      </main>
      {!isHome && <AppFooter />}
      <div
        className="fixed right-4 z-40 md:hidden"
        style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom))" }}
      >
        <QuickInquiryButton variant="floating" onClick={openInquiry} />
      </div>
      <QuickInquiryModal open={inquiryOpen} onClose={closeInquiry} />
      <PwaInstall />
    </div>
  );
}

function AppFooter() {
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

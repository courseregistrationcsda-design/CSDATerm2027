"use client";

import type { Screen } from "@/components/app-shell";
import { QuickInquiryButton } from "@/components/quick-inquiry";

const TABS: { id: Screen; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "terms", label: "Terms" },
  { id: "fees", label: "Fees" },
  { id: "enroll", label: "Enroll" },
  { id: "questions", label: "Questions" },
];

/**
 * Tab bar — docked to the bottom on phones, up top on tablets and larger
 * screens, so the app adapts to size and orientation.
 */
export function TabBar({
  active,
  onNavigate,
  onQuickInquiry,
  overlay = false,
}: {
  active: Screen;
  onNavigate: (screen: Screen) => void;
  onQuickInquiry: () => void;
  overlay?: boolean;
}) {
  return (
    <>
      {/* Top bar: tablet and up */}
      <nav
        aria-label="Main"
        className={
          overlay
            ? "absolute inset-x-0 top-3 z-30 hidden bg-transparent md:block"
            : "sticky top-0 z-30 hidden border-b border-zinc-200 bg-white/90 backdrop-blur md:block"
        }
      >
        <div
          className={
            overlay
              ? "mx-auto flex max-w-[1440px] items-center justify-end gap-1 px-5 py-2 md:px-8 lg:px-14 lg:py-3"
              : "mx-auto flex max-w-3xl items-center justify-center gap-1 px-4 py-2 lg:max-w-5xl lg:justify-between lg:px-8 lg:py-3"
          }
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors lg:px-6 ${
                active === tab.id
                  ? overlay
                    ? "bg-white/20 text-white"
                    : "bg-zinc-900 text-white"
                  : overlay
                    ? "text-white/85 hover:bg-white/10 hover:text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <QuickInquiryButton
            variant="header"
            onClick={onQuickInquiry}
            className="ml-2"
          />
        </div>
      </nav>

      {/* Bottom dock: phones (and tablets in portrait/compact layouts) */}
      <nav
        aria-label="Main"
        className={
          overlay
            ? "absolute inset-x-0 top-3 z-30 border-0 bg-transparent md:hidden"
            : "fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur md:hidden"
        }
        style={
          overlay
            ? { top: "max(0.75rem, env(safe-area-inset-top))" }
            : { paddingBottom: "env(safe-area-inset-bottom)" }
        }
      >
        <div
          className={
            overlay
              ? "mx-auto flex max-w-[1440px] items-stretch justify-around px-3 md:px-8 lg:px-14"
              : "mx-auto flex max-w-md items-stretch justify-around"
          }
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
                active === tab.id
                  ? overlay
                    ? "text-white"
                    : "text-zinc-900"
                  : overlay
                    ? "text-white/85"
                    : "text-zinc-500"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}

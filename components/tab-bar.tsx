"use client";

import type { Screen } from "@/components/app-shell";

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
}: {
  active: Screen;
  onNavigate: (screen: Screen) => void;
}) {
  return (
    <>
      {/* Top bar: tablet and up */}
      <nav
        aria-label="Main"
        className="sticky top-0 z-30 hidden border-b border-zinc-200 bg-white/90 backdrop-blur md:block"
      >
        <div className="mx-auto flex max-w-3xl items-center justify-center gap-1 px-4 py-2 lg:max-w-5xl lg:justify-between lg:px-8 lg:py-3">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors lg:px-6 ${
                active === tab.id
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Bottom dock: phones (and tablets in portrait/compact layouts) */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-md items-stretch justify-around">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
                active === tab.id ? "text-zinc-900" : "text-zinc-500"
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

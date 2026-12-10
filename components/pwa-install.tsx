"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * PWA install control for the Next.js app.
 *
 * - registers /sw.js (the same worker the static build serves), which
 *   makes the app installable and keeps the calendar available offline;
 * - captures the browser's one-shot `beforeinstallprompt` event and
 *   hands it to the Install button, so a click can call prompt()
 *   directly, inside the user gesture;
 * - falls back to a short, browser-specific "how to install" sheet for
 *   browsers that never fire the event (iOS Safari, for one).
 */

/** The browser's install prompt — a single-use event. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SW_URL = "/sw.js";
const INSTALL_NUDGE_INTERVAL = 3 * 60 * 1000;
const INSTALL_NUDGE_DURATION = 12 * 1000;

function InstallIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v11" />
      <path d="M8 11l4 4 4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

/** Running as an installed app (launched from the home screen)? */
function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia("(display-mode: standalone)").matches) return true;
    if (window.matchMedia("(display-mode: fullscreen)").matches) return true;
    return (
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
    );
  } catch {
    return false;
  }
}

function userAgent(): string {
  if (typeof navigator === "undefined") return "";
  return navigator.userAgent || "";
}

function isIOSDevice(): boolean {
  const ua = userAgent();
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  /* iPadOS 13+ reports itself as a Mac — the touch points give it away. */
  return (
    typeof navigator !== "undefined" &&
    navigator.platform === "MacIntel" &&
    (navigator.maxTouchPoints || 0) > 1
  );
}

function isAndroidDevice(): boolean {
  return /Android/i.test(userAgent());
}

function isMacSafari(): boolean {
  const ua = userAgent();
  return (
    /Macintosh|Mac OS X/i.test(ua) &&
    /Safari/i.test(ua) &&
    !/Chrome|Chromium/i.test(ua)
  );
}

/** Can this browser install a web app at all? */
function browserSupportsInstall(): boolean {
  const ua = userAgent();
  if (isIOSDevice() || isAndroidDevice()) return true;
  if (/Firefox/i.test(ua)) return false; // desktop Firefox: no web-app install
  if (
    /Chrome|Chromium|Edg\/|OPR\/|SamsungBrowser|Brave|Vivaldi/i.test(ua)
  ) {
    return true;
  }
  if (/Safari/i.test(ua)) return true; // macOS Safari → Add to Dock
  return false;
}

interface Guide {
  title: string;
  steps: string[];
  note: string;
}

/** Browser-specific install guidance. */
function installGuide(): Guide {
  if (isIOSDevice()) {
    return {
      title: "Add CSDA 2027 to your Home Screen",
      steps: [
        "In Safari, tap the Share button — the square with an arrow pointing up.",
        "Scroll down the list and tap “Add to Home Screen”.",
        "Tap “Add” in the top-right corner.",
      ],
      note: "On iPhone and iPad, CSDA 2027 then opens from your Home Screen like any other app: full screen, with its own icon.",
    };
  }
  if (isAndroidDevice()) {
    return {
      title: "Install CSDA 2027 on this device",
      steps: [
        "Open the browser’s ⋮ menu in the top-right corner.",
        "Tap “Install app” (on older versions: “Add to Home screen”).",
        "Tap “Install” — the app appears in your app drawer and on your home screen.",
      ],
      note: "Installed on Android, CSDA 2027 opens full screen with its own icon and keeps the calendar available offline.",
    };
  }
  if (isMacSafari()) {
    return {
      title: "Add CSDA 2027 to your Dock",
      steps: [
        "Open Safari on this Mac and keep this page open.",
        "In the menu bar, choose File → Add to Dock….",
        "Name it “CSDA 2027” and click Add.",
      ],
      note: "CSDA 2027 then launches from your Dock in its own window, with its own icon.",
    };
  }
  if (/Edg\//.test(userAgent())) {
    return {
      title: "Install CSDA 2027 in Microsoft Edge",
      steps: [
        "Open the … menu in the top-right of the browser window.",
        "Go to Apps → Install this site as an app.",
        "Confirm the name “CSDA 2027” and click Install.",
      ],
      note: "Edge adds CSDA 2027 to your Start menu and taskbar, and opens it in its own window.",
    };
  }
  return {
    title: "Install CSDA 2027",
    steps: [
      "Open the browser’s ⋮ menu — the three dots beside the address bar.",
      "Choose “Cast, save, and share” → “Install page as app…”.",
      "Confirm the name “CSDA 2027” and click Install.",
    ],
    note: "Installed, CSDA 2027 opens in its own window with the CSDA 2027 icon, and the calendar keeps working offline.",
  };
}

export default function PwaInstall() {
  const promptRef = useRef<InstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [nudgeVisible, setNudgeVisible] = useState(false);

  /* Service worker + the one-shot install prompt.
     The listener is attached BEFORE the worker is registered, so the
     event can never be missed. */
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault(); // suppress the browser's mini-infobar
      promptRef.current = event as InstallPromptEvent;
      setCanInstall(true);
    };
    const onAppInstalled = () => {
      promptRef.current = null;
      setInstalled(true);
      setCanInstall(false);
      setGuideOpen(false);
      setNudgeVisible(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(SW_URL).catch(() => {});
    }

    if (!isStandalone() && browserSupportsInstall()) setCanInstall(true);

    let standaloneQuery: MediaQueryList | null = null;
    try {
      standaloneQuery = window.matchMedia("(display-mode: standalone)");
      const onModeChange = (e: MediaQueryListEvent) => {
        if (e.matches) onAppInstalled();
      };
      standaloneQuery.addEventListener?.("change", onModeChange);
    } catch {
      standaloneQuery = null;
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!canInstall || installed) {
      setNudgeVisible(false);
      return;
    }

    let showTimer: ReturnType<typeof setTimeout>;
    let hideTimer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      showTimer = setTimeout(() => {
        if (document.visibilityState === "visible") {
          setNudgeVisible(true);
          hideTimer = setTimeout(
            () => setNudgeVisible(false),
            INSTALL_NUDGE_DURATION,
          );
        }
        schedule();
      }, INSTALL_NUDGE_INTERVAL);
    };

    schedule();
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [canInstall, installed]);

  const handleInstall = useCallback(() => {
    setNudgeVisible(false);
    const event = promptRef.current;
    if (!event) {
      // No prompt available — show the manual route for this browser.
      setGuideOpen(true);
      return;
    }
    /* The event is good for exactly one prompt: consume it now and
       call prompt() synchronously, inside the click, so the browser
       still treats this as a user gesture. */
    promptRef.current = null;
    try {
      event.prompt();
    } catch {
      setGuideOpen(true);
      return;
    }
    event.userChoice
      .then((choice) => {
        if (choice?.outcome === "accepted") setInstalled(true);
        else setGuideOpen(true); // dismissed → show the manual route
        setCanInstall(false);
      })
      .catch(() => setGuideOpen(true));
  }, []);

  if (installed) return null;

  return (
    <>
      {canInstall && (
        <>
          <button
            type="button"
            onClick={handleInstall}
            title="Install the CSDA 2027 app"
            aria-label="Install the CSDA 2027 app"
            className="fixed right-4 z-40 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d9ccb9] bg-white text-[#d97706] shadow-[0_4px_14px_rgba(35,31,32,0.12)] transition hover:-translate-y-0.5 hover:border-[#d97706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d97706] bottom-[calc(env(safe-area-inset-bottom)+124px)] md:bottom-20"
          >
            <InstallIcon />
          </button>
          {nudgeVisible && (
            <aside
              aria-label="Install the CSDA 2027 app"
              className="fixed bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] left-4 z-40 flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-2xl border border-[#d9ccb9] bg-white p-3 text-[#231F20] shadow-[0_12px_32px_rgba(35,31,32,0.18)]"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <strong className="text-sm font-extrabold">
                  Install the CSDA 2027 app
                </strong>
                <span className="text-xs text-[#736b62]">
                  Quick access from your home screen.
                </span>
              </div>
              <button
                type="button"
                onClick={handleInstall}
                className="shrink-0 rounded-lg bg-[#d97706] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#b45309] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d97706]"
              >
                Install app
              </button>
              <button
                type="button"
                onClick={() => setNudgeVisible(false)}
                aria-label="Dismiss install message"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-lg leading-none text-[#736b62] hover:bg-[#fbf1e2]"
              >
                ×
              </button>
            </aside>
          )}
        </>
      )}

      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={installGuide().title}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(15,12,30,0.55)] p-4 backdrop-blur-[2px] pt-14"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-[18px] border border-[#e7dcce] bg-[#fffdf9] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#231F20]">
                {installGuide().title}
              </h2>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#e7dcce] bg-white text-lg font-bold text-[#231F20] hover:bg-[#f5efe6]"
              >
                ×
              </button>
            </div>
            <p className="mt-1 text-xs text-[#736b62]">
              CSDA 2027 Term Class — installs like a normal app.
            </p>
            <div className="my-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#ead9b8] bg-[#fbf1e2] text-[#b45309]">
              <InstallIcon size={26} />
            </div>
            <ol className="flex flex-col gap-2.5">
              {installGuide().steps.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-[#231F20]"
                >
                  <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#d97706] text-[11px] font-extrabold text-white">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-relaxed text-[#736b62]">
              {installGuide().note}
            </p>
          </div>
        </div>
      )}
    </>
  );
}

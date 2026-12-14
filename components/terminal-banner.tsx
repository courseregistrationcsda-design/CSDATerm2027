"use client";

/**
 * TerminalBanner — slim, dismissible, expiring promo strip.
 *
 * Fetches active banners from Supabase `public.banners` where
 *   is_active = true, target_apps contains "csda-term2027", expires_at > now
 * and subscribes to Supabase Realtime on public.banners so newly created or
 * expired banners appear/disappear live without a reload.
 *
 * Renders NULL when no active banner matches (or it was dismissed on this
 * device), so the resting layout is unchanged. It sits in a normal-flow band
 * above the screen content, which pushes the window chrome down instead of
 * covering the top-right pills.
 *
 * NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are PUBLIC by
 * design (RLS protects public.banners). They are NOT the Terminal ingest
 * secret — TERMINAL_INGEST_KEY is server-only and never referenced here.
 */

import { useCallback, useEffect, useRef, useState } from "react";

const APP_ID = "csda-term2027";
const DISMISS_KEY = "csda.banner.dismissed.v1";
const HEARTBEAT_MS = 25000;
const REFRESH_MS = 60000;
const EXPIRY_CHECK_MS = 30000;

type BannerRow = {
  id?: string | number;
  slug?: string;
  title?: string;
  headline?: string;
  text?: string;
  message?: string;
  body?: string;
  target_apps?: string[] | string;
  expires_at?: string;
  is_active?: boolean;
  link_url?: string;
  cta_url?: string;
  url?: string;
  link?: string;
  cta_label?: string;
  cta_text?: string;
  link_label?: string;
};

function supabaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
}
function supabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
}
function configured(): boolean {
  return /^https?:\/\//i.test(supabaseUrl()) && supabaseAnonKey().length > 20;
}

function bannerId(b: BannerRow): string {
  const v = b.id != null ? b.id : b.slug || b.title || "";
  return String(v);
}
function targetsApp(b: BannerRow): boolean {
  const t = b.target_apps;
  if (t == null) return false;
  if (Array.isArray(t)) return t.map(String).includes(APP_ID);
  if (typeof t === "string") {
    const s = t.trim();
    if (s === APP_ID) return true;
    try {
      const j: unknown = JSON.parse(s);
      if (Array.isArray(j)) return j.map(String).includes(APP_ID);
    } catch {
      /* not JSON */
    }
    return s
      .split(",")
      .map((x) => x.trim())
      .includes(APP_ID);
  }
  return false;
}
function expiryMs(b: BannerRow): number {
  if (!b.expires_at) return NaN;
  return Date.parse(b.expires_at);
}
function isLive(b: BannerRow, nowMs: number): boolean {
  if (b.is_active === false) return false;
  if (!targetsApp(b)) return false;
  const exp = expiryMs(b);
  return Number.isFinite(exp) && exp > nowMs;
}
function pickBanner(rows: BannerRow[], nowMs: number): BannerRow | null {
  const live = rows.filter((r) => r && isLive(r, nowMs));
  if (!live.length) return null;
  live.sort((a, b) => {
    const ea = expiryMs(a);
    const eb = expiryMs(b);
    return (Number.isFinite(ea) ? ea : Infinity) - (Number.isFinite(eb) ? eb : Infinity);
  });
  return live[0];
}
function bannerText(b: BannerRow): string {
  return String(b.title || b.headline || b.text || b.message || b.body || "").trim();
}
function bannerLink(b: BannerRow): { href: string; label: string } | null {
  const href = String(b.link_url || b.cta_url || b.url || b.link || "").trim();
  if (!/^https?:\/\//i.test(href)) return null;
  const label = String(b.cta_label || b.cta_text || b.link_label || "").trim();
  return { href, label: label || "Learn more" };
}

function readDismissed(): string | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(DISMISS_KEY) || "null") as
      | { id?: string | number }
      | null;
    return v && v.id != null ? String(v.id) : null;
  } catch {
    return null;
  }
}
function writeDismissed(id: string) {
  try {
    window.localStorage.setItem(DISMISS_KEY, JSON.stringify({ id }));
  } catch {
    /* storage blocked */
  }
}

export default function TerminalBanner() {
  const [rows, setRows] = useState<BannerRow[] | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const barRef = useRef<HTMLDivElement | null>(null);

  const fetchBanners = useCallback(async () => {
    if (!configured()) return;
    try {
      const nowIso = new Date().toISOString();
      const url =
        `${supabaseUrl()}/rest/v1/banners?select=*&is_active=eq.true` +
        `&target_apps=cs.%7B${encodeURIComponent(APP_ID)}%7D` +
        `&expires_at=gt.${encodeURIComponent(nowIso)}` +
        `&order=expires_at.asc`;
      const res = await fetch(url, {
        cache: "no-store",
        headers: {
          apikey: supabaseAnonKey(),
          Authorization: `Bearer ${supabaseAnonKey()}`,
          Accept: "application/json",
        },
      });
      if (!res.ok) return;
      const json: unknown = await res.json();
      if (Array.isArray(json)) setRows(json as BannerRow[]);
    } catch {
      /* offline / blocked — keep what is on screen */
    }
  }, []);

  useEffect(() => {
    if (!configured()) return;
    setDismissed(readDismissed());
    void fetchBanners();

    // Realtime: subscribe to postgres_changes on public.banners.
    let ws: WebSocket | null = null;
    let heartbeat = 0;
    let reconnect = 0;
    let backoff = 3000;
    let stopped = false;
    let ref = 1;
    const timers: number[] = [];

    const send = (topic: string, event: string, payload: unknown) => {
      try {
        ws?.send(JSON.stringify({ topic, event, payload, ref: String(++ref) }));
      } catch {
        /* socket closing */
      }
    };
    const cleanup = () => {
      if (heartbeat) {
        window.clearInterval(heartbeat);
        heartbeat = 0;
      }
      ws = null;
    };
    const scheduleReconnect = () => {
      if (stopped || reconnect) return;
      const wait = backoff;
      backoff = Math.min(60000, backoff * 2);
      reconnect = window.setTimeout(() => {
        reconnect = 0;
        if (document.visibilityState !== "hidden") connect();
      }, wait);
    };
    const connect = () => {
      if (typeof WebSocket === "undefined") return;
      if (ws) {
        try {
          ws.onclose = null;
          ws.close();
        } catch {
          /* ignore */
        }
      }
      cleanup();
      try {
        const base = supabaseUrl().replace(/^http/i, "ws");
        const sock = new WebSocket(
          `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(supabaseAnonKey())}&vsn=1.0.0`,
        );
        ws = sock;
        sock.onopen = () => {
          backoff = 3000;
          send("realtime:public:banners", "phx_join", {
            config: {
              broadcast: { self: false },
              presence: { key: "" },
              postgres_changes: [{ event: "*", schema: "public", table: "banners" }],
            },
          });
          heartbeat = window.setInterval(() => send("phoenix", "heartbeat", {}), HEARTBEAT_MS);
        };
        sock.onmessage = (ev) => {
          try {
            const m = JSON.parse(ev.data as string) as { event?: string };
            const name = String(m.event || "");
            if (
              name === "postgres_changes" ||
              name === "INSERT" ||
              name === "UPDATE" ||
              name === "DELETE"
            ) {
              void fetchBanners();
            }
          } catch {
            /* ignore malformed frame */
          }
        };
        sock.onclose = () => {
          cleanup();
          scheduleReconnect();
        };
        sock.onerror = () => {
          try {
            sock.close();
          } catch {
            /* ignore */
          }
        };
      } catch {
        scheduleReconnect();
      }
    };

    connect();
    timers.push(window.setInterval(() => setNowMs(Date.now()), EXPIRY_CHECK_MS));
    timers.push(
      window.setInterval(() => {
        if (document.visibilityState !== "hidden") void fetchBanners();
      }, REFRESH_MS),
    );

    return () => {
      stopped = true;
      timers.forEach((t) => window.clearInterval(t));
      if (reconnect) window.clearTimeout(reconnect);
      if (ws) {
        try {
          ws.onclose = null;
          ws.close();
        } catch {
          /* ignore */
        }
      }
      cleanup();
    };
  }, [fetchBanners]);

  // A banner that expires while on screen disappears on the next tick.
  useEffect(() => {
    if (!rows) return;
    const id = window.setInterval(() => setNowMs(Date.now()), EXPIRY_CHECK_MS);
    return () => window.clearInterval(id);
  }, [rows]);

  const banner = rows ? pickBanner(rows, nowMs) : null;
  if (!banner) return null;
  const id = bannerId(banner);
  if (dismissed != null && dismissed === id) return null;

  const link = bannerLink(banner);
  return (
    <div
      ref={barRef}
      role="region"
      aria-label="Announcement"
      className="relative z-30 flex w-full items-center justify-center gap-2.5 bg-[#0F1C26] px-11 py-2 text-center text-xs font-semibold leading-snug text-[#DCE6EC] shadow-[0_2px_12px_rgba(15,28,38,0.18)]"
    >
      <div className="min-w-0 [overflow-wrap:anywhere]">
        {bannerText(banner)}
        {link ? (
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1.5 whitespace-nowrap font-bold text-[#5CE1E6] underline"
          >
            {link.label}
          </a>
        ) : null}
      </div>
      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => {
          writeDismissed(id);
          setDismissed(id);
        }}
        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#DCE6EC]/30 text-[15px] leading-none text-[#DCE6EC] hover:bg-[#DCE6EC]/10 hover:text-white"
      >
        ×
      </button>
    </div>
  );
}

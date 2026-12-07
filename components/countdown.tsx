"use client";

import { useNow } from "./use-now";
import { countdownParts } from "@/lib/phase";

interface CountdownParts {
  future: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

/**
 * Live countdown to a target ISO date. Re-renders every second via
 * useNow(1000). Renders nothing when the target has passed or the clock
 * has not mounted (SSR / first paint) so the page never flashes a
 * transient value.
 */
export default function Countdown({
  targetIso,
  label,
  compact = false,
}: {
  targetIso: string;
  label?: string;
  compact?: boolean;
}) {
  const now = useNow(1000);
  const parts: CountdownParts | null = now ? countdownParts(targetIso, now) : null;

  if (!parts || !parts.future) {
    return null;
  }

  return (
    <div className={compact ? "flex items-center gap-3" : "flex items-center gap-2"}>
      {label ? <span className="text-xs font-medium text-ink-600">{label}</span> : null}
      <div className="flex items-center gap-1.5">
        <CountdownUnit value={parts.days} label="d" big />
        <CountdownUnit value={parts.hours} label="h" />
        <CountdownUnit value={parts.minutes} label="m" />
        <CountdownUnit value={parts.seconds} label="s" />
      </div>
    </div>
  );
}

function CountdownUnit({
  value,
  label,
  big = false,
}: {
  value: number;
  label: string;
  big?: boolean;
}) {
  return (
    <div className="flex min-w-[2.6rem] flex-col items-center">
      <span
        className={
          "rounded-md bg-white/90 font-mono font-bold tabular-nums text-brand-900 shadow-sm " +
          (big ? "px-1.5 py-1 text-base" : "px-1.5 py-1 text-sm")
        }
      >
        {String(value).padStart(2, "0")}
      </span>
      <span className="text-[0.6rem] font-semibold uppercase tracking-wide text-ink-500">
        {label}
      </span>
    </div>
  );
}

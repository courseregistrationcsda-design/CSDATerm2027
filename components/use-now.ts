"use client";

import { useEffect, useState } from "react";

/**
 * Returns the current time, updated on an interval. Returns null during
 * prerender so no unstable `new Date()` is evaluated in a Client Component
 * render — the caller renders a fallback until the hook mounts.
 */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const id = setInterval(update, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}

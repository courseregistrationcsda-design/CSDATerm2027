/**
 * lib/terminal-client.ts — browser-side helper for /api/submit-to-terminal.
 *
 * The browser NEVER talks to The Terminal directly and never sees
 * TERMINAL_INGEST_KEY: it posts the structured form payload to this app's
 * own server proxy, which attaches the secret `x-terminal-key` header.
 */

export const TERMINAL_APP_SOURCE = "csda-term2027";

export type TerminalSubmissionType = "enrollment" | "inquiry";

export type TerminalEnvelope = {
  reference_id: string;
  app_source: typeof TERMINAL_APP_SOURCE;
  submission_type: TerminalSubmissionType;
  client_name: string;
  client_email: string;
  client_phone: string;
  raw_payload: Record<string, unknown>;
};

/** Human-readable CSDA-XXXXXX-XXX reference, same format as lib/reference.js. */
export function makeClientReference(): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `CSDA-2027-${ts}${rand}`;
}

/** POST an envelope to the server proxy. Returns { ok, error? }. Never throws. */
export async function submitToTerminal(
  payload: TerminalEnvelope,
): Promise<{ ok: boolean; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    try {
      controller.abort();
    } catch {
      /* ignore */
    }
  }, 15000);
  try {
    const res = await fetch("/api/submit-to-terminal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let data: { ok?: boolean; error?: string } | null = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (res.ok && data && data.ok !== false) return { ok: true };
    return {
      ok: false,
      error: (data && data.error) || "The Terminal did not accept this submission.",
    };
  } catch {
    return { ok: false, error: "Could not reach The Terminal." };
  } finally {
    clearTimeout(timer);
  }
}

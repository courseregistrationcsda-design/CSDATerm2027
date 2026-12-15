/**
 * POST /api/submit-to-terminal — Next.js App Router mirror.
 *
 * Same behaviour as api/submit-to-terminal.js: normalise the form payload
 * into the canonical Terminal envelope and forward it server-side with the
 * `x-terminal-key` header. TERMINAL_INGEST_KEY stays server-only.
 */

import { buildTerminalPayload, forwardToTerminal } from "@/lib/terminal.js";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = buildTerminalPayload(body as Record<string, unknown>);
  if (!payload) {
    return Response.json(
      { ok: false, error: 'Invalid submission_type. Use "enrollment" or "inquiry".' },
      { status: 400 },
    );
  }

  const { status, body: out } = await forwardToTerminal(payload);
  return Response.json(out, { status });
}

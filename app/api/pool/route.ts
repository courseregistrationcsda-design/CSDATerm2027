/**
 * POST /api/pool
 *
 * Join the pool for a term that has not opened yet. The registrar gets a
 * notification so they know interest exists before enrollment opens.
 */

import { sendMail, SCHOOL_EMAIL } from "@/lib/email";
import { phaseForTerm } from "@/lib/phase";
import { getTermById } from "@/data/program";


export async function POST(request: Request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const { termId, name, email, note } = body ?? {};
  if (!termId || !name || !email) {
    return Response.json({ ok: false, error: "Missing required fields" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: "Invalid email" }, { status: 400 });
  }

  const term = getTermById(termId);
  if (!term) {
    return Response.json({ ok: false, error: "Unknown term" }, { status: 400 });
  }
  const phase = phaseForTerm(term, new Date());
  if (!phase.poolOpen) {
    return Response.json(
      { ok: false, error: `Enrollment for ${term.name} is already open` },
      { status: 409 },
    );
  }

  const text =
    `[CSDA pool] New interest in ${term.name} (2027 term).\n` +
    `Name: ${name}\nEmail: ${email}\n` +
    `Note: ${note || "—"}\n` +
    `Enrollment opens: ${phase.publishedOn}`;

  try {
    await sendMail({
      to: SCHOOL_EMAIL,
      replyTo: email,
      subject: `[CSDA pool] ${name} — interest in ${term.name}`,
      text,
    });
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }

  return Response.json({ ok: true, term: term.name, message: "Added to the pool" });
}

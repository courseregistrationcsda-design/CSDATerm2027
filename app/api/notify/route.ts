/**
 * POST /api/notify
 *
 * Waitlist notification — a parent asks to be told when a term opens.
 */

import { sendMail, SCHOOL_EMAIL } from "@/lib/email";
import { getTermById } from "@/data/program";


export async function POST(request: Request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const { termId, name, email } = body ?? {};
  if (!name || !email) {
    return Response.json({ ok: false, error: "Missing required fields" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: "Invalid email" }, { status: 400 });
  }

  const term = termId ? getTermById(termId) : null;

  try {
    await sendMail({
      to: SCHOOL_EMAIL,
      replyTo: email,
      subject: `[CSDA waitlist] ${name}${term ? ` — ${term.name}` : ""}`,
      text:
        `[CSDA waitlist] ${name} (${email}) would like to be notified${
          term ? ` about ${term.name}` : " about the next available term"
        }.`,
    });
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }

  return Response.json({ ok: true, message: "You're on the waitlist" });
}

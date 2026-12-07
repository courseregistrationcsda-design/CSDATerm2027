/**
 * POST /api/absence
 *
 * Send an absence slip. Two copies go out at the same time:
 * one to the family, one to the school inbox.
 */

import { sendMail, SCHOOL_EMAIL } from "@/lib/email";
import { school } from "@/data/program";


export async function POST(request: Request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const { student, date, reason, email, name } = body ?? {};
  if (!student || !date || !reason || !email) {
    return Response.json({ ok: false, error: "Missing required fields" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: "Invalid email" }, { status: 400 });
  }

  const summary =
    `Absence slip\n` +
    `Student: ${student}\nDate: ${date}\nReason: ${reason}\n` +
    `Reported by: ${name || email}`;

  try {
    // Family copy (Reply-To school) + school copy (Reply-To family).
    await Promise.all([
      sendMail({
        to: email,
        replyTo: SCHOOL_EMAIL,
        subject: `[CSDA absence] ${student} — ${date}`,
        text: `${summary}\n\nThis copy has been sent to the school inbox.`,
      }),
      sendMail({
        to: SCHOOL_EMAIL,
        replyTo: email,
        subject: `[CSDA absence] ${student} — ${date}`,
        text: summary,
      }),
    ]);
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }

  return Response.json({ ok: true, message: "Absence slip sent" });
}

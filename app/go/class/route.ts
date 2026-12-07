/**
 * GET /go/class — 302 to the class link.
 *
 * Returns 404 until a class link exists. That is intentional, not a bug —
 * the link stays blank until someone supplies a real value.
 */


export async function GET() {
  const classUrl = process.env.CLASS_URL;
  if (!classUrl) {
    return Response.json({ ok: false, error: "Class link not available yet" }, { status: 404 });
  }
  return Response.redirect(classUrl, 302);
}

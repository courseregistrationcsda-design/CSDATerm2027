/**
 * GET /go/discord — 302 to the class Discord.
 */

import { discordUrl } from "@/data/program";


export async function GET() {
  return Response.redirect(discordUrl, 302);
}

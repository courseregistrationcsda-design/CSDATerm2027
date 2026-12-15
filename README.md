# CSDA 2027 Term — Creative Digital Arts Program (Bookreative Edition)

Client-facing one-page app for the Cordillera School of Digital Arts
(CSDA) 2027 Creative Digital Arts Program. Built with Next.js (App Router,
Cache Components), TypeScript, and Tailwind CSS — deployable to Vercel.

Five screens behind a tab bar, plus a closing seat-confirmation screen:
**Home · Terms · Fees · Enroll · Questions**. Bottom tab dock on phones,
top bar on tablets and up — adapts to size and orientation.

## Structure

```
app/
  page.tsx                 the app shell (one-page app)
  layout.tsx               root layout + metadata
  api/enroll/route.ts      POST — rebuild quote on server, two emails
  api/pool/route.ts        POST — join the pool for an unopened term
  api/absence/route.ts     POST — absence slip (family + school copies)
  api/notify/route.ts      POST — waitlist
  go/discord/route.ts      GET  — 302 to the class Discord
  go/class/route.ts        GET  — 302 (404 until a class link exists)
components/
  app-shell.tsx            tab state + screen routing
  tab-bar.tsx              responsive tab bar (bottom / top)
  use-now.ts               clock hook that is safe for prerender
  screens/                 home, terms, fees, enroll, questions, seat-reserved
data/
  program.js               ★ every price, date, session, paragraph — start here
lib/
  quote.js                 the fee engine (runs in browser AND server)
  phase.js                 the enrollment clock — open / late / closed, per term
  email.js                 mail plumbing (Gmail SMTP or Resend) — server-only
  templates.js             the two enrollment emails
scripts/
  check.js                 npm run check — the contract (15 sections)
  simulate.mjs             npm run simulate — drives the real enroll flow (24/24)
samples/
  build.js                 regenerates the email samples
  *.html                   rendered emails for review — never sent
```

## Commands

```bash
npm run dev        # development server
npm run build      # production build
npm run check      # verify the contract before shipping
npm run simulate   # drive the real enroll flow (dry-run emails)
npm run samples    # regenerate email samples
npm run optimize:term-logos # compress the transparent hero logo PNGs
```

## The single file that matters

**`data/program.js`** holds every price, date, session topic and paragraph.
The pages, the quote, the emails and the receipts all read from it. Change a
price, a date or a paragraph here and nowhere else, then run `npm run check`.

## Enrollment flow

1. Parent picks a plan, payment schedule, sibling count in the wizard.
2. A live quote pins to the foot — total, savings, when each payment falls.
   **No card details are ever collected. Nothing is charged.**
3. On submit, `POST /api/enroll` rebuilds the quote on the server from the
   submitted choices — the price in the email cannot be forged.
4. Two emails go out at the same time: registrar copy to the school inbox
   (cc admins, Reply-To parent) and family copy to the parent (Reply-To
   school). Neither sees the other's address.
5. A registrar calls to confirm the seat. The seat is not reserved until
   that call.

## Environment variables

Set in Vercel → Settings → Environment Variables (apply to new deploys).

| Name | Required | What it does |
|---|---|---|
| `SMTP_USER` | yes | The Gmail account that **sends** |
| `SMTP_PASS` | yes | The 16-character Google **app password** |
| `SCHOOL_EMAIL` | recommended | Where enrollment forms **arrive** |
| `ADMIN_EMAILS` | optional | Second watcher — registrar copy `cc`, comma-separated |
| `ALLOWED_ORIGIN` | optional | Restricts form posts to one origin |
| `EMAIL_PROVIDER` | optional | `smtp` (default) or `resend` |
| `EMAIL_DRY_RUN` | local | `true` prints mail instead of sending |
| `MAIL_FROM_NAME` | optional | Defaults to `Cordillera School of Digital Arts` |
| `CLASS_URL` | optional | Enables `/go/class` (404 until set) |
| `TERMINAL_CATCH_URL` | optional | "The Terminal" ingest URL (server-only) |
| `TERMINAL_INGEST_KEY` | optional | Terminal ingest secret, sent as `x-terminal-key` — **never** a `NEXT_PUBLIC_` var |
| `NEXT_PUBLIC_SUPABASE_URL` | optional | Supabase project URL for the promo banner (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | optional | Supabase anon key for `public.banners` (public, RLS-protected) |

With `EMAIL_DRY_RUN=true` (the default), submitting prints both emails to
the terminal instead of sending — the safe first run.

## Notes

- **Client-facing only** — no admin panel, no login.
  Enrollments arrive as emails and are also forwarded through
  `/api/submit-to-terminal` into "The Terminal", CSDA's private
  administrative database, for registrar follow-up (see the Privacy Policy).
- Values marked **TBC** (Term 2–4 session dates, session topics, FAQ
  answers) are genuinely unknown in the handover and must be confirmed
  with the school before filling them in.

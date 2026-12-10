# CSDA 2027 Term Class — Comprehensive App Audit

**App:** CSDA 2027 Term Class (Cordillera School of Digital Arts)
**Live:** https://csda-term2027.vercel.app
**Audit date:** 2026-12-07
**Scope:** Full-stack audit of the single-page app, its serverless backend,
email/notification system, data handling, accessibility, and legal/compliance
posture for the Philippines.

---

## 1. Executive summary

The app is a marketing + enrollment front end for CSDA's 2027 term calendar,
built as a single static `index.html` (HTML/CSS/JS inline) deployed to Vercel,
backed by two Node serverless functions (`api/enroll.js`, `api/pool.js`) and
a shared library (`lib/email.js`, `lib/quote.js`, `lib/phase.js`,
`lib/templates.js`). It is functionally complete and passes all five local
test suites (check-landing 146/146, check 20/20, simulate 39/39,
simulate-enroll ALL PASSED, simulate-personas 50/50) plus a 26/26
pool-notification simulation.

**Overall status:** Sound core with strong test coverage. The app is
**legitimate and usable**, but before it is treated as a production
compliance-grade product it needs three operational hardening steps:
(1) a **persistent store** for pool sign-ups (currently in-memory),
(2) **secret management** for the notification broadcast + a **Vercel Cron**
to drive automatic alerts, and (3) a **legal-disclosure surface** in the
app (Terms / Privacy / Acceptable Use / Disclaimer), all of which are
produced in this audit's `docs/` set.

---

## 2. Architecture

| Layer | What | Notes |
|---|---|---|
| Front end | `index.html` (single file, ~800 KB) | Inline HTML/CSS/JS. Static output via `vercel.json` (`outputDirectory:"."`, rewrite `/(.*)`→`/index.html`). |
| Backend | `api/enroll.js`, `api/pool.js` | Vercel serverless functions (Node `(req,res)`). Routed `^/api(?:/(.*))$`→`/api/$1`. |
| Email | `lib/email.js` | `sendMail()` via Resend or Gmail SMTP (nodemailer). `DRY_RUN` default true. |
| Templates | `lib/templates.js` | Registrar + family enrollment email bodies. |
| Quote engine | `lib/quote.js` | `buildQuote()`, `paymentSchedule()` — single source of truth for prices. |
| Data | `data/program.js` | School, terms, fees, payment, policies, FAQs. |
| Calendar | `lib/phase.js` | Derives term phases (upcoming/earlyBird/open/active/closed) from dates. |
| Tests | `scripts/*.mjs`, `scripts/check.js` | jsdom-driven UI + engine suites. |

There is also a parallel Next.js `app/` tree (`app/api/*` routes) that is
**not** the primary deployment path (the project builds as a static site).
The live app uses the `api/*.js` serverless functions. The `app/` routes are
legacy/alternative and should be reconciled or removed to avoid confusion
(see §10, R4).

---

## 3. Feature inventory (audited)

- **Landing hero** — full-bleed image crossfade, kicker, title, description,
  "Enroll now" CTA, live countdown to Term 1, Early Bird pill (with peso
  saving), "Try Week 1" pill, explore-fab.
- **Terms screen** — three term posters, curriculum flow, timeline,
  course-workflow modal (Modules / Plans & discounts / Promo rules as
  collapsible dropdowns), pool cards (Join the pool / Reserve seat).
- **Enrollment wizard** — 4 steps: student info → plan/mode/modules →
  payment → review/submit. Modules plan opens a selection popup with
  realtime tuition. Sends confirmation emails.
- **Reserve seat / Join pool** — collects name + contact + valid email,
  POSTs to `/api/pool`, confirms via email, promises automatic updates.
- **Automatic notifications** — `/api/pool` `action:"notify"` broadcast
  emails all participants (promo / earlyBird / termOpen / update).
- **Contact & FAQ** — minimalistic, thin-divider layout, registrar contacts,
  enrollment inbox, school line, socials.
- **Theme** — Warm Clay & Ink palette, light default, dark toggle,
  fullscreen toggle.
- **Responsive** — ≤480px centers the title/CTA/countdown column.

---

## 4. Security audit

### 4.1 Input validation ✅
- `/api/enroll` and `/api/pool` validate email with a regex, require
  name/contact for reserve, and reject malformed JSON. Invalid input returns
  `400` with a clear message; non-POST returns `405`.
- The quote engine rebuilds server-side (no trust in client-sent prices),
  preventing price tampering.

### 4.2 Secrets & configuration ⚠️
- `SMTP_USER` / `SMTP_PASS` / `SCHOOL_EMAIL` / `ADMIN_EMAILS` /
  `EMAIL_PROVIDER` are read from env (good). They must **never** be
  hard-coded — confirmed they are not.
- `POOL_NOTIFY_SECRET` gates the broadcast action. **Action required:**
  set this secret in Vercel project env before enabling the broadcast, and
  rotate it. If unset, the broadcast is currently open (see §10, R1).
- No credentials are committed in the repo (`.env.example` only).

### 4.3 Injection / XSS
- User-supplied name/contact/email are inserted into email **text/HTML**
  via string templates. The app does **not** render user input back into the
  DOM as HTML (it uses `textContent` for display). However, email HTML
  bodies interpolate `name` directly — a malicious name containing HTML
  tags would render in the recipient's email client. **Mitigation:** escape
  `name`/`contact` before interpolating into HTML email bodies. (See §10,
  R2 — low severity, email-only exposure.)
- No SQL / shell / template-injection surface: the app uses no database and
  no shell commands.

### 4.4 Data exposure
- Bank details (`payment.bank`, `accountNumber`) are intentionally **not**
  rendered in the app — they appear only in the registrar email. This is a
  deliberate trust/security choice and is correct. Verified: no account
  number in app text (tested).
- `localStorage` holds only the user's own email (pool) and theme choice —
  no sensitive data at rest on the client.

### 4.5 Transport
- Served over HTTPS via Vercel. ✅

---

## 5. Data handling & privacy

### 5.1 What is collected
| Data | Where | Purpose |
|---|---|---|
| Name (reserve only) | `/api/pool` request → in-memory POOL → email | Seat reservation confirmation |
| Contact number (reserve only) | same | Confirm seat by phone |
| Email | `/api/pool` + `/api/enroll` → in-memory → email | Confirmation + automatic alerts |
| Student/parent name, phone, email | `/api/enroll` → email | Enrollment confirmation |
| Theme / pool-email | `localStorage` (client) | UI preference / local save |

### 5.2 Storage & retention
- **Server:** pool + enrollment submissions are kept **in memory only**
  (per warm instance). They are not written to a database. Retention is
  therefore undefined and fragile across cold starts. **See §10, R3.**
- **Client:** `localStorage` keys `csda.pools.v1`, `csda.theme`. No
  expiry is set. Recommend a retention/clear option (see Privacy Policy).
- **Email:** confirmations are sent to the user and the school inbox; the
  school inbox is the system of record. Recommend a retention schedule
  (e.g., retain enrollment records for the term + 1 year, then purge).

### 5.3 Third parties
- **Email provider:** Resend or Gmail SMTP (nodemailer). The provider
  processes the recipient address as a mail destination. No other
  third-party analytics/tracking is in use.
- **Vercel:** hosts the app and serverless functions; processes requests.
- **Discord / Facebook / Messenger:** outbound links only; no data is
  sent to them by the app.

### 5.4 Rights (Philippine DPA — RA 10173)
The Privacy Policy (`docs/PRIVACY-POLICY.md`) documents the rights to
**access, correct, erase, withdraw consent, and object**, and how to
exercise them via the enrollment inbox. CSDA is the Data Controller.

---

## 6. Email / notification system audit

- **Reservation confirmation** (`/api/pool`): emails the client + a
  registrar copy. Content promises automatic updates. ✅ Verified by
  `scripts/_pool_notify_test.mjs`.
- **Enrollment confirmation** (`/api/enroll`): registrar + family copies,
  two separate messages (no shared To/Cc). ✅
- **Broadcast** (`/api/pool` `action:"notify"`): emails every stored
  participant for promo / earlyBird / termOpen / update. ✅ Verified for
  all four kinds, 3 participants each.
- **Dry-run mode:** `EMAIL_DRY_RUN` defaults to `true`, so emails are logged
  and not sent until explicitly disabled. Safe default. ✅
- **Trigger model:** the broadcast is designed to be fired by a **Vercel
  Cron** at the moment a term opens / early-bird goes live / a promo is
  activated. **Action required:** configure the cron + secret (§10, R1).

---

## 7. Accessibility audit

- **Color contrast:** Warm Clay & Ink palette — primary text `#231F20` on
  `#FFFDF9`/`#F5EFE6` passes AA. Muted `#736B62` passes AA for normal text
  on light surfaces. Accent `#D97706` is used for accents/buttons; button
  text is white on accent (passes AA). **Verify** muted text on the hero
  gradient at small sizes (§8.3 of the persona report).
- **Focus states:** `:focus-visible` outline defined (`--focus`). ✅
- **Semantics:** uses `<details>`/`<summary>` for FAQ and dropdowns,
  `<button>` for actions, `<input type="email"/"tel"/"text">` for form
  fields. ✅
- **Mobile:** ≤480px centering improves readability; ensure tap targets
  (CTA, buttons) meet 44×44px on small screens. ✅ (CTA padding adequate.)
- **Keyboard:** popups close on backdrop click and × button; ensure Escape
  key also closes popups (recommendation §10, R5).

---

## 8. Compliance posture (Philippines)

| Area | Status | Note |
|---|---|---|
| **Data Privacy Act (RA 10173)** | ⚠️ Needs docs | Privacy Policy produced (`docs/PRIVACY-POLICY.md`); NPC registration recommended for a formal DPO/privacy officer. |
| **Consumer Act (RA 7394)** | ⚠️ Needs docs | Terms of Service + Disclaimer produced; refund/withdrawal policy is in `data/program.js` and must be reflected in the ToS. |
| **Truth in advertising / DTI** | ✅ Partial | Prices/savings are computed by a single engine and tested — truthful. DTI business registration is listed as a partner. |
| **E-Commerce Act (RA 8792)** | ✅ | Electronic transactions are valid; digital confirmation emails serve as records. |
| **Cybercrime Act (RA 10175)** | ✅ | No criminal-surface features; standard data-protection hygiene applies. |
| **Payment safety** | ✅ | No payment processed in-app; bank details only in registrar email. Reduces PCI/scope. |

**Legal documents produced in this audit:** `TERMS-OF-SERVICE.md`,
`PRIVACY-POLICY.md`, `ACCEPTABLE-USE-POLICY.md`, `COOKIE-POLICY.md`,
`DISCLAIMER.md`.

---

## 9. Test coverage

| Suite | Result | Covers |
|---|---|---|
| `check-landing.mjs` | 146/146 | Landing, hero, terms, fees, enroll render, Task J reserve/FAQ/modules, mobile centering |
| `check.js` | 20/20 | Content sections (FAQ, countdown, campaign anchors) |
| `simulate.mjs` | 39/39 | UI interaction simulations |
| `simulate-enroll.mjs` | ALL PASSED | Full enrollment wizard across 10 personas + stuck-server resilience |
| `simulate-personas.mjs` | 50/50 | Quote engine across 50 personas |
| `_pool_notify_test.mjs` | 26/26 | Pool reservation + broadcast notification flow |

Coverage is strong for the UI and the fee/notification engines. **Gaps:**
no automated test for email HTML escaping (R2), and no test for the
broadcast reaching participants across a cold start (R3).

---

## 10. Risks & remediation (prioritized)

| # | Risk | Severity | Remediation |
|---|---|---|---|
| R1 | Broadcast `notify` action is unprotected if `POOL_NOTIFY_SECRET` is unset; no cron configured so "automatic" alerts don't fire on their own. | **High** | Set `POOL_NOTIFY_SECRET` in Vercel env. Add a Vercel Cron that calls `/api/pool` with `action:"notify"` at term-open / early-bird / promo moments (use `lib/phase.js` to detect transitions). |
| R2 | User-supplied `name`/`contact` interpolated unescaped into HTML email bodies — HTML injection in emails. | **Low** | Escape name/contact before HTML email interpolation (add an `esc()` in `api/pool.js` / `lib/templates.js`). |
| R3 | Pool + enrollment submissions stored only in-memory — lost on cold start; broadcast may miss participants. | **High** | Move `POOL` (and ideally enrollment records) to a persistent store (e.g., Vercel KV / Postgres / Upstash). Add retention/purge. |
| R4 | Parallel `app/` Next.js tree is not the deployment path — confusion/duplication risk. | **Medium** | Confirm the static `api/*.js` is the live path; either delete `app/` or document it as unused. |
| R5 | Popups close on backdrop/× but not on Escape key. | **Low** | Add Escape-key handler to `.mod-pop`, `.wf-pop`, and module-selection popup. |
| R6 | No legal-disclosure surface in the app (Terms/Privacy) visible to users. | **Medium** | Surface a "Legal & Privacy" link/modal in the app footer pointing to the `docs/` set (embedded in the app). |
| R7 | `localStorage` has no expiry/clear option for pool email. | **Low** | Add a "Clear saved data" affordance; document in Privacy Policy. |

---

## 11. Recommendations summary

1. **Configure `POOL_NOTIFY_SECRET` + Vercel Cron** so automatic alerts actually fire (R1).
2. **Move pool storage to a persistent store** before scaling (R3).
3. **Escape user input in HTML emails** (R2).
4. **Reconcile the `app/` tree** (R4).
5. **Add Escape-to-close** on popups (R5).
6. **Surface legal docs in the app** — Terms, Privacy, Acceptable Use, Disclaimer (R6).
7. **Adopt the legal set in `docs/`** as the official documents; have them reviewed by counsel before public launch.

**Bottom line:** the app is functionally complete, well-tested, and honest in
its pricing and payment flow. With the three operational hardening steps
(R1, R3, and the legal-disclosure surface) it reaches a legitimate,
compliance-conscious production state.

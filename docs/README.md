# CSDA 2027 Term Class — Legal & Audit Documentation

This folder holds the official legal and compliance documentation, plus a
comprehensive app audit, required to make the CSDA 2027 Term Class app
legitimate and compliance-conscious.

**App:** https://csda-term2027.vercel.app
**Effective / last updated:** 2026-12-07

## Documents

| Document | What it covers |
|---|---|
| [`APP-AUDIT.md`](./APP-AUDIT.md) | Full-stack audit: architecture, security, data handling & privacy, email/notifications, accessibility, Philippine compliance posture, test coverage, prioritized risks & remediation. |
| [`TERMS-OF-SERVICE.md`](./TERMS-OF-SERVICE.md) | User Agreement — the Service, eligibility, pricing, enrollment & seat reservation, payment, refunds/withdrawal, notifications, IP, liability, governing law. |
| [`PRIVACY-POLICY.md`](./PRIVACY-POLICY.md) | Privacy Statement — data collected, legal bases (RA 10173 / DPA), use, sharing, storage & retention, your rights, children's privacy. |
| [`ACCEPTABLE-USE-POLICY.md`](./ACCEPTABLE-USE-POLICY.md) | Rules of conduct for using the Service. |
| [`COOKIE-POLICY.md`](./COOKIE-POLICY.md) | Local-storage usage and how to manage/clear it. |
| [`DISCLAIMER.md`](./DISCLAIMER.md) | "As is" disclaimer, accuracy, no professional advice, limitation of liability. |

## Status & next steps

- All six documents are **drafted and ready for legal review**.
- **Before public launch**, have each document reviewed by Philippine
  counsel, and:
  1. Register the business / confirm DTI (and SSF) registration status.
  2. Consider NPC registration and appointing a Privacy Officer / DPO.
  3. Surface these documents in the app (a "Legal & Privacy" link in the
     footer that opens a modal with the full text) — implemented in
     `index.html`.
  4. Configure `POOL_NOTIFY_SECRET` and a Vercel Cron so automatic pool
     notifications actually fire (see `APP-AUDIT.md` §10, R1).
  5. Move pool sign-ups to a persistent store before scaling (R3).

## Related

- Persona simulation + UI/UX recommendations:
  [`../CSDA-2027-50-Persona-Simulation-Report.md`](../CSDA-2027-50-Persona-Simulation-Report.md)
- Pool notification simulation: `scripts/_pool_notify_test.mjs` (26/26).

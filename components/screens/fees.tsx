"use client";

import { useState } from "react";
import { fees, payment, policies, terms } from "@/data/program";
import { php } from "@/lib/quote";

/**
 * Fees — Early bird, Combo, Full-Year, five discounts, walk-in, test
 * drive, and enrollment terms, in accordions.
 */
export function FeesScreen() {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:pt-10">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900 md:text-2xl">
        Fees &amp; payment
      </h1>
      <p className="mt-1 text-sm text-zinc-600">
        All prices in PHP. No payments online — a registrar confirms your
        seat first.
      </p>

      <div className="mt-6 space-y-3">
        <Accordion
          title="Early bird — 15% off"
          defaultOpen
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              <li>
                <span className="font-semibold">{php(fees.earlyBird)}</span> for
                a full term — save <span className="font-semibold">{php(fees.earlyBirdSave)}</span>.
              </li>
              <li>
                Runs for 15 days from the term&apos;s publication. Term 1&apos;s
                early bird ends <strong>{terms[0].earlyBirdUntil}</strong>.
              </li>
            </ul>
          }
        />

        <Accordion
          title="2-Term Combo — 12.5% off"
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              <li>
                <span className="font-semibold">{php(fees.combo)}</span> for two
                terms — save <span className="font-semibold">{php(fees.comboSave)}</span>.
              </li>
              <li>{fees.comboSessions} sessions in total (2 × 42).</li>
            </ul>
          }
        />

        <Accordion
          title="Full-Year Journey"
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              <li>
                <span className="font-semibold">{php(fees.fullYear)}</span> for
                all three terms — save{" "}
                <span className="font-semibold">{php(fees.fullYearSave)}</span>.
              </li>
              <li>{fees.fullYearSessions} sessions in total (3 × 42).</li>
            </ul>
          }
        />

        <Accordion
          title="Discounts"
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              <li>
                <span className="font-semibold">Early bird</span> — 15% off a
                single term ({php(fees.earlyBirdSave)} saved).
              </li>
              <li>
                <span className="font-semibold">2-Term Combo</span> — 12.5% off
                ({php(fees.comboSave)} saved).
              </li>
              <li>
                <span className="font-semibold">Full-Year Journey</span> — save
                {php(fees.fullYearSave)}.
              </li>
              <li>
                <span className="font-semibold">Sibling</span> — 10% off, bringing
                a single term to <span className="font-semibold">{php(fees.siblingTermPrice)}</span>.
              </li>
              <li>
                <span className="font-semibold">Legacy family</span> — 20% off:{" "}
                {php(fees.legacyTwoTerms)} for two terms or{" "}
                {php(fees.legacyFourTerms)} for the full year.
              </li>
            </ul>
          }
        />

        <Accordion
          title="Walk-in"
          body={
            <p className="text-sm text-zinc-700">
              <span className="font-semibold">{php(fees.perSession)}</span> per
              session, subject to seat availability.
            </p>
          }
        />

        <Accordion
          title="Test Drive"
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              <li>
                First session only: <span className="font-semibold">{php(fees.testDrive)}</span>,
                plus a <span className="font-semibold">{php(fees.testDriveAdminFee)}</span> admin fee.
              </li>
              <li>Refunds follow the same rule as enrollments, less the admin fee.</li>
            </ul>
          }
        />

        <Accordion
          title="Enrollment terms &amp; refunds"
          body={
            <div className="space-y-3 text-sm text-zinc-700">
              <div>
                <p className="font-semibold text-zinc-900">The payment order</p>
                <ol className="mt-1 list-decimal space-y-1 pl-5">
                  {payment.order.map((step) => (
                    <li key={step}>{step}.</li>
                  ))}
                </ol>
                <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  {payment.notice}
                </p>
              </div>
              <div>
                <p className="font-semibold text-zinc-900">Bank details</p>
                <p className="mt-1">
                  {payment.bank} · {payment.accountName} · account{" "}
                  <span className="font-mono">{payment.accountNumber}</span>
                </p>
              </div>
              <div>
                <p className="font-semibold text-zinc-900">Refunds</p>
                <p className="mt-1">{policies.refund}</p>
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}

function Accordion({
  title,
  body,
  defaultOpen = false,
}: {
  title: string;
  body: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold text-zinc-900"
        aria-expanded={open}
      >
        <span>{title}</span>
        <span
          className={`text-zinc-400 transition-transform ${open ? "rotate-45" : ""}`}
          aria-hidden
        >
          +
        </span>
      </button>
      {open && <div className="border-t border-zinc-100 px-5 py-4">{body}</div>}
    </div>
  );
}

"use client";

import { useState } from "react";

/**
 * Seat reserved — the closing confirmation screen.
 *
 * Shows the reference number, a copy button, what happens next, and where
 * to check for the email. The spam note is hidden when nothing was
 * actually sent (telling a parent to hunt Spam for mail that never left
 * is worse than silence).
 */
export function SeatReservedScreen({
  reservation,
  onDone,
}: {
  reservation: { reference: string; mailSent: boolean; student: string };
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard?.writeText(reservation.reference);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-xl flex-col items-center justify-center px-4 py-10 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
        <span className="text-3xl">✓</span>
      </div>

      <h1 className="mt-5 text-2xl font-bold tracking-tight text-zinc-900">
        Seat request received
      </h1>
      <p className="mt-2 text-sm text-zinc-600">
        We&apos;ve sent your enrollment request for {reservation.student}. A
        registrar will call to confirm your seat.
      </p>

      {/* Reference number */}
      <div className="mt-6 w-full rounded-2xl border border-zinc-200 bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Reference number
        </p>
        <p className="mt-1 break-all font-mono text-xl font-bold text-zinc-900">
          {reservation.reference}
        </p>
        <button
          type="button"
          onClick={copy}
          className="mt-3 w-full rounded-full bg-zinc-900 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
        >
          {copied ? "Copied ✓" : "Copy reference"}
        </button>
      </div>

      {/* What happens next */}
      <div className="mt-6 w-full rounded-2xl border border-zinc-200 bg-white p-5 text-left">
        <h2 className="font-semibold text-zinc-900">What happens next</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
          <li>A registrar calls you to confirm the seat and the amount.</li>
          <li>After the call, you pay via bank deposit.</li>
          <li>Screenshot the slip and reply to your confirmation email with it.</li>
        </ol>
      </div>

      {/* Where to check for the email */}
      <div className="mt-4 w-full rounded-2xl border border-zinc-200 bg-white p-5 text-left">
        <h2 className="font-semibold text-zinc-900">Where to check for the email</h2>
        <p className="mt-2 text-sm text-zinc-700">
          Your confirmation and next steps arrived by email. If it doesn&apos;t
          appear in your inbox shortly:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          <li>Check your spam or promotions folder.</li>
          <li>Search your mail for the reference number.</li>
        </ul>
        {!reservation.mailSent && (
          <p className="mt-3 text-xs text-zinc-500">
            Note: this is a test run — no email was actually sent. (In dry-run
            mode the spam note is withheld.)
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onDone}
        className="mt-8 rounded-full border border-zinc-300 px-6 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
      >
        Back to home
      </button>
    </div>
  );
}
